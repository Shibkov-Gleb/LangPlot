const apply = process.argv.includes('--apply');
const apiBase = 'https://goapi.unisender.ru/ru/transactional/api/v1/';
const events = ['delivered', 'unsubscribed', 'soft_bounced', 'hard_bounced', 'spam'];

function webhookReady(hooks, url) {
  const current = hooks.objects?.find((item) => item.url === url);
  return (
    current?.status === 'active' &&
    current.event_format === 'json_post' &&
    events.every((event) => current.events?.email_status?.includes(event))
  );
}

async function provider(method, body = {}) {
  const response = await fetch(apiBase + method + '.json', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': process.env.UNISENDER_GO_API_KEY,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || data.status !== 'success')
    throw Error(`Unisender ${method}: HTTP ${response.status}, code ${data.code ?? 'unknown'}`);
  return data;
}

try {
  if (
    !process.env.UNISENDER_GO_API_KEY ||
    /change_me|placeholder/i.test(process.env.UNISENDER_GO_API_KEY)
  )
    throw Error('Укажите рабочий UNISENDER_GO_API_KEY в загружаемом env-файле.');
  const origin = new URL(process.env.MAIL_PUBLIC_ORIGIN ?? 'https://langplot.ru');
  if (
    origin.protocol !== 'https:' ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/'
  )
    throw Error('MAIL_PUBLIC_ORIGIN должен содержать только публичный HTTPS-адрес сайта.');
  const domain = process.env.MAIL_FROM_EMAIL?.split('@')[1]?.toLowerCase();
  if (!domain || domain !== origin.hostname)
    throw Error('Для LangPlot домен MAIL_FROM_EMAIL должен совпадать с MAIL_PUBLIC_ORIGIN.');
  const url = origin.origin + '/api/marketing/provider-webhook';
  if (apply) {
    await provider('domain/validate-verification-record', { domain });
    await provider('domain/validate-dkim', { domain });
  }
  const [domains, hooks, probe] = await Promise.all([
    provider('domain/list'),
    provider('webhook/list'),
    fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) }),
  ]);
  const sendingDomain = domains.domains?.find((item) => item.domain === domain);
  const verified = sendingDomain?.['verification-record']?.status === 'confirmed';
  const dkim = sendingDomain?.dkim?.status === 'active';
  let callback = false;
  if (probe.status === 200) {
    const body = await probe.json().catch(() => null);
    callback = body?.ok === true;
  }
  let hookReady = webhookReady(hooks, url);
  if (apply && verified && dkim && callback && !hookReady) {
    await provider('webhook/set', {
      url,
      status: 'active',
      event_format: 'json_post',
      delivery_info: 0,
      single_event: 0,
      // Unisender Go accepts 5–100 simultaneous requests (API error 2707).
      max_parallel: 5,
      events: { email_status: events },
    });
    hookReady = webhookReady(await provider('webhook/list'), url);
  }
  console.log(
    JSON.stringify(
      {
        domain,
        verified,
        dkim,
        callbackHttp: probe.status,
        callbackReady: callback,
        webhookReady: hookReady,
      },
      null,
      2,
    ),
  );
  if (!verified || !dkim || !callback)
    throw Error(
      'Сначала подтвердите DNS и опубликуйте новую версию API. Изменения настроек и отправка писем не выполнены.',
    );
  if (apply && !hookReady)
    throw Error('Провайдер не подтвердил активацию всех событий для обработчика.');
  console.log(
    hookReady
      ? 'Подключение проверено.'
      : 'Проверки пройдены. Для подключения обработчика добавьте --apply.',
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
