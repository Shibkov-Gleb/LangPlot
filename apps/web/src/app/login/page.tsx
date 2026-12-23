'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react';
import {
  ProfileResponse,
  MyCoursesResponse,
  freeLessonCount,
  SessionResponse,
  LEGAL_VERSION,
  Language,
  languageNames,
  demoLevels,
  LoginResponse,
} from '@langplot/shared';
import { AccountConsents } from '@/components/legal-consents';
import { step, visitHeaders, visitReady, vkGoal } from '@/lib/acquisition';
import { demoCourse, demoKey, demos, readDemo } from '@/lib/demos';
import { courseCover } from '@/lib/course-presentation';
import { Brand } from '@/components/brand';
import { api, body, errorText, ClientError } from '@/lib/api';
import { studyReturnPath } from '@/lib/course-paths';

function destination() {
  const query = new URLSearchParams(window.location.search);
  const demo = Language.safeParse(query.get('demo'));
  if (demo.success) return demoCourse(demo.data);
  if (query.get('guest') === 'complete')
    return studyReturnPath(query.get('next')) ?? '/courses/en/a2';
  return (
    studyReturnPath(query.get('next')) ??
    (query.get('lesson') === 'last-row' ? '/play/last-row' : '/dashboard')
  );
}
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'choose' | 'login' | 'register' | 'owner'>('choose');
  const [afterLesson, setAfterLesson] = useState(false);
  const [language, setLanguage] = useState<Language>();
  const [fromDemo, setFromDemo] = useState(false);
  const [invite, setInvite] = useState('');
  const [ready, setReady] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('owner');
    if (token) {
      setInvite(token);
      setMode('owner');
      setReady(true);
      return;
    }
    const query = new URLSearchParams(window.location.search);
    const finished = query.get('guest') === 'complete';
    const demo = Language.safeParse(query.get('demo')).data;
    const target = studyReturnPath(query.get('next'));
    const selected = target?.match(/^\/courses(?:\?language=|\/)(en|es|de)(?:\/|$)/)?.[1];
    setLanguage(demo ?? Language.safeParse(selected ?? query.get('language')).data);
    setFromDemo(Boolean(demo));
    setAfterLesson(finished);
    setMode(
      query.get('mode') === 'login'
        ? 'login'
        : query.get('mode') === 'register' || finished || demo
          ? 'register'
          : 'choose',
    );
    let live = true;
    api('/session', SessionResponse)
      .then((session) => {
        if (!live) return;
        if (session.user) router.replace(destination());
        else setReady(true);
      })
      .catch(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, [router]);
  useEffect(() => {
    if (!ready || mode !== 'register') return;
    const form = () => step({ step: 'form', language });
    form();
    window.addEventListener('langplot:consented', form);
    return () => window.removeEventListener('langplot:consented', form);
  }, [mode, ready, language]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      const demo = fromDemo && language ? readDemo(language) : undefined;
      const credentials = { demo, email: fields.get('email'), password: fields.get('password') };
      const input =
        mode === 'login'
          ? credentials
          : {
              ...credentials,
              termsAccepted: fields.get('termsAccepted') === 'on',
              personalDataConsent: fields.get('personalDataConsent') === 'on',
              legalVersion: LEGAL_VERSION,
              ...(mode === 'owner' ? { token: invite, name: fields.get('name') } : {}),
            };
      if (mode === 'register') step({ step: 'submit', language });
      await visitReady();
      const result = await api('/session/' + mode, LoginResponse, {
        method: 'POST',
        headers: visitHeaders(),
        body: body(input),
      });
      if (mode === 'register') vkGoal('registration');
      if ('passwordChangeRequired' in result) {
        router.replace('/reset-password');
        return;
      }
      if (demo)
        try {
          sessionStorage.removeItem(demoKey(demo.language));
        } catch {}
      const target = destination(),
        course = target.match(/^\/courses\/(en|de|es)\/(a1|a2|b1|b2|c1|c2)$/);
      if (afterLesson && course) {
        const merged = await api('/guest/courses', MyCoursesResponse).catch(() => null);
        const next = merged?.courses.find(
          (c) => c.language === course[1] && c.level.toLowerCase() === course[2],
        )?.continueLesson;
        router.replace(
          next && (merged?.access === 'full' || next.number <= freeLessonCount)
            ? '/play/' + next.slug
            : target,
        );
        return;
      }
      if (!demo && language && !afterLesson)
        await api('/profile/selection', ProfileResponse, {
          method: 'PUT',
          body: body({
            language,
            level: course?.[2]?.toUpperCase() ?? (language === 'en' ? 'A2' : 'A1'),
          }),
        }).catch(() => undefined);
      router.replace(mode === 'owner' ? '/admin' : target);
    } catch (e) {
      if (mode === 'register') {
        const reason =
          e instanceof ClientError
            ? e.code === 'EMAIL_IN_USE'
              ? 'email_used'
              : e.status === 429
                ? 'limit'
                : e.code === 'NETWORK_ERROR'
                  ? 'network'
                  : 'server'
            : 'server';
        step({ step: 'error', language, reason });
      }
      setError(errorText(e));
      setPending(false);
    }
  }
  const register = mode !== 'login';
  const illustration = language ?? 'en';
  const alternative = language ? '/courses?language=' + language : '/courses';
  const alternativeText = 'Выбрать курс без регистрации';
  return (
    <main id="main" className="login-page">
      <div className="login-image">
        <Image src={courseCover(illustration, demoLevels[illustration])} alt="" fill sizes="55vw" />
        <div />
        <span>
          {demos[illustration].title}
          <small>
            {languageNames[illustration]} · {demoLevels[illustration]}
          </small>
        </span>
      </div>
      <div className="login-panel">
        <div className="account-nav">
          <Brand />
          <Link className="back-link" href="/">
            <ArrowLeft size={16} /> На главную
          </Link>
        </div>
        <div className="login-content account-form">
          {!ready ? (
            <p role="status">Открываем LangPlot…</p>
          ) : mode === 'choose' ? (
            <>
              <h1>Как начнём?</h1>
              <p>
                Начните с трёх бесплатных уроков в любом курсе или создайте аккаунт и получите семь
                дней полного доступа без карты.
              </p>
              <div className="entry-actions">
                <button className="button primary full" onClick={() => setMode('register')}>
                  Создать аккаунт <ArrowRight size={18} />
                </button>
                <Link className="button secondary full" href={alternative}>
                  {alternativeText}
                </Link>
              </div>
              <button className="auth-switch" onClick={() => setMode('login')}>
                Уже есть аккаунт? Войти
              </button>
            </>
          ) : (
            <>
              <h1>
                {mode === 'owner'
                  ? 'Главный администратор'
                  : register
                    ? afterLesson
                      ? 'Сохранить прогресс'
                      : fromDemo
                        ? 'Продолжить историю'
                        : 'Создать аккаунт'
                    : 'Вход в LangPlot'}
              </h1>
              <p>
                {mode === 'owner'
                  ? 'Задайте имя, адрес и пароль для управления сервисом.'
                  : afterLesson
                    ? 'Сохраним все начатые истории, ваши решения и ответы на задания. Если вы уже учились, продолжите с самого дальнего места в каждом курсе.'
                    : fromDemo && language
                      ? '«' +
                        demos[language].title +
                        '» · ' +
                        languageNames[language] +
                        ' ' +
                        demoLevels[language] +
                        '. ' +
                        (readDemo(language)
                          ? 'Сохраним ваши ответы и откроем курс.'
                          : 'Откроем выбранный курс.')
                      : register
                        ? 'Сохраняйте прогресс и открывайте новые главы.'
                        : 'Войдите, чтобы продолжить свою историю.'}
              </p>
              {mode === 'register' && (
                <p className="signup-trial">
                  7 дней бесплатно без карты. Дальше по желанию — 499 ₽ за 30 дней.
                </p>
              )}
              <form
                onSubmit={submit}
                onInvalid={(event) => {
                  if (mode === 'register')
                    step({
                      step: 'error',
                      language,
                      reason:
                        (event.target as HTMLInputElement).type === 'checkbox' ? 'terms' : 'field',
                    });
                }}
              >
                {mode === 'login' &&
                  typeof window !== 'undefined' &&
                  new URLSearchParams(window.location.search).get('reset') === 'done' && (
                    <p className="success-box" role="status">
                      Пароль обновлён. Войдите с новым паролем.
                    </p>
                  )}
                {mode === 'owner' && (
                  <label className="field">
                    Имя
                    <input name="name" autoComplete="nickname" maxLength={60} required />
                  </label>
                )}
                <label className="field">
                  Электронная почта
                  <input name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                <label className="field">
                  {register ? 'Пароль · от 6 символов' : 'Пароль'}
                  <input
                    name="password"
                    type="password"
                    autoComplete={register ? 'new-password' : 'current-password'}
                    minLength={register ? 6 : 1}
                    maxLength={128}
                    required
                  />
                </label>
                {mode === 'login' && (
                  <Link className="auth-forgot-link" href="/forgot-password">
                    Забыли пароль?
                  </Link>
                )}
                {register && <AccountConsents />}
                {error && (
                  <p role="alert" className="error-box">
                    {error}
                  </p>
                )}
                <button className="button primary full" disabled={!ready || pending}>
                  {pending ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}{' '}
                  {register ? 'Зарегистрироваться' : 'Войти'}
                </button>
              </form>
              {mode !== 'owner' && (
                <button
                  type="button"
                  className="auth-switch"
                  disabled={pending}
                  onClick={() => {
                    setError('');
                    setMode(register ? 'login' : 'register');
                  }}
                >
                  {register ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'}
                </button>
              )}
              {mode !== 'owner' && !afterLesson && !fromDemo && (
                <Link className="guest-alternative" href={alternative}>
                  {alternativeText}
                </Link>
              )}
            </>
          )}
        </div>
        <div id="consent-slot" />
      </div>
    </main>
  );
}
