import { app, finishRoutes } from './app.js';
import { config } from './config.js';
import { db } from './db.js';
import { registerCoreRoutes } from './routes.js';
import { recoverChats, registerChatRoutes } from './chat-routes.js';
import { recoverJobs, registerStudioRoutes } from './studio-routes.js';
import { recoverMarketing, startMarketingWorker } from './marketing-routes.js';
import { recoverSupportMail, startSupportMailWorker } from './support-mail.js';
import { startBillingWorker } from './billing-service.js';
import { refreshHostedHealth } from './robokassa.js';
import { startRecoveryMailWorker } from './password-recovery.js';
await db.$connect();
void refreshHostedHealth();
const paymentHealthTimer = setInterval(() => void refreshHostedHealth(), 60000);
paymentHealthTimer.unref();
const stopBillingWorker = startBillingWorker();
const stopRecoveryWorker = startRecoveryMailWorker();
await recoverMarketing();
const stopMarketingWorker = startMarketingWorker();
await recoverSupportMail();
const stopSupportWorker = startSupportMailWorker();
if (config.UI_VARIANT === 'original') {
  await recoverChats();
  await recoverJobs();
}
registerCoreRoutes();
registerChatRoutes();
registerStudioRoutes();
finishRoutes();
const server = app.listen(config.PORT, config.HOST);
// The web proxy pools connections between page loads. Keep idle API sockets
// alive across the gaps between bursts of session, billing and lesson requests.
server.keepAliveTimeout = 65_000;
server.on('listening', () => console.log(`LangPlot API: http://${config.HOST}:${config.PORT}`));
server.on('error', (error) => {
  console.error('Не удалось запустить LangPlot API:', error.message);
  void db.$disconnect().finally(() => process.exit(1));
});
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  stopBillingWorker();
  clearInterval(paymentHealthTimer);
  stopRecoveryWorker();
  stopMarketingWorker();
  stopSupportWorker();
  const deadline = setTimeout(() => {
    server.closeAllConnections();
    void db.$disconnect().finally(() => process.exit(1));
  }, 40000);
  deadline.unref();
  server.close(async (error) => {
    try {
      await db.$disconnect();
      clearTimeout(deadline);
      process.exit(error ? 1 : 0);
    } catch {
      process.exit(1);
    }
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
