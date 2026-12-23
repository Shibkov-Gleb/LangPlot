'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Hourglass,
  Languages,
  MapPin,
  MessageCircle,
  NotebookText,
  Radio,
  RotateCcw,
  Ticket,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  PlayResponse,
  ProfileResponse,
  RunList,
  exerciseContinueChoiceId,
  PrologueResponse,
  type Play,
  type LessonNote,
} from '@langplot/shared';
import { Brand } from '@/components/brand';
import { Dialog } from '@/components/dialog';
import { TheoryPage } from '@/components/theory-page';
import { GrammarDetails } from '@/components/grammar-details';
import { StoryJournal } from '@/components/story-journal';
import { StoryPrologue } from '@/components/story-prologue';
import { StoryTabs } from '@/components/story-tabs';
import { useProfile } from '@/components/workspace';
import { api, body, ClientError, errorText } from '@/lib/api';
import {freeLessonCount} from '@langplot/shared';
import { coursePath, theoryPath } from '@/lib/course-paths';
import { MaePhone,HistoricalPhone } from './phone';
import { RichLine, NoteCard, PaperTicket, LessonRecap } from './reading';
import { useSceneSound } from './sound';
import { useVoiceover } from './voiceover';

const phases = [
  ['arrival', 'Прибытие'],
  ['dialogue', 'Перекличка'],
  ['grammar', 'Грамматика'],
  ['ticket', 'Билет'],
  ['reading', 'Плакат'],
  ['practice', 'Практика'],
  ['phone', 'Телефон'],
] as const;
const two = (n: number) => String(n).padStart(2, '0');
const chapterPhaseNames: Record<string, string> = {
  arrival: 'Сцена',
  dialogue: 'Диалог',
  ticket: 'Решение',
  reading: 'Документ',
};
type Runs = ReturnType<typeof RunList.parse>['runs'];
export function LessonPlayer({ slug }: { slug: string }) {
  const { user, setUser } = useProfile();
  async function toggleSound() {
    const { name, nativeLanguage, subtitles, reducedMotion } = user;
    const res = await api('/profile', ProfileResponse, {
      method: 'PATCH',
      body: body({ name, nativeLanguage, subtitles, reducedMotion, sound: !user.sound }),
    });
    setUser(res.user);
  }
  return <Player slug={slug} sound={user.sound} toggleSound={toggleSound} />;
}
export function GuestLessonPlayer({slug}:{slug:string}) {
  const [sound, setSound] = useState(true);
  return (
    <Player slug={slug} guest sound={sound} toggleSound={() => setSound((value) => !value)} />
  );
}
function Player({
  slug,
  guest = false,
  sound,
  toggleSound,
}: {
  slug: string;
  guest?: boolean;
  sound: boolean;
  toggleSound: () => void | Promise<void>;
}) {
  const [listenFirst, setListenFirst] = useState(false);
  const [play, setPlay] = useState<Play | null>(null),
    [runs, setRuns] = useState<Runs>([]),
    [course, setCourse] = useState<ReturnType<typeof RunList.parse>['course']>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [gate,setGate]=useState('');
  const [panel, setPanel] = useState<'journal' | 'ticket' | 'theory' | null>(null),
    [note, setNote] = useState<LessonNote | null>(null),
    [phoneReady, setPhoneReady] = useState(false);
  const [translatedScene, setTranslatedScene] = useState<string | null>(null);
  const [fullRule, setFullRule] = useState<LessonNote | null>(null);
  const [relatedNotes, setRelatedNotes] = useState<LessonNote[]>([]);
  const [hoveredChoice, setHoveredChoice] = useState<string | null>(null);
  const [chatHistoryFor, setChatHistoryFor] = useState<string | null>(null);
  const [screen, setScreen] = useState('lesson');
  const [prologue, setPrologue] = useState<ReturnType<typeof PrologueResponse.parse> | null>(null);
  const [prologueBusy, setPrologueBusy] = useState(false);
  const [prologueError, setPrologueError] = useState('');
  const prologueLock = useRef(false);
  const exerciseContinueButton = useRef<HTMLButtonElement>(null);
  const sceneKey = play ? `${play.id}:${play.state.sceneId}` : '';
  const translationOpen = translatedScene === sceneKey || (play?.view?.phoneSupport?.mode === 'guided' && play.view.layout === 'line' && translatedScene !== 'hide:' + sceneKey);
  const lock = useRef(false),
    loadRequest = useRef(0),
    opener = useRef<HTMLButtonElement | null>(null),
    retry = useRef<{
      playId: string;
      revision: number;
      choiceId: string;
      requestId: string;
    } | null>(null);
  const sceneSound = sound && screen === 'lesson' && !prologue?.required && !fullRule;
  const armSound = useSceneSound(
    sceneSound,
    play?.state.sceneId,
    play?.view?.ambience,
    play?.view?.cue,
  );
  const {
    armVoice,
    replay: repeatSpeech,
    speechError,
  } = useVoiceover(sceneSound, play?.view?.speech);
  const arm = useCallback(() => {
    armSound();
    armVoice();
  }, [armSound, armVoice]);
  const refreshRuns = useCallback(
    async (selectedId?: string) => {
      const r = await api(
        '/lessons/' +
          encodeURIComponent(slug) +
          '/runs' +
          (selectedId ? '?playId=' + encodeURIComponent(selectedId) : ''),
        RunList,
      );
      setRuns(r.runs);
      setCourse(r.course);
    },
    [slug],
  );
  const openLatest = useCallback(async () => {
    const request = ++loadRequest.current;
    setGate('');
    setError('');
    try {
      const res = await api('/lessons/' + encodeURIComponent(slug) + '/plays', PlayResponse, {
        method: 'POST',
        body: '{}',
      });
      if (request !== loadRequest.current) return;
      await refreshRuns();
      const intro =
        res.play.prologueAvailable
          ? await api('/plays/' + res.play.id + '/prologue', PrologueResponse)
          : null;
      if (request !== loadRequest.current) return;
      setPrologue(intro);
      setPlay(res.play);
      setPanel(null);
      setNote(null);
    } catch (e) {
      if (e instanceof ClientError && e.code === 'EDITION_ARCHIVED') {
        const saved = await api('/lessons/'+encodeURIComponent(slug)+'/runs',RunList);
        if (saved.runs[0]) { window.location.replace('/archive/plays/'+saved.runs[0].id); return; }
      }
      if(request===loadRequest.current&&e instanceof ClientError)setGate(e.code);
      if (request === loadRequest.current) setError(errorText(e));
    }
  }, [refreshRuns, slug]);
  useEffect(() => {
    void openLatest();
    return () => {
      loadRequest.current++;
    };
  }, [openLatest]);
  async function changeSound() {
    arm();
    try {
      await toggleSound();
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function changePrologue(page: number, completed: boolean) {
    if (!play || !prologue || prologueLock.current) return;
    prologueLock.current = true;
    setPrologueBusy(true);
    setPrologueError('');
    try {
      const result = await api('/plays/' + play.id + '/prologue', PrologueResponse, {
        method: 'PATCH',
        body: body({ page, completed, revision: prologue.progress.revision }),
      });
      setPrologue(result);
      if (!result.required) window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      setPrologueError(errorText(e));
      if (e instanceof ClientError && e.code === 'PROLOGUE_CONFLICT') {
        try {
          setPrologue(await api('/plays/' + play.id + '/prologue', PrologueResponse));
        } catch (error) {
          setPrologueError(errorText(error));
        }
      }
    } finally {
      prologueLock.current = false;
      setPrologueBusy(false);
    }
  }
  const choose = useCallback(
    async (choiceId: string) => {
      if (
        !play ||
        lock.current ||
        (play.state.exerciseResult && choiceId !== exerciseContinueChoiceId)
      )
        return;
      lock.current = true;
      setBusy(true);
      setError('');
      setNote(null);
      setHoveredChoice(null);
      arm();
      const prior = retry.current;
      const input =
        prior &&
        prior.playId === play.id &&
        prior.choiceId === choiceId &&
        prior.revision === play.revision
          ? prior
          : { playId: play.id, choiceId, revision: play.revision, requestId: crypto.randomUUID() };
      retry.current = input;
      try {
        const result = await api('/plays/' + play.id + '/actions', PlayResponse, {
          method: 'POST',
          body: body({ choiceId, revision: input.revision, requestId: input.requestId }),
        });
        retry.current = null;
        setPlay(result.play);
        if (result.play.view?.layout === 'end') await refreshRuns();
      } catch (e) {
        setError(errorText(e));
        if(e instanceof ClientError)setGate(e.code);
        if (e instanceof ClientError && e.code === 'REVISION_CONFLICT') {
          retry.current = null;
          try {
            const r = await api('/plays/' + play.id, PlayResponse);
            setPlay(r.play);
          } catch (err) {
            setError(errorText(err));
          }
        }
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [play, arm, refreshRuns],
  );
  async function replay(review = false) {
    if (!play || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await api('/plays/' + play.id + (review ? '/review' : '/replay'), PlayResponse, {
        method: 'POST',
        body: '{}',
      });
      setPlay(r.play);
      setNote(null);
      setPanel(null);
      setPhoneReady(false);
      retry.current = null;
      await refreshRuns();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function selectRun(id: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await api('/plays/' + id, PlayResponse);
      setPlay(r.play);
      retry.current = null;
      setNote(null);
      setPanel(null);
      setPhoneReady(false);
      setError('');
      await refreshRuns(id);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function showNote(n: LessonNote, el: HTMLButtonElement, related: LessonNote[] = []) {
    opener.current = el;
    setRelatedNotes(related);
    setNote(n);
  }
  function closeNote() {
    setNote(null);
    opener.current?.focus();
  }
  const view = play?.view,
    layout = view?.layout;
  const exerciseResult =
    play?.state.exerciseResult?.sceneId === play?.state.sceneId
      ? play?.state.exerciseResult
      : undefined;
  useEffect(() => {
    if (exerciseResult && screen === 'lesson')
      exerciseContinueButton.current?.focus({ preventScroll: true });
  }, [exerciseResult, screen]);
  const canAdvance =
    view?.choices.length === 1 && !['task', 'choice', 'phone'].includes(layout ?? '');
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (
        !view ||
        e.defaultPrevented ||
        screen !== 'lesson' ||
        prologue?.required ||
        panel || fullRule ||
        note ||
        busy ||
        exerciseResult ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        el.closest('input,textarea,select,dialog,[contenteditable]')
      )
        return;
      if ((view.layout === 'task' || view.layout === 'choice') && /^[1-9]$/.test(e.key)) {
        const option = view.choices[Number(e.key) - 1];
        if (option) {
          e.preventDefault();
          void choose(option.id);
        }
        return;
      }
      if (
        canAdvance &&
        (e.key === 'ArrowRight' || (!el.closest('button,a') && [' ', 'Enter'].includes(e.key)))
      ) {
        e.preventDefault();
        void choose(view.choices[0]!.id);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [canAdvance, view, panel, fullRule, note, busy, choose, screen, prologue?.required, exerciseResult]);
  const phaseIndex = view ? phases.findIndex((p) => p[0] === view.phase) : -1;
  const historical = !!play && runs.length > 0 && runs[0]?.id !== play.id;
  const gotTicket = play?.state.flags.kept;
  const classic = slug === 'last-row'||view?.interaction==='last-row';
  const companion = !classic && Boolean(view?.presentation);
  const hideLine = companion && layout === 'line' && Boolean(view?.speech) && sound && listenFirst;
  const phaseLabel = (id: string, label: string) =>
    classic ? label : (chapterPhaseNames[id] ?? label);
  const contactName = view?.contact?.name ?? 'Мэй';
  const back = course ? coursePath(course.language,course.level):guest?'/courses':'/dashboard';
  const saveLink='/login?guest=complete&next='+back;
  const gateAction=gate==='SUBSCRIPTION_REQUIRED'?<Link className="lr-primary" href="/dashboard/subscription">Оформить подписку</Link>:gate==='GUEST_LESSON_ONLY'?<Link className="lr-primary" href={'/login?mode=register&next=/play/'+encodeURIComponent(slug)}>Создать аккаунт</Link>:null;
  const theoryOpen = !guest;
  const showJournal = () => {
    setPanel('journal');
    void refreshRuns().catch((e) => setError(errorText(e)));
  };
  return (
    <div className="lr-page">
      <header className="lr-bar">
        <div className="lr-bar-left">
          <Brand />
          <span className="lr-divider" />
          <Link
            href={back}
            aria-label={course?'К урокам курса':guest?'Курсы':'Мои курсы'}
          >
            <ArrowLeft size={15} />
            <span>{course?'К курсу':guest?'Курсы':'Мои курсы'}</span>
          </Link>
        </div>
        <div className="lr-bar-right">
          <span className="lr-level" lang={course?.language ?? 'en'}>
            {course?.language === 'es'
              ? 'Español'
              : course?.language === 'de'
                ? 'Deutsch'
                : 'English'}{' '}
            <b>{course?.level}</b>
          </span>
          <button
            className="lr-tool"
            onClick={() => void changeSound()}
            aria-label={sound ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={sound}
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            className="lr-tool lr-journal-button"
            disabled={!play || busy}
            onClick={showJournal}
          >
            <NotebookText size={17} /> Журнал
          </button>
        </div>
      </header>
      {play && (
        <div className="lr-story-nav">
          <StoryTabs
            label="Разделы урока"
            value={screen}
            onChange={setScreen}
            items={[
              { id: 'lesson', label: 'Урок' },
              { id: 'story', label: 'Сюжет' },
            ]}
          />
        </div>
      )}
      <div
        className="lr-lesson-panel"
        hidden={screen !== 'lesson'}
        role="tabpanel"
        aria-label="Урок"
      >
        {!view || !play ? (
          <div className="lr-loading">
            {error || 'Открываем урок…'}
            {gateAction??(error && <button onClick={() => void openLatest()}>Попробовать снова</button>)}
          </div>
        ) : prologue?.required ? (
          <StoryPrologue
            data={prologue}
            busy={prologueBusy}
            error={prologueError}
            onChange={(page, completed) => void changePrologue(page, completed)}
          />
        ) : (
          <>
            <section
              className={'lr-stage layout-' + layout + (view.dimLights ? ' lr-last-seat' : '')}
              aria-label="Сцена урока"
              style={{ backgroundImage: 'url("' + view.backdrop + '")' }}
            >
              <div className="lr-shade" />
              {view.portrait && (
                <img
                  className="lr-portrait"
                  src={view.portrait}
                  alt={view.speaker ?? 'Оуэн Керр'}
                  key={view.portrait}
                />
              )}
              <div className="lr-topline">
                <span>
                  <i /> {course?.title.toUpperCase()}
                </span>
                <span>{course && 'УРОК ' + two(course.number)}</span>
              </div>
              {layout === 'arrival' ? (
                <div className="lr-intro">
                  <div className="lr-location">
                    <MapPin size={14} /> {view.presentation?.location ?? 'Олдер-Свитч'} <i />{' '}
                    {view.presentation?.time ?? 'Пятница, вечер'}
                  </div>
                  <h1>
                    {classic ? (
                      <>
                        Последний <em>ряд</em>
                      </>
                    ) : (
                      view.title
                    )}
                  </h1>
                  <p>{view.text}</p>
                  {guest ? (
                    <button className="lr-theory-preview" onClick={() => setPanel('theory')}>
                      <BookOpen size={18} />
                      <span>
                        Теория урока<small>Грамматика и лексика · можно изучить заранее</small>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ) : (
                    <Link className="lr-theory-preview" href={theoryPath(slug)+(play?'?playId='+encodeURIComponent(play.id):'')}>
                      <BookOpen size={18} />
                      <span>
                        Теория урока<small>Грамматика и лексика · можно изучить заранее</small>
                      </span>
                      <ArrowRight size={16} />
                    </Link>
                  )}
                  <div className="lr-intro-cta">
                    <button
                      className="lr-primary"
                      disabled={busy}
                      onClick={() => void choose(view.choices[0]!.id)}
                    >
                      Войти в историю <ArrowRight size={19} />
                    </button>
                    <span>
                      <Clock3 size={14} /> {view.presentation?.duration ?? '11–13 минут'}
                    </span>
                  </div>
                </div>
              ) : layout === 'phone' ? (
                <section className="lr-messenger-stage" aria-label="Переписка с персонажем">
                  <header>
                    <span className="lr-location">
                      <MessageCircle size={16} /> {view.phoneMode==='history'?'Запись — ':'На связи '}{contactName}
                    </span>
                    <h1>{view.phoneMode==='history'?'Сохранённый разговор':'Продолжите разговор'}</h1>
                    <p>
                      {view.phoneMode==='history'?'Прочитайте датированную запись разговора':'Прочитайте сообщение и ответьте'}{' '}
                      {play.language === 'es'
                        ? 'по-испански'
                        : play.language === 'de'
                          ? 'по-немецки'
                          : 'по-английски'}{' '}
                      в телефоне ниже.
                    </p>
                    <p className="lr-messenger-topic">
                      {view.phoneMode === 'history'
                        ? 'Сопоставьте запись с событиями главы. После чтения завершите урок.'
                        : view.phoneSupport
                          ? view.phoneSupport.mode==='guided'
                            ? 'Можно выбрать знакомый пример, изменить его или написать свой ответ.'
                            : 'Ответьте своими словами. Перевод сообщения можно открыть прямо в телефоне.'
                          : view.contact?.context ??
                        (gotTicket
                          ? 'Посмотрите время на билете и расскажите Мэй, что вы видите.'
                          : 'Расскажите Мэй, кому вы передали билет.')}
                    </p>
                  </header>
                  {view.phoneMode==='history'&&view.phoneHistory?<HistoricalPhone history={view.phoneHistory} contact={view.contact} language={play.language}/>:<MaePhone
                    key={play.id}
                    playId={play.id}
                    readOnly={false}
                    onReady={setPhoneReady}
                    contact={view.contact}
                    practice={view.phonePractice}
                    support={view.phoneSupport}
                    language={play.language}
                  />}
                  <footer>
                    <p role="status">
                      {view.phoneMode==='history'?'Запись доступна для чтения. Можно завершить урок.':phoneReady
                        ? 'Можете продолжить переписку или завершить урок.'
                        : 'Отправьте сообщение и дождитесь ответа, чтобы завершить урок.'}
                    </p>
                    <div>
                      {classic && gotTicket && (
                        <button className="lr-subtle" onClick={() => setPanel('ticket')}>
                          <Ticket size={16} /> Посмотреть билет
                        </button>
                      )}
                      <button
                        className="lr-primary"
                        disabled={(view.phoneMode!=='history'&&!phoneReady) || busy}
                        onClick={() => void choose('finish')}
                      >
                        Завершить урок <Check size={16} />
                      </button>
                    </div>
                  </footer>
                </section>
              ) : layout === 'end' ? (
                <div className="lr-finale">
                  <div className="lr-finale-copy">
                    <div className="lr-location">
                      <Check size={17} /> Урок завершён
                    </div>
                    <h1>
                      {view.postReview
                        ? 'Журнал сверен'
                        : (view.presentation?.finishTitle ?? 'Конец смены')}
                    </h1>
                    <p>{view.text}</p>
                    {view.studySummary && (
                      <LessonRecap summary={view.studySummary} language={play.language} />
                    )}
                    {classic && gotTicket && (
                      <button className="lr-subtle" onClick={() => setPanel('ticket')}>
                        <Ticket size={16} /> Посмотреть билет
                      </button>
                    )}
                    {guest ? (
                      <div className="lr-guest-finish">
                        {course&&course.number<freeLessonCount?<><Link className="lr-primary" href={course.nextLesson?'/guest/'+course.nextLesson.slug:back}>Продолжить историю <ArrowRight size={16}/></Link>
                        <Link className="lr-subtle" href={saveLink}>Создать аккаунт и сохранить прогресс</Link></>:<>
                          <p>Чтобы перейти к четвёртому уроку, сохраните прогресс в аккаунте. Первые 7 дней полного доступа бесплатны, карта не нужна.</p>
                          <Link className="lr-primary" href={saveLink}>Зарегистрироваться и продолжить <ArrowRight size={16}/></Link>
                          <Link className="lr-subtle" href={saveLink+'&mode=login'}>Уже есть аккаунт? Войти</Link>
                        </>}
                        <Link className="lr-subtle" href="/courses">Все курсы</Link>
                      </div>
                    ) : (
                      <>
                        {course?.nextLesson && (
                          <Link className="lr-primary" href={'/play/' + course.nextLesson.slug}>
                            Следующий урок <ArrowRight size={16} />
                          </Link>
                        )}
                        {course?.number===freeLessonCount&&!course.nextLesson&&<Link className="lr-subtle" href={back}>К следующей главе</Link>}
                        {course?.finale && (
                          <button
                            className="lr-subtle"
                            disabled={busy}
                            onClick={() => void replay(true)}
                          >
                            <NotebookText size={16} /> Повторить ошибки из журнала
                          </button>
                        )}
                        <button
                          className="lr-primary"
                          disabled={busy}
                          onClick={() => (historical ? void openLatest() : void replay())}
                        >
                          {historical ? 'К текущему прохождению' : 'Пройти ещё раз'}{' '}
                          <RotateCcw size={16} />
                        </button>
                        <Link className="lr-subtle" href={theoryPath(slug)+(play?'?playId='+encodeURIComponent(play.id):'')}>
                          <BookOpen size={15} /> Теория урока
                        </Link>
                        <Link className="lr-subtle" href={back}>
                          <ArrowLeft size={15} /> К урокам курса
                        </Link>
                      </>
                    )}
                    {!view.postReview && (
                      <button className="lr-subtle" onClick={() => setChatHistoryFor(play.id)}>
                        <MessageCircle size={16} /> Перечитать переписку
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className={'lr-card ' + (layout === 'reading' ? 'lr-reading' : '')}>
                  <div className="lr-card-label">
                    {layout === 'reading' ? (
                      <BookOpen size={16} />
                    ) : layout === 'task' ? (
                      <Hourglass size={16} />
                    ) : layout === 'choice' ? (
                      <Ticket size={16} />
                    ) : (
                      <span className="lr-speak-icon" />
                    )}
                    <span>
                      {layout === 'reading'
                        ? classic
                          ? 'Плакат Оуэна'
                          : course?.level === 'A1' || course?.level === 'B1'
                            ? 'Чтение'
                            : 'Документ'
                        : layout === 'choice'
                          ? classic
                            ? 'Судьба билета'
                            : 'Решение'
                          : layout === 'task'
                            ? view.practiceHint ? 'Самостоятельная практика' : view.learningSupport
                              ? view.learningSupport.mode === 'supported'
                                ? 'Практика с опорой'
                                : 'Самостоятельная практика'
                              : view.phase === 'grammar'
                              ? 'Грамматика'
                              : view.taskNumber
                                ? 'Лексика'
                                : 'Журнал · Повторение'
                            : (view.speaker ?? 'Олдер-Свитч')}
                    </span>
                    {((classic && view.phase === 'dialogue') ||
                      layout === 'reading' ||
                      view.taskNumber) && (
                      <small>
                        {two(view.taskNumber ?? view.step)} / {two(view.taskTotal ?? view.steps)}
                      </small>
                    )}
                  </div>
                  {view.speech && (
                    <button
                      className="lr-subtle lr-repeat"
                      onClick={repeatSpeech}
                      disabled={!sound}
                      title={
                        sound ? 'Прослушать реплику ещё раз' : 'Включите звук в верхней панели'
                      }
                    >
                      <Volume2 size={15} /> {hideLine ? 'Прослушать реплику' : 'Повторить реплику'}
                    </button>
                  )}
                  {companion && view.speech && sound && (
                    <button
                      className="lr-subtle"
                      aria-pressed={listenFirst}
                      onClick={() => setListenFirst((hidden) => !hidden)}
                    >
                      {hideLine ? 'Показать текст' : 'Скрыть текст для аудирования'}
                    </button>
                  )}
                  {speechError && (
                    <p className="lr-caption" role="status">
                      {speechError}
                    </p>
                  )}
                  {view.caption && <p className="lr-caption">{view.caption}</p>}
                  {view.speechPending && <p className="lr-caption">Озвучка этой реплики готовится.</p>}
                  {!hideLine && (
                    <p
                      className="lr-speech"
                      lang={/[а-яё]/i.test(view.text) ? 'ru' : play.language}
                      aria-live="polite"
                    >
                      <RichLine view={view} onNote={showNote} />
                    </p>
                  )}
                  {view.learningSupport && layout === 'task' && (
                    view.learningSupport.mode === 'supported'
                      ? <aside className="lr-learning-support" aria-label="Образец для первой практики"><strong>Попробуем вместе</strong><p lang={play.language}>{view.learningSupport.model}</p><p>{view.learningSupport.translation}</p><p>{view.learningSupport.explanation}</p><small>Это практика с опорой. Ответ не добавляется в список ошибок.</small></aside>
                      : <details className="lr-learning-support"><summary>Вспомнить пример</summary><p lang={play.language}>{view.learningSupport.model}</p><p>{view.learningSupport.translation}</p><p>{view.learningSupport.explanation}</p></details>
                  )}
                  {view.practiceHint && layout==='task' && !exerciseResult && (
                    <details key={sceneKey} className="lr-learning-support"><summary>Подсказка</summary><p>{view.practiceHint}</p></details>
                  )}
                  {!hideLine && layout === 'line' && (
                    <div className="lr-hint-tools">
                      {view.grammarPreview?.map((rule) => (
                        <button
                          className="lr-rule-preview"
                          key={rule.key}
                          aria-haspopup="dialog"
                          onClick={(e) => showNote(rule, e.currentTarget)}
                        >
                          <BookOpen size={14} /> {rule.title}
                        </button>
                      ))}
                    </div>
                  )}
                  {!hideLine && view.translation && (
                    <div className="lr-translation">
                      <button
                        className="lr-subtle"
                        aria-expanded={translationOpen}
                        aria-controls="lr-sentence-translation"
                        onClick={() => setTranslatedScene(translationOpen ? 'hide:' + sceneKey : sceneKey)}
                      >
                        <Languages size={15} />{' '}
                        {translationOpen ? 'Скрыть перевод' : 'Перевести реплику'}
                      </button>
                      {translationOpen && (
                        <p id="lr-sentence-translation" lang="ru">
                          {view.translation}
                        </p>
                      )}
                    </div>
                  )}
                  {note && (
                    <NoteCard
                      note={note}
                      related={relatedNotes}
                      close={closeNote}
                      language={play.language}
                      onMore={setFullRule}
                    />
                  )}
                  {view.answerExplanation && (
                    <aside className={'lr-feedback'+(view.answerExplanation.correct?'':' is-incorrect')} id="lr-answer-feedback" role="status">
                      {view.answerExplanation.correct?<Check size={15}/>:<X size={15}/>}<div><strong>{view.answerExplanation.correct?'Верно':'Разберём ответ'}</strong><p lang={play.language}>{view.answerExplanation.text}</p><p lang="ru">{view.answerExplanation.translation}</p><p>{view.answerExplanation.explanation}</p></div>
                    </aside>
                  )}
                  {play.state.feedback && !view.answerExplanation && (
                    <div
                      className={'lr-feedback' + (exerciseResult && view.learningSupport?.mode !== 'supported' ? ' is-incorrect' : '')}
                      id="lr-answer-feedback"
                      role="status"
                    >
                      {exerciseResult ? <X size={15} /> : <Radio size={15} />}
                      <span>
                        <strong>{exerciseResult ? view.learningSupport?.mode === 'supported' ? 'Сравним с образцом' : 'Неверный ответ' : 'Подсказка'}</strong>{' '}
                        {play.state.feedback
                          .replace(/\btry again\b/gi, 'compare the answers')
                          .replace(/попробуйте ещ[её] раз/gi, 'сравните варианты')}
                      </span>
                    </div>
                  )}
                  {layout === 'task' || layout === 'choice' ? (
                    <div className={'lr-options ' + (layout === 'choice' ? 'ticket-options' : '')}>
                      {view.choices.map((c, i) => (
                        <button
                          key={`${play.id}:${play.state.sceneId}:${c.id}`}
                          className={[
                            hoveredChoice === `${sceneKey}:${c.id}` ? 'is-hovered' : '',
                            exerciseResult?.selectedChoiceId === c.id && exerciseResult.correctChoiceId!==c.id && view.learningSupport?.mode !== 'supported' ? 'is-incorrect' : '',
                            exerciseResult?.correctChoiceId === c.id ? 'is-correct' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          aria-keyshortcuts={exerciseResult ? undefined : String(i + 1)}
                          aria-describedby={exerciseResult ? 'lr-answer-feedback' : undefined}
                          disabled={busy || !!exerciseResult}
                          onPointerMove={(event) => {
                            if (event.pointerType === 'mouse' && !busy)
                              setHoveredChoice(`${sceneKey}:${c.id}`);
                          }}
                          onPointerLeave={() => setHoveredChoice(null)}
                          onClick={() => void choose(c.id)}
                        >
                          <small>{two(i + 1)}</small>
                          <span lang={play.language}>{c.label}</span>
                          {layout === 'choice' && c.translation && <span className="lr-choice-translation" lang="ru">{c.translation}</span>}
                          {exerciseResult?.selectedChoiceId === c.id && exerciseResult.correctChoiceId!==c.id && (
                            <span className="lr-answer-label">
                              {view.learningSupport?.mode === 'supported' ? <BookOpen size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />} {view.learningSupport?.mode === 'supported' ? 'Сравните с образцом' : 'Неверно'}
                            </span>
                          )}
                          {exerciseResult?.correctChoiceId === c.id && (
                            <span className="lr-answer-label">
                              <Check size={15} aria-hidden="true" /> {view.learningSupport?.mode === 'supported' ? 'По образцу' : 'Верный ответ'}
                            </span>
                          )}
                          {layout === 'choice' && <ArrowRight size={16} />}
                        </button>
                      ))}
                      {exerciseResult && (
                        <div className="lr-answer-continue">
                          <button
                            ref={exerciseContinueButton}
                            className="lr-next"
                            disabled={busy}
                            onClick={() => void choose(exerciseContinueChoiceId)}
                          >
                            Продолжить <ArrowRight size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="lr-forward">
                      <span>
                        {view.marks.length > 0 ? (
                          <>
                            <BookOpen size={13} /> Коснитесь подчёркнутой фразы
                          </>
                        ) : null}
                      </span>
                      {view.artifact === 'ticket' && (
                        <button className="lr-subtle" onClick={() => setPanel('ticket')}>
                          <Ticket size={15} /> Билет
                        </button>
                      )}
                      <button
                        className="lr-next"
                        aria-keyshortcuts="ArrowRight"
                        disabled={busy}
                        onClick={() => void choose(view.choices[0]!.id)}
                      >
                        Дальше <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}
              {error && (
                <div className="lr-error lr-stage-error" role="alert">
                  {error} {gateAction??<button onClick={() => void openLatest()}>Обновить</button>}
                </div>
              )}
            </section>
            <footer className="lr-journey">
              <span>
                <span className="lr-progress-light" />{' '}
                {layout === 'end'
                  ? 'Пройдено'
                  : phaseLabel(view.phase, phases[phaseIndex]?.[1] ?? '')}
              </span>
              <div aria-label="Ход урока">
                {phases.map(([id, label], i) => (
                  <i
                    className={i <= phaseIndex || layout === 'end' ? 'on' : ''}
                    title={phaseLabel(id, label)}
                    key={id}
                  />
                ))}
              </div>
              <small>Прохождение {two(play.runNumber)}</small>
            </footer>
          </>
        )}
      </div>
      {screen === 'story' && play && (
        <div className="lr-story-panel" role="tabpanel" aria-label="Сюжет">
          <StoryJournal endpoint={'/plays/' + play.id + '/story'} language={play.language} />
        </div>
      )}
      {fullRule && play && <Dialog title={fullRule.title} className="lr-theory-dialog" onClose={() => setFullRule(null)}><GrammarDetails slug={slug} playId={play.id} note={fullRule} language={play.language} /></Dialog>}
      {panel === 'ticket' && (
        <Dialog title="Билет Льва" onClose={() => setPanel(null)}>
          <PaperTicket />
        </Dialog>
      )}
      {panel === 'theory' && guest && (
        <Dialog title="Теория урока" className="lr-theory-dialog" onClose={() => setPanel(null)}>
          <TheoryPage slug={slug} playId={play?.id} onBack={() => setPanel(null)} />
        </Dialog>
      )}
      {play && layout === 'end' && chatHistoryFor === play.id && (
        <Dialog
          title={'Переписка — ' + contactName}
          className="lr-chat-history"
          onClose={() => setChatHistoryFor(null)}
        >
          {view?.phoneMode==='history'&&view.phoneHistory?<HistoricalPhone history={view.phoneHistory} contact={view.contact} language={play.language}/>:<MaePhone
            playId={play.id}
            readOnly
            onReady={setPhoneReady}
            contact={view?.contact}
            language={play.language}
          />}
        </Dialog>
      )}
      {panel === 'journal' && play && (
        <Dialog title="Журнал" onClose={() => setPanel(null)}>
          <div className="lr-log">
            <h3>{classic ? 'Следы этого рейса' : 'Записи урока'}</h3>
            {play.state.journal.length ? (
              play.state.journal.map((t, i) => <p key={i}>{t}</p>)
            ) : (
              <p>Здесь появится запись о вашем решении.</p>
            )}
            {classic && gotTicket && (
              <button className="lr-log-link" onClick={() => setPanel('ticket')}>
                <Ticket size={16} /> Развернуть билет <ChevronRight size={15} />
              </button>
            )}
            {view?.phoneAvailable && (
              <button
                className="lr-log-link"
                onClick={() => {
                  setPanel(null);
                  if (layout === 'end') setChatHistoryFor(play.id);
                  else requestAnimationFrame(() => document.getElementById('mae-phone')?.focus());
                }}
              >
                <MessageCircle size={16} />{' '}
                {classic ? 'Переписка с Мэй' : 'Переписка — ' + contactName}{' '}
                <ChevronRight size={15} />
              </button>
            )}
            {guest&&<button className="lr-log-link" onClick={()=>setPanel('theory')}><BookOpen size={16}/> Теория урока</button>}
            {theoryOpen && (
              <Link className="lr-log-link" href={theoryPath(slug)+(play?'?playId='+encodeURIComponent(play.id):'')}>
                <BookOpen size={16} /> Теория урока <ChevronRight size={15} />
              </Link>
            )}
            <h3>Прохождения</h3>
            {runs.map((r) => (
              <button
                className="lr-run"
                key={r.id}
                onClick={() => void selectRun(r.id)}
                disabled={busy || r.id === play.id}
              >
                <span>
                  {classic ? 'Рейс' : 'Попытка'} {two(r.runNumber)}{' '}
                  <small>
                    {!classic
                      ? (r.decision ?? 'Решение ещё не принято')
                      : r.ticket === 'lev'
                        ? 'Билет у Льва'
                        : r.ticket === 'owen'
                          ? 'Билет у Оуэна'
                          : 'До выбора билета'}
                  </small>
                </span>
                <span>{r.finished ? <Check size={16} /> : <ChevronRight size={15} />}</span>
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  );
}
