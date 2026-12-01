'use client';
import { useEffect, useState } from 'react';
import { TheoryResponse, type LessonNote } from '@langplot/shared';
import { api, errorText } from '@/lib/api';
import { GrammarArticle } from './grammar-article';

export function GrammarDetails({ slug, playId, note, language }: { slug: string; playId: string; note: LessonNote; language: string }) {
  const [data, setData] = useState<ReturnType<typeof TheoryResponse.parse>>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api('/lessons/' + encodeURIComponent(slug) + '/theory?playId=' + encodeURIComponent(playId), TheoryResponse, { signal: controller.signal })
      .then(setData).catch(e => { if (!controller.signal.aborted) setError(errorText(e)); });
    return () => controller.abort();
  }, [slug, playId]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Открываем правило…</p>;
  const guide = data.grammarGuides.find(g => g.key === note.key);
  return <GrammarArticle note={note} guide={guide} language={language} />;
}
