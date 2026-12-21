'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock3, ArrowRight } from 'lucide-react';
import { BillingResponse, billingDate, type Billing } from '@langplot/shared';
import { useLandingStatus } from './landing-account-link';
import { api } from '@/lib/api';
import { useBilling } from './billing-shell';

export function AccessReminder({ billing }: { billing: Billing | null }) {
  const reminder = billing?.reminder;
  if (!reminder) return null;
  return (
    <aside className="access-reminder" aria-label="Срок доступа" role="status">
      <Clock3 size={22} aria-hidden="true" />
      <div>
        <strong>
          {reminder.kind === 'trial'
            ? 'Бесплатный период скоро закончится'
            : 'Доступ скоро закончится'}
        </strong>
        <p>
          До {billingDate(reminder.endsAt)}. Ваш прогресс останется в аккаунте. Условия продолжения
          доступны в разделе «Подписка».
        </p>
      </div>
      <Link className="button secondary" href="/dashboard/subscription">
        Моя подписка <ArrowRight size={16} />
      </Link>
    </aside>
  );
}
export function WorkspaceAccessReminder() {
  const { billing } = useBilling();
  return <AccessReminder billing={billing} />;
}
export function LandingAccessReminder() {
  const [billing, setBilling] = useState<Billing | null>(null);
  const status = useLandingStatus();
  useEffect(() => {
    if (status !== 'member') return;
    const c = new AbortController();
    let busy = false;
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        setBilling(await api('/billing', BillingResponse, { signal: c.signal }));
      } catch {
      } finally {
        busy = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 30000);
    window.addEventListener('focus', check);
    return () => {
      c.abort();
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [status]);
  return <AccessReminder billing={status === 'member' ? billing : null} />;
}
