import type { BrowserContext } from '@playwright/test';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';

type Edition = {
  language: 'en' | 'de' | 'es';
  level: 'A1' | 'A2' | 'B1';
  id: string;
  prefix: string;
  active: boolean;
};
export type Row = { number: number; slug: string; route?: 'D' | 'F' };
type Chapter = Row & { routes?: { slug: string; route: 'D' | 'F' }[] };
export const read = (file: string) => JSON.parse(readFileSync('content/' + file + '.json', 'utf8'));
export const editions = (read('courses/editions') as Edition[]).filter((e) => e.active);

export function chaptersFor(prefix: string): Chapter[] {
  return read('courses/' + prefix + '-catalog').sections.flatMap(
    (s: { lessons: Chapter[] }) => s.lessons,
  );
}

export async function withActor(
  context: BrowserContext,
  baseURL: string | undefined,
  { prefix, language, level }: Edition,
  role: 'USER' | 'ADMIN',
  check: (db: PrismaClient, userId: string) => Promise<void>,
) {
  process.loadEnvFile('.env');
  const local = (url?: string) =>
    url && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
  if (
    !baseURL ||
    !local(baseURL) ||
    !local(process.env.DATABASE_URL) ||
    process.env.LOCAL_DEMO_MODE !== 'true' ||
    process.env.CHAT_PROVIDER !== 'local'
  ) {
    throw Error(
      'Run the curriculum suite with a local site, local PostgreSQL, LOCAL_DEMO_MODE=true and CHAT_PROVIDER=local.',
    );
  }
  const db = new PrismaClient();
  const token = randomBytes(32).toString('hex');
  try {
    const actor = await db.user.create({
      data: {
        email: randomUUID() + '@playwright.invalid',
        name: 'Проверка ' + prefix,
        passwordHash: 'fixture',
        language,
        level,
        role,
        sound: false,
        reducedMotion: true,
        excludedFromAnalytics: true,
        sessions: {
          create: {
            tokenHash: createHash('sha256').update(token).digest('hex'),
            expiresAt: new Date(Date.now() + 7200000),
          },
        },
      },
    });
    try {
      await context.addCookies([
        {
          name: 'langplot_session',
          value: token,
          domain: new URL(baseURL).hostname,
          path: '/api',
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
      const response = await context.request.post('/api/billing/welcome', { data: {} });
      if (!response.ok()) throw Error('Failed to acknowledge welcome: ' + response.status());
      await check(db, actor.id);
    } finally {
      await db.user.delete({ where: { id: actor.id } });
    }
  } finally {
    await db.$disconnect();
  }
}
