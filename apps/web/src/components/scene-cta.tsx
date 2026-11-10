'use client';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { api } from '@/lib/api';
const Status = z.object({ signedIn: z.boolean(), slug: z.string().nullable() });
export function SceneCTA() {
  const [status, set] = useState<z.infer<typeof Status>>();
  useEffect(() => {
    const c = new AbortController();
    api('/trial/resume', Status, { signal: c.signal })
      .then(set)
      .catch(() => {});
    return () => c.abort();
  }, []);
  return (
    <div className="scene-cta">
      <Link
        className="button primary"
        href={status?.signedIn ? '/play/' + (status.slug ?? 'last-row') : '/first-scene'}
      >
        {status?.slug
          ? 'Продолжить урок'
          : status?.signedIn
            ? 'Начать первый урок'
            : 'Сыграть первую сцену'}
        <ArrowUpRight size={20} />
      </Link>
      {!status?.signedIn && <small>Можно начать без регистрации</small>}
    </div>
  );
}
