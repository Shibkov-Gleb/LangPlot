'use client';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCheck, Clock3, LoaderCircle, Send, Signal } from 'lucide-react';
import {
  ChatResponse,
  MessagesResponse,
  OkResponse,
  type Exchange,
  type ChatPractice,
  type PhoneProgress,normalizePhoneText,freeChatLimit,
} from '@langplot/shared';
import { Dialog } from '@/components/dialog';
import { api, body, errorText,ClientError } from '@/lib/api';
import type {LessonView} from '@langplot/shared';
export function HistoricalPhone({history,contact,language='de'}:{language?:'en'|'de'|'es';history:NonNullable<LessonView['phoneHistory']>;contact?:LessonView['contact']}){
 return <section className="lr-phone" id="mae-phone" tabIndex={-1} aria-label="Сохранённый разговор"><div className="lr-phone-status"><span>СОХРАНЁННАЯ БЕСЕДА</span><Clock3 size={13}/></div><header><span className="lr-avatar">{(contact?.name??'А')[0]}</span><div><strong>{contact?.name??'Сохранённая беседа'}</strong><small>{history.label}</small></div></header><div className="lr-thread" role="log" aria-label="Историческая запись">{history.messages.map((message,i)=><p className={'lr-bubble '+(message.from==='player'?'outgoing':'incoming')} key={i} lang={language}>{message.text}{message.translation&&<details className="lr-message-translation"><summary>Перевод</summary><span lang="ru">{message.translation}</span></details>}<span className="lr-message-meta">{message.from==='player'?history.ownerName:contact?.name}</span></p>)}</div><p className="lr-caption">Это запись прежнего разговора. Новые сообщения не отправляются.</p></section>;
}
interface Props {
  playId: string;
  readOnly: boolean;
  onReady: (ready: boolean) => void;
  contact?: { name: string; role: string; context: string };
  practice?: ChatPractice;
  language?: 'en' | 'de' | 'es';
  support?: LessonView['phoneSupport'];
}
const replyLines = (message: Exchange) =>
  message.replies.length ? message.replies : message.reply ? [message.reply] : [];
const failureText: Record<string, string> = {
  TIMEOUT: 'Собеседник не успел ответить. Попробуйте ещё раз.',
  RATE_LIMITED: 'Собеседник пока занят. Повторите чуть позже.',
  INTERRUPTED: 'Ответ прервался. Можно отправить сообщение повторно.',
  CANCELLED: 'Ожидание остановлено.',
};
export function MaePhone({ playId, readOnly, onReady, contact, practice, support, language = 'en' }: Props) {
  const name = contact?.name ?? 'Мэй';
  const [opening, setOpening] = useState('');
  const [messages, setMessages] = useState<Exchange[]>([]);
  const [remaining,setRemaining]=useState<number|null>(null);
  const [canWrite,setCanWrite]=useState(true);
  const [consent,setConsent]=useState(false);
  const [prompt,setPrompt]=useState<{previous?:Exchange}>();
  const [useExamples,showExamples]=useState(false);
  const readyOnly=!canWrite||remaining===0;
  function sync(result:ReturnType<typeof MessagesResponse.parse>){
    setRemaining(result.remaining??null);
    setConsent(!!result.consentRequired);
    setCanWrite(result.canWrite!==false);
  }
  async function agree(){
    try{
      await api('/plays/'+playId+'/chat-consent',OkResponse,{method:'POST',body:body({granted:true})});
      setConsent(false);setPrompt(undefined);await send(prompt?.previous,true);
    }catch(e){setError(errorText(e));setPrompt(undefined);showExamples(true)}
  }
  function decline(){setPrompt(undefined);showExamples(true)}
  const [phone,setPhone]=useState<PhoneProgress>();
  const [selectedReply,setSelectedReply]=useState<{id:string;text:string}>();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [translations, setTranslations] = useState<Set<string>>(new Set());
  const toggleTranslation = (key: string) => setTranslations(previous => { const next = new Set(previous); if(next.has(key))next.delete(key);else next.add(key);return next; });
  const lastReply = messages.filter(m=>m.status==='completed').at(-1);
  const examples = phone?phone.replies:lastReply ? lastReply.suggestedReplies : support?.replies ?? [];
  const [revealing, setRevealing] = useState<{ id: string; count: number } | null>(null);
  const lock = useRef(false);
  const request = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = messages.find((m) => m.status === 'pending');
  const typing = busy || !!pending || !!revealing;
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api('/plays/' + playId + '/messages', MessagesResponse, { signal: controller.signal })
      .then((r) => {
        setOpening(r.opening ?? '');
        setMessages(r.messages);
        setPhone(r.phone);sync(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorText(e));
      });
    return () => controller.abort();
  }, [playId, reload]);
  useEffect(() => () => request.current?.abort(), [playId]);
  useEffect(() => {
    onReady(!typing && (phone?phone.completed:messages.some((m) => m.status === 'completed')));
  }, [messages, onReady, typing,phone]);
  useEffect(() => {
    if (!pending || busy) return;
    const controller = new AbortController();
    let polling = false;
    const timer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const r = await api('/plays/' + playId + '/messages', MessagesResponse, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setMessages(r.messages);
        setPhone(r.phone);sync(r);
        const completed = r.messages.find(
          (m) => m.requestId === pending.requestId && m.status === 'completed',
        );
        if (completed) setRevealing({ id: completed.id, count: 0 });
        setError('');
      } catch (e) {
        if (!controller.signal.aborted) setError(errorText(e));
      } finally {
        polling = false;
      }
    }, 1800);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [pending?.requestId, busy, playId]);
  useEffect(() => {
    if (!revealing) return;
    const message = messages.find((m) => m.id === revealing.id);
    const lines = message ? replyLines(message) : [];
    if (revealing.count >= lines.length) {
      setRevealing(null);
      return;
    }
    const reduced =
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reducedMotion === 'true';
    const timer = setTimeout(
      () => setRevealing((current) => (current ? { ...current, count: current.count + 1 } : null)),
      reduced ? 100 : Math.min(900, 250 + (lines[revealing.count]?.length ?? 0) * 7),
    );
    return () => clearTimeout(timer);
  }, [revealing, messages]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, revealing, busy]);
  useEffect(() => {
    if (input.current) {
      input.current.style.height = 'auto';
      input.current.style.height = Math.min(96, input.current.scrollHeight) + 'px';
    }
  }, [text]);
  function update(message: Exchange) {
    setMessages((previous) =>
      previous.some((m) => m.requestId === message.requestId)
        ? previous.map((m) => (m.requestId === message.requestId ? message : m))
        : [...previous, message],
    );
  }
  async function send(previous?: Exchange,authorized=false) {
    const value = (previous?.text ?? text).trim();
    if (!value || lock.current || typing || readOnly) return;
    const scripted=phone?.replies.some(r=>normalizePhoneText(r.text)===normalizePhoneText(value));
    if(!scripted&&readyOnly){showExamples(true);return;}
    if(!scripted&&consent&&!authorized){setPrompt({previous});return;}
    lock.current = true;
    setBusy(true);
    setError('');
    const controller = new AbortController();
    request.current = controller;
    const message: Exchange = {
      id: previous?.id ?? crypto.randomUUID(),
      requestId: previous?.requestId ?? crypto.randomUUID(),
      text: value,
      reply: null,
      replies: [],
      translations: [],
      suggestedReplies: [],
      status: 'pending',
      errorCode: null,
      createdAt: previous?.createdAt ?? new Date().toISOString(),
      source:previous?.source??'legacy',
      replyId:previous?.replyId??(selectedReply&&normalizePhoneText(selectedReply.text)===normalizePhoneText(value)?selectedReply.id:undefined),
      phoneRevision:previous?.phoneRevision??phone?.revision,
    };
    update(message);
    if (!previous) setText('');
    try {
      const result = await api('/plays/' + playId + '/messages', ChatResponse, {
        method: 'POST',
        body: body({ requestId: message.requestId, text: value,replyId:message.replyId,phoneRevision:message.phoneRevision }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      update(result.exchange);
      if(result.exchange.status==='failed')showExamples(true);
      if(result.exchange.source!=='script' && remaining!==null){
        const r=await api('/plays/'+playId+'/messages',MessagesResponse,{signal:controller.signal}).catch(()=>null);
        if(r)sync(r);
      }
      setPhone(result.phone??phone);setSelectedReply(undefined);
      if (result.exchange.status === 'completed')
        setRevealing({ id: result.exchange.id, count: 0 });
    } catch (e) {
      if (!controller.signal.aborted) {
        if(e instanceof ClientError&&e.code==='FREE_CHAT_LIMIT')setRemaining(0);
        if(e instanceof ClientError&&e.code==='CHAT_CONSENT')setConsent(true);
        showExamples(true);
        update({ ...message, status: 'failed', errorCode: 'NETWORK_ERROR' });
        setError(errorText(e));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        lock.current = false;
        setBusy(false);
      }
    }
  }
  async function cancel() {
    if (!pending) return;
    try {
      await api('/plays/' + playId + '/messages/' + pending.requestId + '/cancel', OkResponse, {
        method: 'POST',
        body: '{}',
      });
      request.current?.abort();
      const current = await api('/plays/' + playId + '/messages', MessagesResponse);
      setMessages(current.messages);sync(current);
      setPhone(current.phone);
      const completed = current.messages.find(
        (m) => m.requestId === pending.requestId && m.status === 'completed',
      );
      if (completed) setRevealing({ id: completed.id, count: 0 });
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <section className="lr-phone" id="mae-phone" tabIndex={-1} aria-label={'Телефон ' + name}>
      <div className="lr-phone-status">
        <span>
          {language === 'es'
            ? 'CUADERNO DE VIAJE'
            : language === 'de'
              ? 'LINDENFELD'
              : 'ALDER SWITCH'}
        </span>
        <Signal size={13} />
      </div>
      <header>
        <span className="lr-avatar">{name[0]}</span>
        <div>
          <strong>{contact?.name ?? 'Мэй Роу'}</strong>
          <small>{contact?.role ?? 'Диспетчерская'}</small>
        </div>
      </header>
      {phone&&<p className="lr-phone-goal" role="status">{phone.completed?'Задача разговора выполнена. Можно завершить урок или продолжить общение.':phone.goal}</p>}
      <div
        ref={log}
        className="lr-thread"
        role="log"
        aria-live="polite"
        aria-label={contact ? 'Переписка — ' + name : 'Переписка с Мэй'}
      >
        {opening && (
          <p className="lr-bubble incoming" lang={language}>
            {opening}
            {support?.openingTranslation && <><button className="lr-chat-translate" type="button" onClick={()=>toggleTranslation('opening')}>Перевод</button>{translations.has('opening')&&<span className="lr-chat-translation" lang="ru">{support.openingTranslation}</span>}</>}
          </p>
        )}
        {!opening && !error && <LoaderCircle size={18} className="spin" />}
        {messages.map((m) => (
          <div key={m.id}>
            <p className="lr-bubble outgoing" lang={language}>
              <span>{m.text}</span>
              <span className="lr-message-meta">
                <time dateTime={m.createdAt}>
                  {new Date(m.createdAt).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
                {m.status === 'completed' ? (
                  <CheckCheck size={12} aria-label="Доставлено" />
                ) : m.status === 'pending' ? (
                  <Clock3 size={11} aria-label="Ожидание ответа" />
                ) : null}
              </span>
            </p>
            {replyLines(m)
              .slice(0, revealing?.id === m.id ? revealing.count : undefined)
              .map((line, i) => (
                <p className="lr-bubble incoming" key={i} lang={language}>
                  {line}
                  {m.translations[i] && <><button className="lr-chat-translate" type="button" onClick={()=>toggleTranslation(m.id+':'+i)}>Перевод</button>{translations.has(m.id+':'+i)&&<span className="lr-chat-translation" lang="ru">{m.translations[i]}</span>}</>}
                </p>
              ))}
            {(m.status === 'failed' || m.status === 'cancelled') && (
              <div className="lr-message-failure">
                <span>{failureText[m.errorCode ?? ''] ?? 'Не удалось получить ответ.'}</span>
                {!readOnly && (
                  <button type="button" disabled={typing} onClick={() => void send(m)}>
                    Повторить отправку
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {typing && (
          <div className="lr-typing" role="status" aria-label={name + ' печатает'}>
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
      {error && (
        <div className="lr-error" role="alert">
          {error} <button onClick={() => setReload((v) => v + 1)}>Обновить</button>
        </div>
      )}
      {!readOnly && (
        <>
          {prompt&&<Dialog title="Ответить своими словами" onClose={decline}>
            <p>Для свободного ответа сервис передаст текст и контекст беседы в ИИ. Не указывайте личные данные. Урок можно закончить с готовыми репликами.</p>
            <p><a className="lr-log-link" target="_blank" rel="noopener noreferrer" href="/legal/consent-chat.html">Согласие на обработку сообщений</a></p>
            <button type="button" className="lr-primary" onClick={()=>void agree()}>Соглашаюсь и отправляю</button>
            <button type="button" className="lr-subtle" onClick={decline}>Выбрать готовый ответ</button>
          </Dialog>}
          {(remaining!==null||!canWrite)&&<div className="lr-quota" role="status">{!canWrite?'Доступны готовые ответы':remaining===0?'Лимит исчерпан. Выберите готовый ответ':'Своими словами осталось '+remaining+' из '+freeChatLimit+' · Готовые ответы без ограничений'}</div>}
          {!!examples.length && <details className="lr-phone-practice lr-phone-examples" open={readyOnly||useExamples||!!error||support?.mode==='guided'?true:undefined}><summary>Помочь с ответом</summary><p>{readyOnly?'Выберите реплику и нажмите «Отправить».':'Выберите знакомую фразу или напишите свой ответ.'}</p>{examples.map((example,i)=><button type="button" key={i} onClick={()=>{setText(example.text);setSelectedReply('id'in example?{id:String(example.id),text:example.text}:undefined);input.current?.focus();}}><span lang={language}>{example.text}</span><small lang="ru">{example.translation}</small></button>)}</details>}
          {practice && (
            <details className="lr-phone-practice">
              <summary>
                <BookOpen size={14} /> Слова и грамматика для ответа
              </summary>
              <p>Попробуйте использовать знакомые выражения. Отвечать можно своими словами.</p>
              <dl>
                {practice.vocabulary.slice(0, 8).map((word) => (
                  <div key={word.skillId}>
                    <dt lang={language}>{word.word}</dt>
                    <dd>{word.meaning}</dd>
                  </div>
                ))}
              </dl>
              {practice.grammar.map((rule) => (
                <div className="lr-phone-rule" key={rule.skillId}>
                  <strong>{rule.title}</strong>
                  {rule.example && <p lang={language}>{rule.example}</p>}
                </div>
              ))}
            </details>
          )}
          {pending && (
            <button className="lr-stop-reply" type="button" onClick={() => void cancel()}>
              Остановить ожидание
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              ref={input}
              rows={1}
              aria-label={contact ? 'Сообщение — ' + name : 'Сообщение Мэй'}
              lang={language}
              placeholder={
                readyOnly?'Выберите готовую реплику':language === 'es'
                  ? 'Ответить по-испански…'
                  : language === 'de'
                    ? 'Ответить по-немецки…'
                    : 'Ответить по-английски…'
              }
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              readOnly={readyOnly} aria-readonly={readyOnly} disabled={!opening}
            />
            <button aria-label="Отправить сообщение" disabled={typing || !text.trim() || !opening||(readyOnly&&!phone?.replies.some(r=>normalizePhoneText(r.text)===normalizePhoneText(text)))}>
              {busy ? <LoaderCircle size={16} className="spin" /> : <Send size={17} />}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
