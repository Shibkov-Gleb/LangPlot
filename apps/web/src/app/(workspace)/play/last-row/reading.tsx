'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import { BookOpen, Clock3, Ticket, X } from 'lucide-react';
import type { LessonNote, LessonView } from '@langplot/shared';
import { lastRowTicket, annotatedSegments } from '@langplot/shared';

export function RichLine({
  view,
  onNote,
}: {
  view: LessonView;
  onNote: (n: LessonNote, el: HTMLButtonElement, related?: LessonNote[]) => void;
}) {
  const pieces = annotatedSegments(view).map(({ start, text, notes }) => {
    if (!notes.length || !text.trim()) return text;
    // Inline buttons have their own text layout: edge spaces inside a button
    // collapse visually, even though textContent still contains them.
    const leading = text.match(/^\s+/)?.[0] ?? '';
    const trailing = text.match(/\s+$/)?.[0] ?? '';
    const grammar = notes.some((n) => n.kind === 'grammar');
    const word = notes.some((n) => n.kind === 'word');
    return (
      <Fragment key={start}>
        {leading}
        <button
          className={'lr-mark' + (grammar ? ' is-rule' : '') + (grammar && word ? ' is-both' : '')}
          aria-haspopup="dialog"
          title={
            grammar && word
              ? 'Перевод слова и грамматика'
              : grammar
                ? 'Пояснение грамматики'
                : 'Перевод слова'
          }
          onClick={(e) => onNote(notes[0]!, e.currentTarget, notes.slice(1))}
        >
          {text.slice(leading.length, text.length - trailing.length)}
        </button>
        {trailing}
      </Fragment>
    );
  });
  return (
    <>
      {pieces.map((piece, i) => (
        <Fragment key={`piece:${i}`}>
          {typeof piece === 'string' && piece.includes('____')
            ? piece.split('____').map((text, part) => (
                <Fragment key={part}>
                  {part > 0 && (
                    <span className="lr-gap" aria-label="Пропуск">
                      …
                    </span>
                  )}
                  {text}
                </Fragment>
              ))
            : piece}
        </Fragment>
      ))}
    </>
  );
}
export function NoteCard({
  note,
  related = [],
  close,
  language = 'en',
  onMore,
}: {
  note: LessonNote;
  related?: LessonNote[];
  close: () => void;
  language?: string;
  onMore?: (note: LessonNote) => void;
}) {
  const dismiss = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState(note.key);
  useEffect(() => {
    setSelected(note.key);
    dismiss.current?.focus();
  }, [note]);
  const notes = [note, ...related];
  const active = notes.find((n) => n.key === selected) ?? note;
  return (
    <div
      className="lr-note"
      role="dialog"
      aria-label={
        related.length
          ? 'Подсказки к фразе'
          : note.kind === 'grammar'
            ? 'Пояснение грамматики'
            : 'Перевод слова'
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }}
    >
      <div className="lr-note-head">
        <span>
          <BookOpen size={15} /> {active.kind === 'grammar' ? 'Грамматика' : 'Перевод'}
        </span>
        <button ref={dismiss} onClick={close} aria-label="Закрыть подсказку">
          <X size={16} />
        </button>
      </div>
      {related.length > 0 && (
        <div className="lr-note-switch" aria-label="Тип подсказки">
          {notes.map((n) => (
            <button
              key={n.key}
              aria-pressed={active.key === n.key}
              onClick={() => setSelected(n.key)}
            >
              {n.kind === 'grammar' ? 'Грамматика' : 'Лексика'}
            </button>
          ))}
        </div>
      )}
      <strong lang={active.kind === 'grammar' ? 'ru' : language}>{active.title}</strong>
      <p>{active.meaning}</p>
      {active.example && (
        <p className="lr-example" lang={language}>
          {active.example}
        </p>
      )}
      {active.kind === 'grammar' && onMore && <button className="lr-read-more" onClick={() => onMore(active)}>Читать больше <BookOpen size={14} /></button>}
    </div>
  );
}
export function LessonRecap({
  summary,
  language = 'en',
}: {
  summary: NonNullable<LessonView['studySummary']>;
  language?: string;
}) {
  return (
    <section className="lr-recap" aria-label="Что изучили в уроке">
      <h2>Что изучили в уроке</h2>
      <dl>
        {!!summary.topics?.vocabulary.length && (
          <div>
            <dt>Тема</dt>
            <dd>{summary.topics.vocabulary.join(' · ')}</dd>
          </div>
        )}
        <div>
          <dt>Грамматика</dt>
          <dd>
            {[...new Set(summary.grammar.map((rule) => rule.title))].join(' · ') ||
              'Повторение знакомых конструкций'}
          </dd>
        </div>
        <div>
          <dt>Слов и выражений</dt>
          <dd className="lr-recap-count">{summary.wordCount}</dd>
        </div>
      </dl>
      {summary.vocabulary.length > 0 && (
        <details>
          <summary>
            Лексика урока{' '}
            <span lang={language}>
              {summary.vocabulary
                .slice(0, 5)
                .map((word) => word.word)
                .join(' · ')}
              {summary.vocabulary.length > 5 ? '…' : ''}
            </span>
          </summary>
          <dl className="lr-recap-words">
            {summary.vocabulary.map((word) => (
              <div key={word.key}>
                <dt lang={language}>{word.word}</dt>
                <dd>{word.meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}
export function PaperTicket() {
  return (
    <div className="lr-paper" aria-label="Билет Льва">
      <div className="lr-paper-head">
        <Ticket size={17} /> {lastRowTicket.issuer}
      </div>
      <div className="lr-paper-place">{lastRowTicket.stop}</div>
      <div className="lr-paper-caption">{lastRowTicket.label}</div>
      <div className="lr-paper-values">
        <span>
          ARRIVAL
          <strong>
            <Clock3 size={14} /> {lastRowTicket.arrival}
          </strong>
        </span>
        <span>
          FARE<strong>{lastRowTicket.fare}</strong>
        </span>
      </div>
    </div>
  );
}
