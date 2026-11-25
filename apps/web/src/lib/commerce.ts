import { PERIOD_HOURS, PRICE_KOPEKS, TRIAL_HOURS } from '@langplot/shared';

// Public purchase information uses the same initial tariff as the billing service.
export const commerce = {
  seller: 'Шибков Глеб Андреевич',
  status: 'Самозанятый · налог на профессиональный доход',
  inn: '231519481302',
  address: '129329, г. Москва, ул. Кольская, д. 8, корп. 1, кв. 1166',
  email: 'langplot@mail.ru',
  price: PRICE_KOPEKS / 100,
  periodDays: PERIOD_HOURS / 24,
  periodHours: PERIOD_HOURS,
  trialDays: TRIAL_HOURS / 24,
} as const;
