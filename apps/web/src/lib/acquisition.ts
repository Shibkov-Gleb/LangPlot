import {
  analyticsChoice,
  analyticsCookie,
  allowsVisits,
  CampaignTag,
  type AcquisitionInput,
} from '@langplot/shared';
export function readChoice() {
  try {
    const cookies = document.cookie.split(/;\s*/);
    const choice = (key: string) =>
      analyticsChoice(cookies.find((part) => part.startsWith(key + '='))?.slice(key.length + 1));
    // Keep an explicit refusal. Older grants did not cover demo or registration events.
    return (
      choice(analyticsCookie) ?? (choice('langplot_analytics_v1') === 'none' ? 'none' : undefined)
    );
  } catch {
    return undefined;
  }
}
let pending: Promise<boolean> | undefined;
let arrival: Record<string, string> = {};
export function visitHeaders() {
  return allowsVisits(readChoice()) ? arrival : {};
}
function attribution() {
  // A visitor can choose analytics on the second Next.js route. Read only the
  // campaign tags of this document, and only after consent, without storing the URL.
  const first = performance.getEntriesByType?.('navigation')[0]?.name;
  const start = first ? new URL(first, location.href) : null;
  const params =
    start?.origin === location.origin && start.searchParams.has('utm_source')
      ? start.searchParams
      : new URLSearchParams(location.search);
  const tag = (key: string) => CampaignTag.safeParse(params.get('utm_' + key)).data;
  const campaign = params.get('utm_source');
  let source = campaign && /^[a-z0-9._-]{1,64}$/i.test(campaign) ? campaign : 'direct';
  if (source === 'direct' && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.host !== location.host && /^[a-z0-9.-]{1,64}$/i.test(ref.hostname))
        source = ref.hostname;
    } catch {}
  }
  const path = start?.origin === location.origin ? start.pathname : location.pathname;
  const entry =
    path === '/'
      ? 'home'
      : path.startsWith('/demo/')
        ? 'demo'
        : path.startsWith('/guest/')
          ? 'guest'
          : path === '/login'
            ? 'auth'
            : 'other';
  const device = innerWidth < 680 ? 'phone' : innerWidth < 1024 ? 'tablet' : 'desktop';
  return {
    source,
    entry,
    device,
    medium: tag('medium'),
    campaign: tag('campaign'),
    creative: tag('content'),
  };
}
async function post(path: string, data: unknown) {
  try {
    const response = await fetch('/api/visit' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...visitHeaders() },
      credentials: 'same-origin',
      body: JSON.stringify(data),
      keepalive: true,
      signal: AbortSignal.timeout(3500),
    });
    return response.ok;
  } catch {
    return false;
  }
}
export function trackVisit() {
  if (!allowsVisits(readChoice())) return;
  if (!pending) {
    const data = attribution();
    if (!arrival['X-LangPlot-Nonce'])
      arrival = {
        'X-LangPlot-Nonce': Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
          n.toString(16).padStart(2, '0'),
        ).join(''),
        'X-LangPlot-Arrival': encodeURIComponent(JSON.stringify(data)),
      };
    const send = () => (allowsVisits(readChoice()) ? post('', data) : Promise.resolve(false));
    const initialize = async () =>
      navigator.locks ? await navigator.locks.request('langplot-first-visit', send) : await send();
    const task = initialize().catch(() => false);
    pending = task;
    void task.then((ok) => {
      if (pending === task) {
        if (ok) arrival = {};
        else pending = undefined;
      }
    });
  }
  return pending;
}
const withdrawal = 'langplot-forget-visit';
export function retryWithdrawal() {
  try {
    if (localStorage.getItem(withdrawal) && !allowsVisits(readChoice())) void revokeVisit();
  } catch {}
}
export async function revokeVisit() {
  // Retry a failed withdrawal after reconnect or reload. Never send tracking requests
  // on a first refusal, and keep only a boolean flag while the deletion is pending.
  try {
    localStorage.setItem(withdrawal, '1');
  } catch {}
  const previous = pending;
  arrival = {};
  pending = undefined;
  if (previous) await previous;
  if (!allowsVisits(readChoice())) {
    const deleted = await fetch('/api/visit', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      keepalive: true,
      signal: AbortSignal.timeout(3500),
    }).catch(() => null);
    if (deleted?.ok) {
      try {
        localStorage.removeItem(withdrawal);
      } catch {}
    }
  }
}
// No analytics dependency should be able to hold up entry or authentication.
export function visitReady() {
  void trackVisit();
}
export function step(event: AcquisitionInput) {
  const task = trackVisit();
  if (task)
    void post('/step', event).then(async (ok) => {
      if (!ok && allowsVisits(readChoice()) && (await trackVisit()) && allowsVisits(readChoice()))
        await post('/step', event);
    });
  if (event.step === 'answer' || event.step === 'finish')
    vkGoal(event.step === 'answer' ? 'demo_answer' : 'demo_complete');
}
export function vkGoal(goal: 'registration' | 'demo_answer' | 'demo_complete') {
  if (['all', 'vk'].includes(readChoice() ?? ''))
    window.dispatchEvent(new CustomEvent('langplot:goal', { detail: goal }));
}
