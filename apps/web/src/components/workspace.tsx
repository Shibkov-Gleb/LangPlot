'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BookOpen,
  Compass,
  ChartNoAxesCombined,
  Settings2,
  Mail,
  UsersRound,
  LogOut,
  LoaderCircle,
  ArrowUpRight,
  ChevronRight,
  CreditCard,
} from 'lucide-react';
import { OkResponse, Profile, SessionResponse, isStaff, roleNames } from '@langplot/shared';
import { api, errorText } from '@/lib/api';
import { studyReturnPath } from '@/lib/course-paths';
import { Brand } from './brand';
import { BillingShell, BillingGate, BillingBadge } from './billing-shell';
import { applyMotionPreference } from '@/lib/preferences';
import { WorkspaceAccessReminder } from './access-reminder';
const Context = createContext<{
  user: Profile;
  setUser: (user: Profile) => void;
} | null>(null);
export function useProfile() {
  const value = useContext(Context);
  if (!value) throw new Error('Profile provider required');
  return value;
}
const nav = [
  { href: '/dashboard', text: 'Мои курсы', icon: Compass },
  { href: '/dashboard/progress', text: 'Прогресс', icon: ChartNoAxesCombined },
  { href: '/dashboard/materials', text: 'Материалы', icon: BookOpen },
  { href: '/dashboard/settings', text: 'Настройки', icon: Settings2 },
  { href: '/dashboard/subscription', text: 'Подписка', icon: CreditCard },
  { href: '/dashboard/contact', text: 'Связаться с нами', icon: Mail },
];
export function Workspace({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [publicPage, setPublicPage] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const pathname = usePathname();
  const lessonPlayer = /^\/play\/[a-z][a-z0-9-]*$/.test(pathname);
  const gamePlayer = pathname === '/play' || lessonPlayer;
  const activeNav =
    pathname === '/courses' || pathname.startsWith('/courses/')
      ? '/dashboard'
      : pathname.startsWith('/dashboard/materials/')
        ? '/dashboard/materials'
        : pathname.startsWith('/dashboard/contact/')
          ? '/dashboard/contact'
          : pathname;
  const router = useRouter();
  const load = useCallback(async () => {
    setError('');
    try {
      const result = await api('/session', SessionResponse);
      if (!result.user) {
        setUser(null);
        if (/^\/courses(?:\/(?:en|de|es)\/(?:a1|a2|b1))?$/i.test(pathname)) {
          setPublicPage(true);
          return;
        }
        if (/^\/play\/[a-z][a-z0-9-]*$/.test(pathname)) {
          router.replace(pathname.replace('/play/', '/guest/'));
          return;
        }
        const target =
          studyReturnPath(pathname + window.location.search) ?? studyReturnPath(pathname);
        router.replace(
          pathname === '/play/last-row'
            ? '/login?lesson=last-row'
            : target
              ? '/login?next=' + encodeURIComponent(target)
              : '/login',
        );
        return;
      }
      setUser(result.user);
    } catch (e) {
      setError(errorText(e));
    }
  }, [router, pathname]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (user) applyMotionPreference(user.reducedMotion);
  }, [user?.reducedMotion]);
  async function logout() {
    setLogoutPending(true);
    try {
      await api('/session', OkResponse, { method: 'DELETE', body: '{}' });
      router.push('/');
    } catch (e) {
      setError(errorText(e));
      setLogoutPending(false);
    }
  }
  if (!user && publicPage && /^\/courses(?:\/(?:en|de|es)\/(?:a1|a2|b1))?$/i.test(pathname))
    return (
      <div className="public-library">
        <header className="wrap library-head">
          <Brand />
          <Link
            className="nav-login"
            href={'/login?mode=login&next=' + encodeURIComponent(pathname)}
          >
            Войти <ArrowUpRight size={17} />
          </Link>
        </header>
        <main id="main" className="wrap dashboard-content">
          {children}
        </main>
      </div>
    );
  if (!user)
    return (
      <main id="main" className="standalone-state">
        <Brand />
        {error ? (
          <>
            <p className="error-box" role="alert">
              {error}
            </p>
            <button className="button secondary" onClick={load}>
              Повторить
            </button>
            <Link href="/">На главную</Link>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" size={24} />
            <p>Открываем ваши миры…</p>
          </>
        )}
      </main>
    );
  return (
    <Context.Provider value={{ user, setUser }}>
      <BillingShell user={user}>
        <div
          className={`workspace ${gamePlayer ? 'workspace-game' : ''} ${lessonPlayer ? 'workspace-lesson' : ''}`}
        >
          <aside className="sidebar">
            <Brand />
            <div className="sidebar-caption">ВАШЕ ПРОСТРАНСТВО</div>
            <nav aria-label="Личный кабинет">
              {nav.map(({ href, text, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-label={text}
                  title={text}
                  className={activeNav === href ? 'active' : ''}
                  aria-current={
                    activeNav === href ? (pathname === href ? 'page' : 'location') : undefined
                  }
                >
                  <Icon size={19} />
                  <span>{text}</span>
                  {activeNav === href && <i />}
                </Link>
              ))}
            </nav>
            <div className="sidebar-bottom">
              {isStaff(user.role) && (
                <Link href="/admin/billing" className="studio-link">
                  <CreditCard size={18} /> Подписки и операции
                </Link>
              )}
              {isStaff(user.role) && (
                <Link href="/admin" className="studio-link" title="Администрирование">
                  <UsersRound size={18} /> Администрирование <ArrowUpRight size={14} />
                </Link>
              )}
            </div>
          </aside>
          <div className="workspace-main">
            <header className="workspace-header">
              <div className="workspace-mobile-brand">
                <Brand />
              </div>
              <span className="breadcrumb">
                {pathname.startsWith('/admin')
                  ? 'Администрирование'
                  : pathname === '/studio'
                    ? 'Студия контента'
                    : gamePlayer
                      ? 'Игровое пространство'
                      : 'Личный кабинет'}{' '}
                <span>
                  /{' '}
                  {pathname === '/courses'
                    ? 'Все курсы'
                    : pathname.startsWith('/admin/support')
                      ? 'Обращения'
                      : (nav.find((x) => x.href === activeNav)?.text ?? 'LangPlot')}
                </span>
              </span>
              <div className="workspace-account">
                {isStaff(user.role) && (
                  <Link className="mobile-studio-link" href="/admin" aria-label="Администрирование">
                    <UsersRound size={17} />
                  </Link>
                )}
                <Link
                  href="/dashboard/settings"
                  className="workspace-profile-link"
                  aria-label="Открыть профиль"
                  title="Профиль и настройки"
                >
                  <span className="avatar">{user.name[0]?.toUpperCase()}</span>
                  <span className="account-copy">
                    <span className="account-name">{user.name}</span>
                    <span className="account-role">
                      {isStaff(user.role) ? roleNames[user.role] : <BillingBadge />}
                    </span>
                  </span>
                  <ChevronRight size={16} />
                </Link>
                <button aria-label="Выйти" title="Выйти" onClick={logout} disabled={logoutPending}>
                  <LogOut size={17} />
                </button>
              </div>
            </header>
            {error && (
              <p className="error-box workspace-error" role="alert">
                {error}
              </p>
            )}
            <main id="main" className={gamePlayer ? 'player-main' : 'dashboard-content'}>
              {(pathname.startsWith('/admin') || pathname.startsWith('/studio')) &&
              !isStaff(user.role) ? (
                <section className="study-state">
                  <h1>Доступ ограничен</h1>
                  <p>Раздел доступен администраторам.</p>
                  <Link className="button secondary" href="/dashboard">
                    Мои курсы
                  </Link>
                </section>
              ) : (
                <BillingGate>
                  {(pathname === '/dashboard' || pathname === '/courses') && (
                    <WorkspaceAccessReminder />
                  )}
                  {children}
                </BillingGate>
              )}
            </main>
          </div>
        </div>
      </BillingShell>
    </Context.Provider>
  );
}
