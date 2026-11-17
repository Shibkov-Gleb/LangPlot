'use client';
import { useId, useRef } from 'react';
export function StoryTabs({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <nav className="story-tabs" role="tablist" aria-label={label}>
      {items.map((item, i) => (
        <button
          type="button"
          role="tab"
          key={item.id}
          id={id + item.id}
          aria-selected={value === item.id}
          tabIndex={value === item.id ? 0 : -1}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          onClick={() => onChange(item.id)}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const next =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? items.length - 1
                  : (i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
            onChange(items[next]!.id);
            buttons.current[next]?.focus();
          }}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
