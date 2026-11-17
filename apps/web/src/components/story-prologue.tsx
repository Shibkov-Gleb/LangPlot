'use client';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import type { PrologueResponse } from '@langplot/shared';
import { useEffect, useRef } from 'react';
export function StoryPrologue({
  data,
  onChange,
  busy,
  error,
}: {
  data: PrologueResponse;
  onChange: (page: number, completed: boolean) => void;
  busy: boolean;
  error: string;
}) {
  const index = data.progress.page,
    page = data.pages[index]!;
  const section = useRef<HTMLElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    previous = useRef(page.id);
  useEffect(() => {
    if (previous.current !== page.id) {
      section.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      title.current?.focus({ preventScroll: true });
    }
    previous.current = page.id;
  }, [page.id]);
  return (
    <section
      ref={section}
      className="story-prologue"
      aria-label="Предыстория Последней переклички"
      aria-busy={busy}
    >
      <div className="prologue-visual" key={page.id}>
        <img
          src={page.image}
          alt={page.imageAlt}
          style={{ objectPosition: page.imagePosition }}
          fetchPriority="high"
        />
        <span className="prologue-course">
          Последняя перекличка <small>Английский A2</small>
        </span>
      </div>
      <div className="prologue-copy">
        <span className="prologue-eyebrow">
          <MapPin size={15} />
          {page.eyebrow}
        </span>
        <h1 ref={title} tabIndex={-1}>
          {page.title}
        </h1>
        {page.paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <div
          className="prologue-progress"
          aria-label={'Страница ' + (index + 1) + ' из ' + data.pages.length}
        >
          {data.pages.map((item, i) => (
            <span key={item.id} className={i <= index ? 'is-read' : ''} />
          ))}
          <small>
            {index + 1} / {data.pages.length}
          </small>
        </div>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        <div className="prologue-actions">
          {index > 0 && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => onChange(index - 1, false)}
            >
              <ArrowLeft size={16} /> Назад
            </button>
          )}
          <button
            className="button primary"
            disabled={busy}
            onClick={() =>
              onChange(Math.min(index + 1, data.pages.length - 1), index === data.pages.length - 1)
            }
          >
            {busy ? 'Сохраняем…' : index === data.pages.length - 1 ? 'К первому уроку' : 'Далее'}{' '}
            <ArrowRight size={16} />
          </button>
        </div>
        <button
          className="prologue-skip"
          disabled={busy}
          onClick={() => onChange(data.pages.length - 1, true)}
        >
          Пропустить вступление
        </button>
        <p className="prologue-footnote">
          К предыстории можно вернуться во вкладке «Сюжет». События и персонажи будут появляться там
          по ходу игры.
        </p>
      </div>
    </section>
  );
}
