'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { OkResponse } from '@langplot/shared';
import { PasswordField } from './password-field';
import { api, body, errorText } from '@/lib/api';
export function AccountSecurity() {
  const router = useRouter();
  const [values, setValues] = useState({ currentPassword: '', password: '', confirmation: '' });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (values.password !== values.confirmation) {
      setError('Новые пароли не совпадают.');
      return;
    }
    setBusy(true);
    try {
      await api('/profile/password', OkResponse, { method: 'POST', body: body(values) });
      router.replace('/login?mode=login&reset=done');
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <section className="panel account-security">
      <div className="panel-heading">
        <KeyRound size={20} />
        <h2>Безопасность</h2>
      </div>
      <p>
        Смените пароль, если забыли его или хотите обновить. После изменения понадобится войти
        заново на всех устройствах.
      </p>
      <form onSubmit={save}>
        <PasswordField
          label="Текущий пароль"
          name="currentPassword"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={(e) => setValues({ ...values, currentPassword: e.target.value })}
        />
        <PasswordField
          label="Новый пароль"
          name="password"
          autoComplete="new-password"
          minLength={6}
          value={values.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />
        <PasswordField
          label="Повторите новый пароль"
          name="confirmation"
          autoComplete="new-password"
          minLength={6}
          value={values.confirmation}
          onChange={(e) => setValues({ ...values, confirmation: e.target.value })}
        />
        <small>От 6 символов. Выберите пароль, который не используете на других сайтах.</small>
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        <div className="security-actions">
          <button className="button secondary" disabled={busy}>
            {busy ? 'Меняем пароль…' : 'Изменить пароль'}
          </button>
          <a href="/forgot-password">Не помню текущий пароль</a>
        </div>
      </form>
    </section>
  );
}
