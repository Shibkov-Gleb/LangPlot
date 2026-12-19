'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Save, Volume2, Waves, UserRound } from 'lucide-react';
import {
  ProfileResponse,
  ProfileSettings,
  roleNames,
  isStaff,
  LEGAL_VERSION,
} from '@langplot/shared';
import { MarketingChoices } from '@/components/legal-consents';
import { useProfile } from '@/components/workspace';
import { api, body, errorText } from '@/lib/api';
import { AccountSecurity } from '@/components/account-security';
import { CookieSettingsButton } from '@/components/visit';
export default function SettingsPage() {
  const { user, setUser } = useProfile();
  const [values, setValues] = useState(
    ProfileSettings.parse({
      name: user.name,
      nativeLanguage: user.nativeLanguage,
      sound: user.sound,
      subtitles: user.subtitles,
      reducedMotion: user.reducedMotion,
    }),
  );
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [marketing, setMarketing] = useState({
    marketingDataConsent: user.marketingDataConsent,
    advertisingConsent: user.advertisingConsent,
  });
  async function saveMarketing() {
    setPending(true);
    setError('');
    setMessage('');
    try {
      const result = await api('/profile/marketing', ProfileResponse, {
        method: 'PUT',
        body: body({ ...marketing, legalVersion: LEGAL_VERSION }),
      });
      setUser(result.user);
      setMarketing({
        marketingDataConsent: result.user.marketingDataConsent,
        advertisingConsent: result.user.advertisingConsent,
      });
      setMessage(
        result.user.marketingSubscribed
          ? 'Вы подписались на рекламные письма.'
          : 'Рекламная рассылка отключена.',
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    setMessage('');
    try {
      const result = await api('/profile', ProfileResponse, {
        method: 'PATCH',
        body: body(values),
      });
      setUser(result.user);
      setMessage('Настройки сохранены.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="page-title">
        <div>
          <h1>
            Настройки<span>.</span>
          </h1>
          <p>Имя, звук и анимация. Настройки сохраняются в вашем аккаунте.</p>
        </div>
      </div>
      <form className="settings-form" onSubmit={save}>
        <section className="panel">
          <div className="panel-heading">
            <UserRound size={20} />
            <h2>Мой аккаунт</h2>
          </div>
          <p className="account-email">{user.email}</p>
          <label className="field">
            Как к вам обращаться
            <input
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
              required
              maxLength={60}
              autoComplete="nickname"
            />
          </label>
        </section>
        <section className="panel">
          <h2>Игровое пространство</h2>
          {[
            {
              key: 'sound' as const,
              label: 'Звук и озвучка',
              note: 'Голоса персонажей, атмосфера и звуковые эффекты в уроках.',
              icon: Volume2,
            },
            {
              key: 'reducedMotion' as const,
              label: 'Меньше анимации',
              note: 'Отключить декоративное движение и плавную прокрутку на всём сайте. Системная настройка устройства тоже учитывается.',
              icon: Waves,
            },
          ].map(({ key, label, note, icon: Icon }) => (
            <label className="toggle-row" key={key}>
              <Icon size={21} />
              <span>
                <strong>{label}</strong>
                <small>{note}</small>
              </span>
              <input
                className="toggle"
                type="checkbox"
                checked={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.checked })}
              />
            </label>
          ))}
        </section>
        <section className="panel">
          <h2>Письма LangPlot</h2>
          <MarketingChoices value={marketing} onChange={setMarketing} />
          <button
            type="button"
            className="button secondary"
            disabled={pending}
            onClick={saveMarketing}
          >
            Сохранить выбор для рассылки
          </button>
        </section>
        <section className="panel">
          <h2>Аналитика посещений</h2>
          <p>Выбор для LangPlot и VK Рекламы действует только в этом браузере.</p>
          <CookieSettingsButton />
        </section>
        <section className="panel subscription-panel">
          <h2>Подписка</h2>
          <p>Период доступа, способ оплаты, продление и возвраты собраны на отдельной странице.</p>
          <Link className="button secondary" href="/dashboard/subscription">
            Управлять подпиской
          </Link>
        </section>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="success-box" role="status">
            {message}
          </p>
        )}
        <button className="button primary" disabled={pending}>
          <Save size={17} />
          {pending ? 'Сохраняем…' : 'Сохранить настройки'}
        </button>
      </form>
      <AccountSecurity />
    </>
  );
}
