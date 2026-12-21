// Shared by Next.js and the standalone legal documents. Never count previews or local tests.
(() => {
  if (!['https://langplot.ru', 'https://www.langplot.ru'].includes(location.origin)) return;

  function consented() {
    // Same version and 90-day lifetime as packages/shared/src/analytics.ts.
    const granted = document.cookie.match(
      /(?:^|;\s*)langplot_analytics_v2=(?:all|vk)\.(\d{13})(?:;|$)/,
    );
    if (!granted) return false;
    const age = Date.now() - Number(granted[1]);
    return age >= 0 && age < 90 * 86400000;
  }

  function pageUrl() {
    const { pathname, search, hash } = location;
    if (/^\/(admin|studio|forgot-password|reset-password|api)(\/|$)/.test(pathname)) return;
    if (new URLSearchParams(hash.slice(1)).has('owner')) return;
    // Keep campaign attribution, never forward raw query strings, hashes or per-user IDs.
    const route = pathname.replace(/^\/(dashboard\/contact|archive\/plays)\/.+$/, '/$1');
    const url = new URL(location.origin);
    url.pathname = route;
    const params = new URLSearchParams(search);
    for (const name of [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'mt_click_id',
    ]) {
      const value = params.get(name);
      if (value && /^[\p{L}\p{N}_.~-]{1,150}$/u.test(value)) url.searchParams.set(name, value);
    }
    return url.href;
  }

  let previous;
  function view() {
    const url = consented() && pageUrl();
    if (!url) {
      previous = undefined;
      return;
    }
    if (previous === url) return;
    let referrer = previous;
    if (!referrer && document.referrer) {
      try {
        referrer = new URL(document.referrer).origin + '/';
      } catch {
        // A missing referrer is a direct visit.
      }
    }
    const queue = window._tmr || (window._tmr = []);
    queue.push({
      id: '3830229',
      type: 'pageView',
      start: Date.now(),
      url,
      referrer: referrer || '',
    });
    previous = url;
    if (document.getElementById('tmr-code')) return;
    const script = document.createElement('script');
    script.id = 'tmr-code';
    script.async = true;
    script.src = 'https://top-fwz1.mail.ru/js/code.js';
    document.head.appendChild(script);
  }

  window.addEventListener('langplot:pageview', view);
  window.addEventListener('langplot:goal', ({ detail }) => {
    if (
      !consented() ||
      !pageUrl() ||
      !['demo_answer', 'demo_complete', 'registration'].includes(detail)
    )
      return;
    view();
    window._tmr.push({ id: '3830229', type: 'reachGoal', goal: detail });
  });
  view();
})();
