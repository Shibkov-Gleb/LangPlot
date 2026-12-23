'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { openGuest } from '@/lib/open-guest';
import { GuestLessonPlayer } from '@/app/(workspace)/play/last-row/lesson-player';
import { errorText } from '@/lib/api';

export default function GuestLessonPage({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    openGuest()
      .then((session) => {
        if (!active) return;
        if (session.guest) setReady(true);
        else router.replace('/play/' + encodeURIComponent(slug));
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [router, attempt, slug]);
  return (
    <main id="main" className="player-main">
      {ready ? (
        <GuestLessonPlayer key={slug} slug={slug} />
      ) : (
        <div className="lr-page">
          <div className="lr-loading">
            {error ? (
              <>
                <p role="alert">{error}</p>
                <button
                  onClick={() => {
                    setError('');
                    setAttempt((value) => value + 1);
                  }}
                >
                  Попробовать снова
                </button>
              </>
            ) : (
              <p role="status">Открываем урок…</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
