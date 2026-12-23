'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { Cookie, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Dialog } from './dialog';
import { readChoice, trackVisit, revokeVisit } from '@/lib/acquisition';
import {
  analyticsCookie,
  analyticsLifetime,
  allowsVisits,
  legalLinks,
  type AnalyticsChoice,
} from '@langplot/shared';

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
  const [slot, setSlot] = useState<HTMLElement | null>(null);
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
    const resume = () => {
      if (allowsVisits(readChoice())) void trackVisit();
      else if (readChoice()) void revokeVisit();
    };
    window.addEventListener('online', resume);
    if (readChoice() && !allowsVisits(readChoice())) void revokeVisit();
    window.addEventListener('langplot:cookie-settings', settings);
    return () => {
      window.removeEventListener('online', resume);
      window.removeEventListener('langplot:cookie-settings', settings);
    };
  }, []);

  useEffect(() => {
    setSlot(document.getElementById('consent-slot'));
    void trackVisit();
    window.dispatchEvent(new Event('langplot:pageview'));
  }, [pathname]);

  async function save(choice: AnalyticsChoice) {
    const previous = readChoice();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${analyticsCookie}=${choice}.${Date.now()}; Path=/; Max-Age=${analyticsLifetime}; SameSite=Lax${secure}`;
    if (readChoice() !== choice && (choice !== 'none' || readChoice())) {
      setError(true);
      return;
    }
    setPanel(null);
    if (!allowsVisits(choice)) {
      if (allowsVisits(previous) || document.cookie.includes('langplot_analytics_v1='))
        await revokeVisit();
    } else {
      void trackVisit();
      if (!allowsVisits(previous)) window.dispatchEvent(new Event('langplot:consented'));
    }
    // Removing a script tag cannot stop JavaScript which has already run.
    if (choice !== 'all' && choice !== 'vk' && document.getElementById('tmr-code')) {
      location.reload();
      return;
    }
    window.dispatchEvent(new Event('langplot:pageview'));
  }

  const actions = (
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
  );
  const notice = (
    <aside className="cookie-panel" aria-label="Настройки cookie">
      <Cookie size={17} aria-hidden="true" />
      <p>
        Разрешить аналитику LangPlot и VK для оценки рекламы?{' '}
        <a href={legalLinks.analytics} target="_blank" rel="noopener noreferrer">
          О cookie
        </a>
      </p>
      {actions}
      <button
        className="cookie-close"
        type="button"
        aria-label="Закрыть без изменений"
        onClick={() => setPanel(null)}
      >
        <X size={17} />
      </button>
      {error && <p role="alert">Браузер заблокировал сохранение выбора.</p>}
    </aside>
  );
  return (
    <>
      <Script src="/vk-pixel.js" strategy="afterInteractive" />
      {panel === 'intro' && (slot?.isConnected ? createPortal(notice, slot) : notice)}
      {panel === 'settings' && (
        <Dialog title="Настройки cookie" onClose={() => setPanel(null)}>
          <aside className="cookie-options" aria-label="Настройки cookie">
            <p>
              Для входа достаточно служебных cookie. Аналитика добровольна.{' '}
              <a href={legalLinks.analytics} target="_blank" rel="noopener noreferrer">
                Условия согласия
              </a>
            </p>
            <label>
              <input type="checkbox" checked={local} onChange={(e) => setLocal(e.target.checked)} />
              Аналитика LangPlot — источник, устройство, выбор курса, история шагов в уроках и при
              регистрации
            </label>
            <label>
              <input type="checkbox" checked={vk} onChange={(e) => setVk(e.target.checked)} />
              Пиксель VK Рекламы — просмотры, ответ, завершение демо и регистрация
            </label>
            {error && <p role="alert">Браузер заблокировал сохранение выбора.</p>}
            {actions}
          </aside>
        </Dialog>
      )}
    </>
  );
}
