'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { Cookie, X } from 'lucide-react';
import {
  analyticsChoice,
  analyticsCookie,
  analyticsLifetime,
  allowsVisits,
  legalLinks,
  type AnalyticsChoice,
} from '@langplot/shared';

function readChoice() {
  const key = analyticsCookie + '=';
  return analyticsChoice(
    document.cookie
      .split('; ')
      .find((part) => part.startsWith(key))
      ?.slice(key.length),
  );
}

let pending: Promise<void> | undefined;
export function trackVisit() {
  if (!allowsVisits(readChoice())) return;
  if (!pending) {
    const campaign = new URLSearchParams(location.search).get('utm_source');
    let source = campaign && /^[a-z0-9._-]{1,64}$/i.test(campaign) ? campaign : 'direct';
    if (source === 'direct' && document.referrer) {
      try {
        const ref = new URL(document.referrer);
        if (ref.host !== location.host) source = ref.hostname.slice(0, 64);
      } catch {}
    }
    const send = async () => {
      if (!allowsVisits(readChoice())) return;
      const response = await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source }),
        credentials: 'same-origin',
      });
      if (!response.ok) throw Error('visit');
    };
    pending = (navigator.locks ? navigator.locks.request('langplot-first-visit', send) : send())
      .then(() => undefined)
      .catch(() => {
        pending = undefined;
      });
  }
  return pending;
}

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      className="cookie-settings-link"
      onClick={() => window.dispatchEvent(new Event('langplot:cookie-settings'))}
    >
      Настройки cookie
    </button>
  );
}

export function VisitTracker() {
  const pathname = usePathname();
  const [panel, setPanel] = useState<'intro' | 'settings' | null>(null);
  const [local, setLocal] = useState(false);
  const [vk, setVk] = useState(false);
  const [error, setError] = useState(false);

  function settings() {
    const choice = readChoice();
    setLocal(allowsVisits(choice));
    setVk(choice === 'all' || choice === 'vk');
    setError(false);
    setPanel('settings');
  }

  useEffect(() => {
    if (location.hash === '#cookie-settings') {
      history.replaceState(history.state, '', location.pathname + location.search);
      settings();
    } else if (!readChoice()) setPanel((current) => current ?? 'intro');
    window.addEventListener('langplot:cookie-settings', settings);
    return () => window.removeEventListener('langplot:cookie-settings', settings);
  }, []);

  useEffect(() => {
    void trackVisit();
    window.dispatchEvent(new Event('langplot:pageview'));
  }, [pathname]);

  function save(choice: AnalyticsChoice) {
    const previous = readChoice();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${analyticsCookie}=${choice}.${Date.now()}; Path=/; Max-Age=${analyticsLifetime}; SameSite=Lax${secure}`;
    if (readChoice() !== choice && (choice !== 'none' || readChoice())) {
      setError(true);
      return;
    }
    setPanel(null);
    if (!allowsVisits(choice)) {
      pending = undefined;
      if (allowsVisits(previous)) {
        void fetch('/api/visit', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          keepalive: true,
        }).catch(() => {});
      }
    } else void trackVisit();
    // Removing a script tag cannot stop JavaScript which has already run.
    if (choice !== 'all' && choice !== 'vk' && document.getElementById('tmr-code')) {
      location.reload();
      return;
    }
    window.dispatchEvent(new Event('langplot:pageview'));
  }

  return (
    <>
      <Script src="/vk-pixel.js" strategy="afterInteractive" />
      {panel && (
        <aside className="cookie-panel" data-panel={panel} aria-label="Настройки cookie">
          <div className="cookie-heading">
            <Cookie size={19} aria-hidden="true" />
            <strong>Настройки cookie</strong>
            <button type="button" onClick={() => setPanel(null)} aria-label="Закрыть без изменений">
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          {panel === 'intro' ? (
            <p>
              Разрешите LangPlot собирать статистику посещений, а пикселю VK Рекламы — учитывать
              просмотры страниц? Отказ не влияет на доступ к урокам.{' '}
              <a href={legalLinks.analytics} target="_blank" rel="noopener noreferrer">
                Условия согласия
              </a>
            </p>
          ) : (
            <>
              <p>
                Для входа нужны только служебные cookie. Аналитика добровольна.{' '}
                <a href={legalLinks.analytics} target="_blank" rel="noopener noreferrer">
                  Условия согласия
                </a>
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={local}
                  onChange={(e) => setLocal(e.target.checked)}
                />
                Аналитика LangPlot — посещения и прохождение уроков
              </label>
              <label>
                <input type="checkbox" checked={vk} onChange={(e) => setVk(e.target.checked)} />
                Пиксель VK Рекламы — передача данных о просмотрах в ООО «ВК»
              </label>
            </>
          )}
          {error && (
            <p role="alert">Браузер заблокировал сохранение выбора. Проверьте настройки cookie.</p>
          )}
          <div className="cookie-actions">
            {panel === 'intro' && (
              <button type="button" onClick={settings}>
                Настроить
              </button>
            )}
            <button type="button" onClick={() => save('none')}>
              Отказаться
            </button>
            {panel === 'intro' ? (
              <button type="button" onClick={() => save('all')}>
                Разрешить всё
              </button>
            ) : (
              <button
                type="button"
                onClick={() => save(local ? (vk ? 'all' : 'local') : vk ? 'vk' : 'none')}
              >
                Сохранить выбор
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
