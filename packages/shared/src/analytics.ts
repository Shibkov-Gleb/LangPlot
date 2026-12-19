// Separate from the account, payment and email consents. Bump when purposes change.
export const analyticsCookie = 'langplot_analytics_v1';
export const analyticsLifetime = 90 * 86400;
export type AnalyticsChoice = 'none' | 'local' | 'vk' | 'all';

export function analyticsChoice(value: unknown): AnalyticsChoice | undefined {
  if (typeof value !== 'string') return;
  const [choice, time, extra] = value.split('.');
  if (extra !== undefined || !time || !/^\d{13}$/.test(time)) return;
  const age = Date.now() - Number(time);
  if (age < 0 || age >= analyticsLifetime * 1000) return;
  if (choice === 'none' || choice === 'local' || choice === 'vk' || choice === 'all') return choice;
}

export function allowsVisits(choice?: AnalyticsChoice) {
  return choice === 'local' || choice === 'all';
}
