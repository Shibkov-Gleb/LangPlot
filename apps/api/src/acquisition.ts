import { AcquisitionReport, type AcquisitionFilter } from '@langplot/shared';
import { allLessons } from './course-catalog.js';
import { eligible, learningActor, period, type Tx } from './report-service.js';

const steps = {
  visits: 'Первое посещение',
  choices: 'Выбрали язык',
  opens: 'Открыли демосцену',
  answers: 'Дали первый ответ',
  finishes: 'Завершили демосцену',
  forms: 'Открыли регистрацию',
  attempts: 'Отправили форму',
  errors: 'Столкнулись с ошибкой',
  accounts: 'Создали аккаунт',
  starts: 'Начали первый урок',
  lessons: 'Завершили первый урок',
  paid: 'Впервые оплатили',
};
const reasons = {
  field: 'Поля формы',
  terms: 'Обязательные согласия',
  email_used: 'Почта уже занята',
  network: 'Нет связи',
  limit: 'Лимит запросов',
  server: 'Ошибка сервера',
};
type Group = AcquisitionReport['groups'][number];
export async function acquisition(tx: Tx, q: AcquisitionFilter, now: Date) {
  const { start, end, from, to } = period(q, now);
  const scope = {
    excluded: false,
    entry: { not: null },
    OR: [{ userId: null }, { user: learningActor }],
  };
  const first = await tx.productVisit.findFirst({
    where: scope,
    orderBy: { firstAt: 'asc' },
    select: { firstAt: true },
  });
  // Account totals deliberately do not require attribution or a tracking cookie.
  const accounts = await tx.user.count({
    where: { ...eligible, createdAt: { gte: start, lt: end } },
  });
  const visits = await tx.productVisit.findMany({
    where: {
      ...scope,
      firstAt: { gte: start, lt: end },
      variant: q.variant,
      source: q.source,
      device: q.device,
      medium: q.medium,
      campaign: q.campaign,
      creative: q.creative,
      firstLanguage: q.language,
      entry: q.entry ?? scope.entry,
    },
    select: {
      firstAt: true,
      source: true,
      campaign: true,
      medium: true,
      creative: true,
      firstLanguage: true,
      device: true,
      entry: true,
      events: { select: { step: true, reason: true } },
      user: { select: { id: true, termsAcceptedAt: true, payment: { select: { paidAt: true } } } },
    },
  });
  const firstPackages = [...allLessons.values()]
    .filter((l) => l.number === 1)
    .map((l) => l.content.manifest.id);
  const firstVisits = new Map<string, Date>();
  for (const visit of visits) if (visit.user) firstVisits.set(visit.user.id, visit.firstAt);
  const actions = await tx.playEvent.findMany({
    where: {
      fromScene: { not: null },
      createdAt: { gte: start, lte: now },
      playthrough: {
        userId: { in: [...firstVisits.keys()] },
        contentVersion: { packageId: { in: firstPackages } },
      },
    },
    select: { createdAt: true, terminal: true, playthrough: { select: { userId: true } } },
    orderBy: { createdAt: 'desc' },
    distinct: ['playthroughId', 'terminal'],
  });
  const started = new Set<string>();
  const finished = new Set<string>();
  for (const action of actions) {
    const user = action.playthrough.userId;
    if (action.createdAt < firstVisits.get(user)!) continue;
    started.add(user);
    if (action.terminal) finished.add(user);
  }
  const rows = Object.entries(steps).map(([step, label]) => ({
    step: step as keyof typeof steps,
    label,
    count: 0,
  }));
  const errors = Object.entries(reasons).map(([reason, label]) => ({ reason, label, count: 0 }));
  const grouped = new Map<string, Group>();
  for (const v of visits) {
    const attrs = {
      source: v.source,
      medium: v.medium ?? '',
      campaign: v.campaign ?? '',
      creative: v.creative ?? '',
      language: v.firstLanguage ?? '',
      device: v.device ?? '',
      entry: v.entry ?? '',
    };
    const key = JSON.stringify(attrs);
    const group = grouped.get(key) ?? {
      ...attrs,
      visits: 0,
      choices: 0,
      opens: 0,
      answers: 0,
      finishes: 0,
      forms: 0,
      attempts: 0,
      errors: 0,
      accounts: 0,
      starts: 0,
      lessons: 0,
      paid: 0,
    };
    grouped.set(key, group);
    const events = new Set(v.events.map((e) => e.step));
    const seen = {
      visits: true,
      choices: events.has('choose'),
      opens: events.has('open'),
      answers: events.has('answer'),
      finishes: events.has('finish'),
      forms: events.has('form'),
      attempts: events.has('submit'),
      errors: events.has('error'),
      accounts: !!v.user?.termsAcceptedAt,
      starts: !!v.user && started.has(v.user.id),
      lessons: !!v.user && finished.has(v.user.id),
      paid: !!v.user?.payment && v.user.payment.paidAt >= v.firstAt,
    };
    for (const row of rows)
      if (seen[row.step]) {
        row.count++;
        group[row.step]++;
      }
    for (const row of errors) if (v.events.some((e) => e.reason === row.reason)) row.count++;
  }
  const options = await tx.productVisit.findMany({
    where: { ...scope, firstAt: { gte: start, lt: end } },
    select: { source: true, campaign: true, creative: true },
    distinct: ['source', 'campaign', 'creative'],
  });
  const list = (key: keyof (typeof options)[number]) =>
    [...new Set(options.flatMap((v) => (v[key] ? [v[key]] : [])))].sort();
  return AcquisitionReport.parse({
    from,
    to,
    firstTracked: first?.firstAt.toISOString() ?? null,
    accounts,
    sources: list('source'),
    campaigns: list('campaign'),
    creatives: list('creative'),
    rows,
    errors: errors.filter((e) => e.count),
    groups: [...grouped.values()].sort((a, b) => b.visits - a.visits),
  });
}
