'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Languages, Bookmark } from 'lucide-react';
import { LessonView, type LessonNote } from '@langplot/shared';
import { z } from 'zod';
import { api, body, ClientError, errorText } from '@/lib/api';
import { trackVisit } from '@/components/visit';
import { RichLine } from '../(workspace)/play/last-row/reading';
import { useSceneSound } from '../(workspace)/play/last-row/sound';
import { Dialog } from '@/components/dialog';
const Sample = z.object({
  scene: z.string(),
  revision: z.number(),
  view: LessonView,
  complete: z.boolean(),
  translation: z.string().nullable(),
  feedback: z.string().nullable(),
});
export default function SamplePage() {
  const router = useRouter(),
    [sample, set] = useState<z.infer<typeof Sample>>(),
    [feedback, error] = useState(''),
    [busy, wait] = useState(false),
    [translated, translate] = useState(false),
    [note, setNote] = useState<LessonNote | null>(null);
  const lock = useRef(false),
    retry = useRef<{ revision: number; choiceId: string; requestId: string } | null>(null);
  const [sound, setSound] = useState(false);
  const arm = useSceneSound(sound, sample?.scene, sample?.view.ambience, sample?.view.cue);
  const open = useCallback(async () => {
    try {
      await trackVisit();
      set(await api('/trial/open', Sample, { method: 'POST', body: '{}' }));
      error('');
    } catch (e) {
      if (e instanceof ClientError && e.code === 'TRIAL_CLAIMED') router.replace('/play/last-row');
      else error(errorText(e));
    }
  }, [router]);
  useEffect(() => {
    void open();
  }, [open]);
  async function choose(choiceId: string) {
    if (!sample || lock.current) return;
    lock.current = true;
    wait(true);
    error('');
    const action =
      retry.current?.revision === sample.revision && retry.current.choiceId === choiceId
        ? retry.current
        : { revision: sample.revision, choiceId, requestId: crypto.randomUUID() };
    retry.current = action;
    try {
      set(await api('/trial/actions', Sample, { method: 'POST', body: body(action) }));
      retry.current = null;
      translate(false);
      setNote(null);
    } catch (e) {
      if (e instanceof ClientError && e.status === 409) await open();
      else error(errorText(e));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const v = sample?.view;
  return (
    <main
      className="trial-stage"
      id="main"
      style={{
        backgroundImage: v
          ? 'linear-gradient(180deg,rgba(3,12,16,.48),rgba(3,12,16,.1) 30%,rgba(3,12,16,.9)), url("' +
            v.backdrop +
            '")'
          : undefined,
      }}
    >
      <header className="trial-header">
        <Link href="/">
          <ArrowLeft size={17} /> LangPlot
        </Link>
        <span>Английский · A2</span>
        <button
          className="trial-sound"
          aria-pressed={sound}
          onClick={() => {
            arm();
            setSound(!sound);
          }}
        >
          {sound ? 'Выключить звук сцены' : 'Включить звук сцены'}
        </button>
      </header>
      {v?.portrait && <img className="trial-portrait" src={v.portrait} alt="" />}
      <article className="trial-dialogue">
        <div className="trial-heading">
          <span>Последний ряд</span>
          <small>Пробная сцена</small>
        </div>
        {!sample || !v ? (
          <p role="status">Открываем сцену…</p>
        ) : (
          <>
            <p className="trial-speaker">{v.speaker ?? 'Олдер-Свитч · Конечная остановка'}</p>
            <h1 tabIndex={-1} className="trial-line" aria-live="polite">
              <RichLine view={v} onNote={setNote} />
            </h1>
            {sample.translation && (
              <>
                <button
                  className="trial-translate"
                  aria-expanded={translated}
                  onClick={() => translate(!translated)}
                >
                  <Languages size={16} />
                  {translated ? 'Скрыть перевод' : 'Показать перевод'}
                </button>
                {translated && <p className="trial-translation">{sample.translation}</p>}
              </>
            )}
            {sample.feedback && (
              <p role="status" className="trial-feedback">
                {sample.feedback}
              </p>
            )}
            {sample.complete ? (
              <div className="trial-save">
                <p>
                  Верно. <b>Am taking</b> описывает поездку сейчас. В следующей сцене Оуэн попросит
                  ваш билет.
                </p>
                <Link className="button primary" href="/login?sample=1">
                  <Bookmark size={17} /> Сохранить и продолжить
                </Link>
              </div>
            ) : (
              <div className="trial-choices">
                {v.choices.map((c) => (
                  <button
                    className={'button ' + (v.choices.length === 1 ? 'primary' : 'secondary')}
                    disabled={busy}
                    key={c.id}
                    onClick={() => choose(c.id)}
                  >
                    {c.label}
                    {v.choices.length === 1 && <ArrowRight size={16} />}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {feedback && (
          <div className="error-box" role="alert">
            {feedback} <button onClick={open}>Восстановить сцену</button>
          </div>
        )}
        {note && (
          <Dialog title={note.title} onClose={() => setNote(null)}>
            <p>{note.meaning}</p>
            {note.example && <p lang="en">{note.example}</p>}
          </Dialog>
        )}
      </article>
    </main>
  );
}
