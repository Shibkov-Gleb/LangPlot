'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Languages,
  Pause,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import {
  demoLevels,
  DemoResponse,
  languageNames,
  SessionResponse,
  type DemoResult,
  type Language,
} from '@langplot/shared';
import { Brand } from './brand';
import { api, body, errorText } from '@/lib/api';
import { audioPath, demoCourse, demoKey, demos } from '@/lib/demos';
import { step } from '@/lib/acquisition';

type Pick = 0 | 1;
function AudioLine({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [error, setError] = useState(false);
  async function play() {
    const audio = ref.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setError(false);
    try {
      audio.currentTime = 0;
      await audio.play();
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    const audio = ref.current;
    return () => audio?.pause();
  }, []);
  return (
    <>
      <audio
        preload="none"
        ref={ref}
        src={src}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        className="line-audio"
        onClick={() => void play()}
        aria-label={playing ? 'Пауза' : 'Послушать реплику'}
      >
        {playing ? <Pause size={20} /> : <Volume2 size={20} />}
      </button>
      {error && <span role="alert">Звук не загрузился. Можно прочитать реплику.</span>}
    </>
  );
}

export function StorySample({ language }: { language: Language }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Pick[]>([]);
  const [index, setIndex] = useState<0 | 1>(0);
  const [translated, setTranslated] = useState(false);
  const [member, setMember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const feedback = useRef<HTMLDivElement>(null);
  const story = demos[language],
    line = story.lines[index],
    pick = answers[index],
    done = answers.length === 2;
  useEffect(() => {
    try {
      const previous: unknown = JSON.parse(sessionStorage.getItem(demoKey(language)) || 'null');
      if (
        Array.isArray(previous) &&
        previous.length <= 2 &&
        previous.every((p) => p === 0 || p === 1)
      ) {
        setAnswers(previous);
        setIndex(previous.length === 2 ? 1 : 0);
      }
    } catch {}
    setReady(true);
    const visit = () => step({ step: 'open', language });
    visit();
    window.addEventListener('langplot:consented', visit);
    const c = new AbortController();
    void api('/session', SessionResponse, { signal: c.signal })
      .then((r) => setMember(!!r.user))
      .catch(() => {});
    return () => {
      c.abort();
      window.removeEventListener('langplot:consented', visit);
    };
  }, [language]);
  function choose(value: Pick) {
    if (!ready || pick !== undefined) return;
    const next = [...answers, value];
    setAnswers(next);
    try {
      sessionStorage.setItem(demoKey(language), JSON.stringify(next));
    } catch {
      setError(
        'Браузер не сохраняет ответы. Включите хранилище сайта, чтобы перенести их в аккаунт.',
      );
    }
    step({ step: index === 0 ? 'answer' : 'finish', language });
    requestAnimationFrame(() => feedback.current?.scrollIntoView({ block: 'nearest' }));
  }
  function advance() {
    setIndex(1);
    setTranslated(false);
    requestAnimationFrame(() => document.getElementById('sample-quote')?.focus());
  }
  function reset() {
    setAnswers([]);
    setIndex(0);
    setTranslated(false);
    setError('');
    try {
      sessionStorage.removeItem(demoKey(language));
    } catch {}
  }
  async function save() {
    if (!member) {
      router.push('/login?mode=register&demo=' + language);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/demo', DemoResponse, { method: 'POST', body: body({ language, answers }) });
      try {
        sessionStorage.removeItem(demoKey(language));
      } catch {}
      router.push(demoCourse(language));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <div className="sample-page">
      <header className="sample-bar wrap">
        <Brand />
        <Link href="/">
          <ArrowLeft size={16} /> Выбрать язык
        </Link>
      </header>
      <main id="main" className="sample-stage">
        <div className="sample-art">
          <Image fill preload sizes="(max-width: 820px) 100vw, 960px" src={story.setting} alt="" />
          <div>
            <span className="sample-label">
              {languageNames[language]} · {demoLevels[language]}
            </span>
            <h1>{story.title}</h1>
            <p>{story.intro}</p>
          </div>
        </div>
        <div className="sample-talk">
          <div className="sample-progress" aria-label={'Реплика ' + (index + 1) + ' из 2'}>
            <i />
            <i className={index ? 'current' : ''} />
          </div>
          <div className="sample-speaker">
            <Image alt="" width={54} height={54} src={story.portrait} />
            <b>{line.speaker}</b>
            <AudioLine key={index} src={audioPath(language, line.voice)} />
          </div>
          <h2 lang={language} id="sample-quote" tabIndex={-1}>
            {line.text}
          </h2>
          <button
            className="show-meaning"
            aria-expanded={translated}
            onClick={() => setTranslated((t) => !t)}
          >
            <Languages size={17} />
            {translated ? 'Скрыть перевод' : 'Показать перевод'}
          </button>
          {translated && <p>{line.translation}</p>}
          <p className="sample-question">{line.prompt}</p>
          <div className="sample-options" key={index}>
            {line.options.map((option, i) => {
              const correct = i === line.correct;
              return (
                <button
                  key={option}
                  disabled={!ready || pick !== undefined}
                  onClick={() => choose(i === 0 ? 0 : 1)}
                  lang={language}
                  className={
                    pick === undefined ? '' : correct ? 'is-correct' : pick === i ? 'is-wrong' : ''
                  }
                >
                  {option}
                  {pick === undefined ? (
                    <ArrowRight size={17} />
                  ) : correct ? (
                    <Check size={19} />
                  ) : pick === i ? (
                    <X size={19} />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" ref={feedback}>
            {pick !== undefined && (
              <div className="sample-result">
                <p>
                  <b>
                    {pick === line.correct
                      ? 'Верно!'
                      : 'Правильный ответ — «' + line.options[line.correct] + '»'}
                  </b>{' '}
                  {line.hint}
                </p>
                {done ? (
                  <>
                    <p className="sample-ending">{story.ending}</p>
                    <button
                      className="button primary full"
                      disabled={busy}
                      onClick={() => void save()}
                    >
                      Сохранить и продолжить <ArrowRight size={17} />
                    </button>
                    {!member && <small>7 дней бесплатно после регистрации · Без карты</small>}
                    <div className="sample-more">
                      <button onClick={reset}>
                        <RotateCcw size={14} /> Пройти заново
                      </button>
                      {language === 'en' && !member ? (
                        <Link href="/guest/last-row">Полный урок без регистрации</Link>
                      ) : (
                        <Link href="/">Другой язык</Link>
                      )}
                    </div>
                  </>
                ) : (
                  <button className="button primary full" onClick={advance}>
                    Продолжить <ArrowRight size={17} />
                  </button>
                )}
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      </main>
      <div id="consent-slot" />
    </div>
  );
}

export function DemoRecap({ language }: { language: Language }) {
  const [saved, setSaved] = useState<DemoResult | null>(null);
  useEffect(() => {
    const c = new AbortController();
    api('/demo/' + language, DemoResponse, { signal: c.signal })
      .then((r) => setSaved(r.result))
      .catch(() => {});
    return () => c.abort();
  }, [language]);
  if (!saved || saved.language !== language) return null;
  const story = demos[language];
  return (
    <details className="sample-recap">
      <summary>
        Пробная сцена сохранена · Верно{' '}
        {story.lines.filter((l, i) => l.correct === saved.answers[i]).length} из 2
      </summary>
      {story.lines.map((l, i) => (
        <div key={l.text}>
          <strong>{l.text}</strong>
          <p>Ваш ответ — {l.options[saved.answers[i]!]}</p>
          {saved.answers[i] !== l.correct && <p>Правильный ответ — {l.options[l.correct]}</p>}
          <p>{l.hint}</p>
        </div>
      ))}
      <Link href={'/demo/' + language}>Пройти сцену ещё раз →</Link>
    </details>
  );
}
