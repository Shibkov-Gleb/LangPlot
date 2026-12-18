'use client';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { api } from '@/lib/api';
const Availability = z.object({
  mode: z.enum(['disabled', 'stub', 'robokassa']),
  testMode: z.boolean(),
  configured: z.boolean(),
  recurringAvailable: z.boolean(),
  hostedCheckoutAvailable: z.boolean().default(false),
});
export function PaymentAvailability() {
  const [value, setValue] = useState<z.infer<typeof Availability> | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    void api('/billing/availability', Availability)
      .then((v) => {
        if (active) setValue(v);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="billing-mode" role="status">
      {!value
        ? unavailable
          ? 'Проверьте доступность оплаты в личном кабинете.'
          : 'Проверяем доступность оплаты…'
        : value.mode === 'robokassa' && value.configured && !value.testMode
          ? value.hostedCheckoutAvailable || value.recurringAvailable
            ? 'Оплата через Robokassa. Выберите один период или подписку с автопродлением в личном кабинете.'
            : 'Через Robokassa можно оплатить один период без автопродления.'
          : value.configured && value.testMode
            ? 'Сейчас включена тестовая форма. Реальные деньги не списываются, настоящий чек не формируется.'
            : 'Приём новых платежей временно недоступен. Регистрация и бесплатный период доступны.'}
    </div>
  );
}
