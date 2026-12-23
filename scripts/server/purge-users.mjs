import path from 'node:path';
import { readFile } from 'node:fs/promises';
import {
  compose,
  container,
  volume,
  databaseInfo,
  localMigrations,
  sql,
  docker,
} from './runtime.mjs';
import { backup, nodeImage } from './archive.mjs';
import { compatibleMigrations } from './config.mjs';

export const preservedTables = ['_prisma_migrations', 'ContentVersion', 'BillingPlan'];
export const userTables = [
  'User',
  'Session',
  'OwnerInvite',
  'CrmEvent',
  'ContactExport',
  'SupportTicket',
  'SupportMessage',
  'SupportNotification',
  'ConsentRecord',
  'MarketingCampaign',
  'MarketingDelivery',
  'CourseEnrollment',
  'CourseOnboarding',
  'Playthrough',
  'PlayEvent',
  'ChatExchange',
  'PhoneProgress',
  'ConversationMemory',
  'LearningAttempt',
  'SkillState',
  'StudioJob',
  'ProductVisit',
  'AcquisitionEvent',
  'GuestStep',
  'DemoResult',
  'GuestActivity',
  'FirstPayment',
  'ReportSetup',
  'BillingAccount',
  'BillingCard',
  'BillingOrder',
  'BillingConsent',
  'BillingRefund',
  'BillingNotice',
  'BillingGrant',
  'RobokassaNotification',
  'HostedSubscription',
  'PasswordRecovery',
];

export function purgeOptions(args) {
  const options = { confirm: null, noBackup: false, dryRun: false };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (seen.has(arg)) throw Error('Повторён параметр: ' + arg);
    seen.add(arg);
    if (arg === '--confirm') {
      const value = args[++i];
      if (!value || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(value))
        throw Error('После --confirm укажите точное имя LANGPLOT_PROJECT_NAME.');
      options.confirm = value;
    } else if (arg === '--no-backup') options.noBackup = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else throw Error('Неизвестный параметр purge-users: ' + arg);
  }
  if (options.confirm && options.dryRun)
    throw Error('--dry-run нельзя совмещать с подтверждением удаления.');
  return options;
}

export function assertPurgeFinished(state, command) {
  if (
    state.userPurge?.pending &&
    !['purge-users', 'status', 'logs', 'backup', 'stop'].includes(command)
  )
    throw Error(
      'Очистка пользователей не завершена. Повторите ./langplot purge-users --confirm ИМЯ_ПРОЕКТА. До завершения сайт не открывается.',
    );
}

export function purgePlan(info) {
  if (!info?.counts || !Object.hasOwn(info.counts, 'User'))
    throw Error('Таблица User не найдена. Нужна существующая база LangPlot.');
  const known = new Set([...userTables, ...preservedTables]);
  const unknown = Object.keys(info.counts).filter((table) => !known.has(table));
  if (unknown.length) throw Error('Неизвестные таблицы; очистка отменена: ' + unknown.join(', '));
  if (Object.values(info.counts).some((n) => !Number.isSafeInteger(n) || n < 0))
    throw Error('Некорректные счётчики записей.');
  return {
    tables: userTables.filter((table) => Object.hasOwn(info.counts, table)).sort(),
    counts: Object.fromEntries(
      userTables
        .filter((table) => Object.hasOwn(info.counts, table))
        .sort()
        .map((table) => [table, info.counts[table]]),
    ),
  };
}

const identifier = (value) => {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value)) throw Error('Некорректный SQL-идентификатор.');
  return '"' + value + '"';
};
export function purgeStatements(plan, schema = 'public') {
  // Never use CASCADE: an unexpected dependency must abort, not delete course data.
  const verified = purgePlan({ counts: plan.counts });
  if (JSON.stringify(verified.tables) !== JSON.stringify(plan.tables))
    throw Error('План очистки изменён.');
  const namespace = identifier(schema),
    targets = plan.tables.map((table) => namespace + '.' + identifier(table)).join(', '),
    known = [...userTables, ...preservedTables].map((table) => "'" + table + "'").join(', ');
  return [
    "SET LOCAL lock_timeout = '10s'",
    "SET LOCAL statement_timeout = '120s'",
    `LOCK TABLE ${targets} IN ACCESS EXCLUSIVE MODE`,
    `DO $purge_guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = '${schema}' AND tablename NOT IN (${known})) THEN
    RAISE EXCEPTION 'Unknown table; purge cancelled';
  END IF;
END $purge_guard$`,
    `TRUNCATE TABLE ${targets} CONTINUE IDENTITY RESTRICT`,
  ];
}
export function purgeSql(plan, schema = 'public') {
  return ['BEGIN', ...purgeStatements(plan, schema), 'COMMIT'].join(';\n') + ';';
}

async function persistentFiles(config, action) {
  return JSON.parse(
    (
      await docker(
        config,
        [
          'run',
          '--rm',
          '--network',
          'none',
          '--read-only',
          '--mount',
          `type=volume,source=${config.project}_api-data,target=/data${action === 'scan' ? ',readonly' : ''}`,
          nodeImage,
          'node',
          '--input-type=module',
          '-e',
          await readFile(path.join(config.root, 'deploy/purge-user-files.mjs'), 'utf8'),
          '--',
          action,
        ],
        { capture: true, quiet: true },
      )
    ).stdout,
  );
}

const runtime = {
  compose,
  container,
  volume,
  databaseInfo,
  localMigrations,
  sql,
  backup,
  persistentFiles,
};

export async function purgeUsers(context, overrides = {}) {
  const io = { ...runtime, ...overrides };
  const {
    config,
    state,
    options,
    identity,
    currentTag,
    stopWriters,
    start,
    stage,
    save,
    onBegin,
    log = console.log,
  } = context;
  if (options.confirm && options.confirm !== config.project)
    throw Error('Подтверждение не совпало с проектом ' + config.project + '. Данные не удалены.');
  if (state.mode === 'transfer')
    throw Error(
      'Сервер остановлен для переноса. Сначала отмените перенос через ./langplot resume.',
    );
  await identity();
  const databaseVolume = await io.volume(config, 'postgres-data');
  if (!databaseVolume) throw Error('Существующий том базы не найден. Очистка отменена.');
  await io.compose(config, ['up', '-d', '--no-deps', '--wait', 'postgres']);
  const postgres = await io.container(config, 'postgres');
  if (
    !postgres?.Mounts?.some(
      (mount) =>
        mount.Type === 'volume' &&
        mount.Name === `${config.project}_postgres-data` &&
        mount.Destination === '/var/lib/postgresql/data',
    )
  )
    throw Error('Том запущенной базы не соответствует выбранному проекту. Очистка отменена.');
  const info = await io.databaseInfo(config);
  compatibleMigrations(info.migrations, await io.localMigrations(config));
  const plan = purgePlan(info);
  const hasFiles = !!(await io.volume(config, 'api-data'));
  if (hasFiles) {
    const api = await io.container(config, 'api');
    if (
      api &&
      !api.Mounts?.some(
        (mount) =>
          mount.Type === 'volume' &&
          mount.Name === `${config.project}_api-data` &&
          mount.Destination === '/app/var',
      )
    )
      throw Error('Постоянные файлы API подключены из другого места. Очистка отменена.');
  }
  const files = hasFiles
    ? await io.persistentFiles(config, 'scan')
    : { files: 0, directories: 0, bytes: 0 };
  log(`Проект: ${config.project}\nСайт: ${config.origin}\nБаза: ${config.database}`);
  log(
    'Будут удалены ВСЕ аккаунты, включая ADMIN и SUPERADMIN, гости, сохранения, чаты, CRM, подписки, аналитика и задания студии.',
  );
  for (const [table, count] of Object.entries(plan.counts)) log(`  ${table}: ${count}`);
  log(
    `Постоянные файлы API: ${files.files}, папки: ${files.directories}, байты: ${files.bytes}. Старые приглашения владельца также удаляются.`,
  );
  log(
    'Сохраняются курсы и версии контента, тарифы, схема базы, .env, сертификаты и уже существующие резервные копии.',
  );
  log(
    options.noBackup
      ? 'Новая резервная копия НЕ будет создана (--no-backup).'
      : 'Перед удалением будет создана резервная копия. Если она не удастся, удаление не начнётся.',
  );
  log(
    'Старые архивы, внешние почтовые/платёжные сервисы и журналы PostgreSQL/Caddy этой командой не очищаются.',
  );
  if (!options.confirm) {
    log(
      `Только просмотр: ничего не удалено. Для очистки: ./langplot purge-users --confirm ${config.project}${options.noBackup ? ' --no-backup' : ''}`,
    );
    return;
  }

  const retry = !!state.userPurge?.pending;
  const tag = await currentTag();
  onBegin();
  state.operation = {
    command: 'purge-users',
    stage: 'Остановка записи',
    startedAt: new Date().toISOString(),
  };
  state.userPurge = retry
    ? state.userPurge
    : { pending: true, startedAt: new Date().toISOString(), noBackup: options.noBackup };
  if (state.userPurge.noBackup !== options.noBackup)
    throw Error('Повторите незавершённую очистку с прежним режимом --no-backup.');
  state.mode = 'maintenance';
  await save();
  await stopWriters();
  if (!state.userPurge.noBackup && !state.userPurge.backup) {
    await stage('Резервная копия перед удалением пользователей');
    state.userPurge.backup = await io.backup(config, { tag, quiesced: true });
    state.operation.backup = state.userPurge.backup;
    await save();
  }
  state.operation.backup = state.userPurge.backup;
  await stage('Удаление пользовательских записей одной транзакцией');
  const lockedInfo = await io.databaseInfo(config),
    lockedPlan = purgePlan(lockedInfo);
  compatibleMigrations(lockedInfo.migrations, await io.localMigrations(config));
  state.userPurge.counts = lockedPlan.counts;
  await save();
  await io.sql(config, purgeSql(lockedPlan));
  state.userPurge.databaseClearedAt = new Date().toISOString();
  await stage('Очистка постоянных файлов API и старых контейнеров приложения');
  if (hasFiles) {
    await io.persistentFiles(config, 'clear');
    const remaining = await io.persistentFiles(config, 'scan');
    if (remaining.files || remaining.directories)
      throw Error('В томе API остались файлы. Сайт не открыт.');
  }
  const after = purgePlan(await io.databaseInfo(config));
  if (Object.values(after.counts).some((count) => count !== 0))
    throw Error('После очистки остались пользовательские записи. Сайт не открыт.');
  // Discard old API/web logs and in-memory sessions; image and named volumes remain.
  await io.compose(config, ['rm', '-f', 'api', 'web']);
  state.userPurge.verifiedAt = new Date().toISOString();
  await stage('Запуск существующего выпуска после очистки');
  await start(tag);
  // start() keeps the maintenance page on until the journal has been saved.
  state.userPurge.pending = false;
  state.userPurge.completedAt = new Date().toISOString();
  await save();
  if (!(await context.openSite())) throw Error('Не удалось открыть сайт после очистки.');
  state.mode = 'running';
  await stage('Пользовательские данные очищены');
  log('Готово. Для нового главного администратора выполните ./langplot owner.');
  if (state.userPurge.backup) log('Копия с прежними данными сохранена: ' + state.userPurge.backup);
}
