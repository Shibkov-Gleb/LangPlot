import express from 'express';
import { ensureVisit, forgetVisit, recordStep } from './visits.js';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { handleRobokassaNotification } from './robokassa-service.js';
import { acceptHostedNotification } from './robokassa-hosted.js';
import rateLimit from 'express-rate-limit';
import {
  ProfileResponse,
  SessionResponse,
  DemoResponse,
  DemoResult,
  Language,
} from '@langplot/shared';
import { config, isQaRequest, localMode } from './config.js';
import {
  requestPasswordRecovery,
  recoveryAvailable,
  recoverySessionStatus,
  finishPasswordRecovery,
  changePassword,
} from './password-recovery.js';
import { db } from './db.js';
import { ApiError, errorHandler } from './errors.js';
import { unsubscribe, unsubscribePage } from './marketing-preferences.js';
import { marketingWebhook } from './marketing-webhook.js';
import {
  createAccount,
  login,
  logout,
  profile,
  requireUser,
  session,
  startGuest,
  saveDemo,
} from './session.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.TRUST_PROXY);
app.use(helmet());
// Signed payment callbacks are server-to-server and must precede browser CSRF/session checks.
app.post(
  '/api/billing/robokassa/subscriptions/result',
  express.text({
    type: ['application/json', 'application/jose', 'application/jwt', 'text/plain'],
    limit: '24kb',
  }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.type('text/plain').send(await acceptHostedNotification(req.body));
  },
);
app.all(
  '/api/billing/robokassa/notification',
  express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 30 }),
  express.json({ limit: '16kb' }),
  async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) {
      res.sendStatus(405);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const result = await handleRobokassaNotification(
      req.method === 'GET' ? req.query : req.body,
      undefined,
      req.ip,
    );
    res.type('text/plain').send(result);
  },
);
for (const result of ['success', 'fail'])
  app.all(
    '/api/billing/robokassa/' + result,
    express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 30 }),
    (req, res) => {
      if (!['GET', 'POST'].includes(req.method)) {
        res.sendStatus(405);
        return;
      }
      // A browser redirect never changes payment/access state.
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(
        303,
        config.WEB_ORIGIN +
          '/dashboard/subscription?payment=' +
          (result === 'success' ? 'return' : 'fail'),
      );
    },
  );
// Mail clients post RFC 8058 opt-outs without cookies or an Origin header.
app.get('/api/marketing/unsubscribe/:token', unsubscribePage);
app.post(
  '/api/marketing/unsubscribe/:token',
  express.urlencoded({ extended: false, limit: '2kb' }),
  unsubscribe,
);
// Unisender Go checks this URL with GET before saving a webhook.
app.get('/api/marketing/provider-webhook', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true });
});
app.post(
  '/api/marketing/provider-webhook',
  express.json({
    limit: '1mb',
    verify(req, _res, buffer) {
      (req as RequestWithRawBody).rawBody = buffer.toString('utf8');
    },
  }),
  marketingWebhook,
);
app.use(express.json({ limit: '1mb', strict: true }));
app.use(cookieParser());
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api', (req, _res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin;
    if (origin && origin !== config.WEB_ORIGIN)
      throw new ApiError(403, 'ORIGIN_REJECTED', 'Этот источник запроса не разрешён.');
    if (req.headers['sec-fetch-site'] === 'cross-site')
      throw new ApiError(403, 'ORIGIN_REJECTED', 'Этот источник запроса не разрешён.');
    if (!req.is('application/json'))
      throw new ApiError(415, 'JSON_REQUIRED', 'Используйте application/json.');
  }
  next();
});
app.use(
  '/api',
  rateLimit({
    windowMs: 60000,
    limit: 300,
    // A local lesson walkthrough can submit hundreds of actions in a minute.
    skip: (req) => localMode && config.HOST === '127.0.0.1' && isQaRequest(req),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Слишком много запросов. Подождите минуту.' },
    },
  }),
);
app.get('/api/health', async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true, localMode });
});
app.use('/api', session);
app.post('/api/visit', async (req, res) => {
  await ensureVisit(req, res);
  res.json({ ok: true });
});
app.delete('/api/visit', async (req, res) => {
  await forgetVisit(req, res);
  res.json({ ok: true });
});
app.post('/api/visit/step', recordStep);
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: {
      code: 'AUTH_RATE_LIMITED',
      message: 'Слишком много попыток. Попробуйте через 15 минут.',
    },
  },
});
app.post('/api/guest/start', rateLimit({
  windowMs:60000,limit:30,skip:req=>!!req.user||!!req.guest||config.HOST==='127.0.0.1'&&localMode,
  standardHeaders:'draft-8',legacyHeaders:false,
  message:{error:{code:'GUEST_RATE_LIMIT',message:'Слишком много попыток. Попробуйте через минуту.'}}
}), startGuest);
app.post('/api/session/register', authLimit, (req, res) => createAccount(req, res));
app.post('/api/session/owner', authLimit, (req, res) => createAccount(req, res, true));
app.post('/api/session/login', authLimit, login);
const recoveryLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RECOVERY_RATE_LIMITED',
      message: 'Слишком много запросов. Попробуйте через 15 минут.',
    },
  },
});
app.get('/api/session/recovery', (_req, res) => res.json({ available: recoveryAvailable() }));
app.post('/api/session/forgot-password', recoveryLimit, requestPasswordRecovery);
app.get('/api/session/reset-password', recoverySessionStatus);
app.post('/api/session/reset-password', authLimit, finishPasswordRecovery);
app.post('/api/profile/password', requireUser, authLimit, changePassword);
app.delete('/api/session', logout);
app.get('/api/session', (req, res) =>
  res.json(SessionResponse.parse({ user: req.user ? profile(req.user) : null, localMode })),
);
app.get('/api/profile', requireUser, (req, res) =>
  res.json(ProfileResponse.parse({ user: profile(req.user!) })),
);
app.get('/api/demo/:language', requireUser, async (req, res) => {
  const language = Language.parse(req.params.language);
  const result = await db.demoResult.findUnique({
    where: { userId_language: { userId: req.user!.id, language } },
    select: { language: true, answers: true },
  });
  res.json(DemoResponse.parse({ result }));
});
app.post('/api/demo', requireUser, async (req, res) => {
  const result = DemoResult.parse(req.body);
  await db.$transaction((tx) => saveDemo(tx, req.user!.id, result));
  res.json(DemoResponse.parse({ result }));
});

export function finishRoutes() {
  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'Такой адрес не найден.')));
  app.use(errorHandler);
}
type RequestWithRawBody = import('express').Request & { rawBody?: string };
