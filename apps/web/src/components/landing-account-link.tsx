'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, UserRound } from 'lucide-react';
import { SessionResponse } from '@langplot/shared';
import { api } from '@/lib/api';

export function LandingAccountLink() {
  const [status, setStatus] = useState<'loading' | 'member' | 'visitor'>('loading');
  useEffect(() => {
    let current = true;
    const check = () => {
      void api('/session', SessionResponse)
        .then(({ user }) => {
          if (current) setStatus(user ? 'member' : 'visitor');
        })
        .catch(() => {
          if (current) setStatus('visitor');
        });
    };
    check();
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    return () => {
      current = false;
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  if (status === 'loading') {
    return (
      <span className="nav-login nav-account-loading" aria-label="Проверяем вход" aria-busy="true">
        <UserRound size={17} />
      </span>
    );
  }
  return status === 'member' ? (
    <Link href="/dashboard" className="nav-login">
      <UserRound size={17} /> К занятиям
    </Link>
  ) : (
    <Link href="/login?mode=login" className="nav-login">
      Войти <ArrowUpRight size={17} />
    </Link>
  );
}
