'use client';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { api } from '@/lib/api';
const Availability = z.object({
  mode: z.enum(['disabled', 'stub', 'robokassa']),
  testMode: z.boolean(),
  configured: z.boolean(),
  recurringAvailable: z.boolean(),
});
export function PaymentAvailability() {
  const [value, setValue] = useState<z.infer<typeof Availability> | null>(null);
  useEffect(() => {
    let active = true;
    void api('/billing/availability', Availability)
      .then((v) => {
        if (active) setValue(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="billing-mode" role="status">
      {!value
        ? 'Статус оплаты уточняется. Актуальная доступность показана в кабинете перед заказом.'
        : value.mode === 'robokassa' && value.configured && !value.testMode
          ? 'Оплата через защищённую страницу Robokassa. Один период без автопродления; регулярные списания — только при доступности и отдельном разрешении.'
          : value.configured && value.testMode
            ? 'Сейчас включена тестовая форма. Реальные деньги не списываются, настоящий чек не формируется.'
            : 'Приём новых платежей временно недоступен. Регистрация и бесплатный период доступны.'}
    </div>
  );
}
