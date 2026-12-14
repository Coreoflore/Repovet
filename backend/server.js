import './config/load.js';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { shutdown, log, running, track } from './utils/runtime.js';
import { resumeJobs } from './services/setupService.js';
import { sweep } from './services/sessionCleanupService.js';
import { closeMail } from './services/mailService.js';
import Session from './models/Session.js';
import { Counter } from './middleware/rateLimits.js';

const app = createApp();
app.locals.started = false;
const server = app.listen(env.PORT);
server.requestTimeout = 120000;
server.headersTimeout = 15000;
const intervals = [];
function schedule(fn, period) {
  let active = false;
  async function tick() {
    if (active || mongoose.connection.readyState !== 1 || shutdown.signal.aborted) return;
    active = true;
    try {
      await track(fn());
    } catch {
      log.warn('Maintenance deferred');
    } finally {
      active = false;
    }
  }
  intervals.push(setInterval(tick, period));
  void tick();
}
async function stop(code = 0) {
  if (shutdown.signal.aborted) return;
  shutdown.abort();
  for (const timer of intervals) clearInterval(timer);
  const cutoff = setTimeout(() => {
    server.closeAllConnections();
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);
  const drained = new Promise((resolve) => server.close(resolve));
  await Promise.allSettled([drained, ...running]);
  closeMail();
  await mongoose.disconnect().catch(() => {
    code = 1;
  });
  clearTimeout(cutoff);
  process.exitCode = code;
}
function fatal() {
  log.fatal('Fatal application error. Stopping process.');
  void stop(1);
}
process.on('SIGTERM', () => void stop());
process.on('SIGINT', () => void stop());
process.on('uncaughtException', fatal);
process.on('unhandledRejection', fatal);
try {
  if (!server.listening) await once(server, 'listening');
  log.info({ port: env.PORT }, 'API listening');
  if (await connectDB()) {
    await Session.init();
    if (env.RATE_LIMIT_STORE === 'mongo') await Counter.init();
    app.locals.started = true;
    schedule(resumeJobs, 4000);
    schedule(sweep, 60000);
  } else if (process.env.MONGODB_URI || env.NODE_ENV === 'production') await stop(1);
} catch {
  fatal();
}
