'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail, Check, KeyRound } from 'lucide-react';
import { z } from 'zod';
import { PasswordRecoveryStatus, OkResponse } from '@langplot/shared';
import { Brand } from './brand';
import { PasswordField } from './password-field';
import { useStudyResource } from '@/lib/use-study-resource';
import { api, body, errorText } from '@/lib/api';
const ResetStatus = z.object({ valid: z.boolean() });
export function PasswordRecoveryForm({ reset = false }: { reset?: boolean }) {
  const router = useRouter();
  const recovery = useStudyResource('/session/recovery', PasswordRecoveryStatus);
  const status = useStudyResource('/session/reset-password', ResetStatus);
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false),
    [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setInterval(() => setCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (reset && password !== confirmation) {
      setError('Пароли не совпадают.');
      return;
    }
    setBusy(true);
    try {
      await api('/session/' + (reset ? 'reset-password' : 'forgot-password'), OkResponse, {
        method: 'POST',
        body: body(reset ? { password, confirmation } : { email }),
      });
      if (reset) router.replace('/login?mode=login&reset=done');
      else {
        setSent(true);
        setCooldown(60);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const available = reset ? status.data?.valid : recovery.data?.available;
  const loading = reset ? !status.data && !status.error : !recovery.data && !recovery.error;
  return (
    <main className="recovery-page" id="main">
      <header>
        <Brand />
        <Link href="/login?mode=login">
          <ArrowLeft size={16} />
          Ко входу
        </Link>
      </header>
      <section className="recovery-card">
        <span className="recovery-icon">
          {reset ? <KeyRound size={25} /> : sent ? <Check size={25} /> : <Mail size={25} />}
        </span>
        <h1>
          {reset ? 'Ваш новый пароль' : sent ? 'Проверьте почту' : 'Вернёмся к вашей истории'}
        </h1>
        <p>
          {reset
            ? 'Задайте постоянный пароль вместо временного из письма. Прогресс и покупки останутся в аккаунте.'
            : sent
              ? 'Если аккаунт с этим адресом существует, мы отправим письмо с временным паролем. Проверьте также папку «Спам».'
              : 'Укажите почту аккаунта. Пришлём сгенерированный временный пароль для восстановления доступа.'}
        </p>
        {loading ? (
          <p role="status">Проверяем возможность восстановления…</p>
        ) : available ? (
          <form onSubmit={submit}>
            {reset ? (
              <>
                <PasswordField
                  label="Новый пароль"
                  name="password"
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordField
                  label="Повторите пароль"
                  name="confirmation"
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
                <small>
                  От 6 символов. Временный пароль из письма повторно использовать нельзя.
                </small>
              </>
            ) : (
              <label className="field">
                Электронная почта
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            {error && (
              <p role="alert" className="error-box">
                {error}
              </p>
            )}
            <button className="button primary full" disabled={busy || !!cooldown}>
              {busy
                ? 'Подождите…'
                : reset
                  ? 'Сохранить новый пароль'
                  : cooldown
                    ? 'Повторить через ' + cooldown + ' с'
                    : sent
                      ? 'Отправить ещё раз'
                      : 'Получить временный пароль'}
              <ArrowRight size={17} />
            </button>
            {!reset && (
              <p className="recovery-note">
                Пароль из письма действует 30 минут и используется один раз. Пока вы не завершите
                восстановление, прежний пароль продолжает работать.
              </p>
            )}
            {sent && (
              <Link className="recovery-login-link" href="/login?mode=login">
                У меня есть пароль из письма — войти
              </Link>
            )}
          </form>
        ) : (
          <div className="recovery-unavailable">
            <p role="status">
              {reset
                ? 'Временный вход не найден или уже истёк. Запросите новое письмо и войдите с паролем из него.'
                : (recovery.error ??
                  'Восстановление по почте временно недоступно. Мы поможем вернуть доступ через поддержку.')}
            </p>
            {reset ? (
              <Link className="button secondary" href="/forgot-password">
                Запросить новое письмо
              </Link>
            ) : (
              <a className="button secondary" href="mailto:langplot@mail.ru">
                Написать в поддержку
              </a>
            )}
          </div>
        )}
      </section>
      <footer>
        <Link href="/">На главную</Link>
        <a href="/legal#privacy">Как мы защищаем данные</a>
      </footer>
    </main>
  );
}
