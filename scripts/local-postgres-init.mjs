import{createRequire}from'node:module';
const require = createRequire(import.meta.url);
const { PrismaClient } = require('../apps/api/node_modules/@prisma/client');
const db = new PrismaClient({
  datasourceUrl: 'postgresql://langplot:langplot_local@127.0.0.1:55432/postgres',
});
let ready = false;
for (let i = 0; i < 480; i++) {
  try {
    await db.$queryRawUnsafe('SELECT 1');
    ready = true;
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 250));
  }
}
if (!ready) {
  throw new Error('PostgreSQL did not start. Check whether port 55432 is available.');
}
const result = await db.$queryRawUnsafe("SELECT 1 FROM pg_database WHERE datname='langplot'");
if (!result.length) await db.$executeRawUnsafe('CREATE DATABASE langplot');
await db.$disconnect();
