import { DAY, freeLessonCount, AcquisitionReport, type AcquisitionFilter } from '@langplot/shared';
import { allLessons, readyLessons, courses } from './course-catalog.js';
import { eligible, learningActor, period, type Tx } from './report-service.js';

const steps = {
  visits: 'Первое посещение',
  choices: 'Выбрали язык',
  levels: 'Выбрали уровень',
  lessonOpens: 'Открыли урок',
  starts: 'Начали первый урок',
  responses: 'Ответили на упражнение',
  phones: 'Дошли до переписки',
  lessons: 'Завершили первый урок',
  second: 'Завершили второй урок',
  third: 'Завершили третий урок',
  opens: 'Открыли демосцену',
  answers: 'Ответили в демосцене',
  finishes: 'Завершили демосцену',
  forms: 'Открыли регистрацию',
  attempts: 'Отправили форму',
  errors: 'Столкнулись с ошибкой',
  accounts: 'Создали аккаунт',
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
      entry: q.entry,
      firstLevel: q.level,
    },
    select: {
      id: true,
      firstLevel: true,
      registeredAt: true,
      signedInAt: true,
      journey: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          step: true,
          language: true,
          level: true,
          lesson: true,
          attempt: true,
          reason: true,
          createdAt: true,
        },
      },
      firstAt: true,
      source: true,
      campaign: true,
      medium: true,
      creative: true,
      firstLanguage: true,
      device: true,
      entry: true,
      events: { select: { step: true, reason: true } },
      user: {
        select: { id: true, email: true, createdAt: true, payment: { select: { paidAt: true } } },
      },
    },
  });
  const guestCards: AcquisitionReport['guests'] = [];
  const firstDetail = await tx.guestStep.findFirst({
    where: { visit: scope },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
  });
  const chapters = new Map(
    [...allLessons.values()]
      .filter((l) => l.number <= freeLessonCount)
      .map((l) => [l.content.manifest.id, l.number]),
  );
  const firstVisits = new Map(
    visits.flatMap((v) => (v.user ? [[v.user.id, v.firstAt] as const] : [])),
  );
  const history = await tx.playthrough.findMany({
    where: {
      userId: { in: [...firstVisits.keys()] },
      contentVersion: { packageId: { in: [...chapters.keys()] } },
      OR: [{ createdAt: { gte: start } }, { events: { some: { createdAt: { gte: start } } } }],
    },
    select: {
      userId: true,
      createdAt: true,
      contentVersion: { select: { packageId: true } },
      phones: { select: { updatedAt: true } },
      events: {
        where: { fromScene: { not: null }, createdAt: { gte: start, lte: now } },
        select: { createdAt: true, terminal: true, correct: true, kind: true },
        orderBy: { createdAt: 'desc' },
        distinct: ['terminal', 'correct', 'kind'],
      },
    },
  });
  const progress = new Map<string, Set<string>>();
  for (const p of history) {
    const firstAt = firstVisits.get(p.userId)!;
    const n = chapters.get(p.contentVersion.packageId);
    const markers = progress.get(p.userId) ?? new Set<string>();
    progress.set(p.userId, markers);
    if (p.createdAt >= firstAt) markers.add('lesson');
    if (p.phones.some((f) => f.updatedAt >= firstAt)) markers.add('phone');
    for (const ev of p.events) {
      if (ev.createdAt < firstAt) continue;
      markers.add('action' + n);
      if (ev.terminal) markers.add('complete' + n);
      if (ev.correct !== null || ev.kind === 'guided-practice') markers.add('response');
    }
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
      level: v.firstLevel ?? '',
      device: v.device ?? '',
      entry: v.entry ?? '',
    };
    const key = JSON.stringify(attrs);
    const group = grouped.get(key) ?? {
      ...attrs,
      mature: 0,
      registered7: 0,
      mature30: 0,
      paid30: 0,
      levels: 0,
      lessonOpens: 0,
      responses: 0,
      phones: 0,
      second: 0,
      third: 0,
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
    const registered = v.registeredAt ?? (v.user?.email && !v.signedInAt ? v.user.createdAt : null);
    const within = (d: Date | null | undefined, days: number) =>
      !!d && d >= v.firstAt && d.getTime() - v.firstAt.getTime() <= days * DAY;
    const age = now.getTime() - v.firstAt.getTime();
    if (age >= 7 * DAY) {
      group.mature++;
      if (within(registered, 7)) group.registered7++;
    }
    if (age >= 30 * DAY) {
      group.mature30++;
      if (within(v.user?.payment?.paidAt, 30)) group.paid30++;
    }
    const has = (step: string, n?: number) =>
      !!(v.user && progress.get(v.user.id)?.has(step + (n ?? ''))) ||
      v.journey.some((j) => j.step === step && (!n || j.lesson === n));
    if (v.journey.some((j) => j.lesson || j.step === 'level' || j.step === 'choose')) {
      guestCards.push({
        code: v.id.slice(0, 10).toUpperCase(),
        firstAt: v.firstAt.toISOString(),
        source: v.source,
        registeredAt: registered?.toISOString() ?? null,
        signedInAt: v.signedInAt?.toISOString() ?? null,
        steps: v.journey.map(({ createdAt, ...step }) => ({
          ...step,
          at: createdAt.toISOString(),
        })),
      });
    }
    const seen = {
      visits: true,
      choices: events.has('choose'),
      opens: events.has('open'),
      answers: events.has('answer'),
      finishes: events.has('finish'),
      forms: events.has('form'),
      attempts: events.has('submit'),
      errors: events.has('error'),
      accounts: !!registered && registered >= v.firstAt,
      levels: events.has('level'),
      lessonOpens: has('lesson'),
      responses: has('response'),
      phones: has('phone'),
      second: has('complete', 2),
      third: has('complete', 3),
      starts: has('action', 1),
      lessons: has('complete', 1),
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
  guestCards.sort((a, b) =>
    (b.steps.at(-1)?.at ?? b.firstAt).localeCompare(a.steps.at(-1)?.at ?? a.firstAt),
  );
  const offset = ((q.page ?? 1) - 1) * 20;
  return AcquisitionReport.parse({
    totalGuests: guestCards.length,
    guests: guestCards.slice(offset, offset + 20),
    detailSince: firstDetail?.createdAt.toISOString() ?? null,
    study: await studyTotals(tx, q, start, end),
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

// Operational learning totals use lesson records, never advertising consent or a visit cookie.
async function studyTotals(tx: Tx, q: AcquisitionFilter, start: Date, end: Date) {
  const result = courses
    .filter((c) => (!q.language || c.language === q.language) && (!q.level || c.level === q.level))
    .map((course) => ({
      course,
      opened: new Set<string>(),
      started: new Set<string>(),
      answered: new Set<string>(),
      completed: Array.from({ length: freeLessonCount }, () => new Set<string>()),
    }));
  const byPackage = new Map(
    [...readyLessons.values()]
      .filter((l) => l.number <= freeLessonCount)
      .map((lesson) => [
        lesson.content.manifest.id,
        { row: result.find((r) => r.course === lesson.course), n: lesson.number },
      ]),
  );
  const scope = {
    user: learningActor,
    contentVersion: { packageId: { in: [...byPackage.keys()] } },
  };
  const createdAt = { gte: start, lt: end };
  const select = { userId: true, contentVersion: { select: { packageId: true } } };
  const opens = await tx.playthrough.findMany({ where: { ...scope, createdAt }, select });
  for (const p of opens) byPackage.get(p.contentVersion.packageId)?.row?.opened.add(p.userId);
  const events = await tx.playEvent.findMany({
    where: { createdAt, fromScene: { not: null }, playthrough: scope },
    select: { terminal: true, correct: true, kind: true, playthrough: { select } },
    distinct: ['playthroughId', 'terminal', 'correct', 'kind'],
  });
  for (const { playthrough: p, terminal, correct, kind } of events) {
    const info = byPackage.get(p.contentVersion.packageId);
    if (!info?.row) continue;
    const { row, n } = info;
    row.started.add(p.userId);
    if (correct !== null || kind === 'guided-practice') row.answered.add(p.userId);
    if (terminal) row.completed[n - 1]!.add(p.userId);
  }
  return result.map(({ course, opened, started, answered, completed }) => ({
    language: course.language,
    level: course.level,
    title: course.title,
    opened: opened.size,
    started: started.size,
    answered: answered.size,
    completed: completed.map((s) => s.size),
  }));
}
