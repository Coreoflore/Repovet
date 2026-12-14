import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { aiReady } from './services/llm/client.js';
import { general } from './middleware/rateLimits.js';
import { errorHandler, requestId } from './middleware/errorHandler.js';
import routes from './routes/api.js';
import { AppError, shutdown } from './utils/runtime.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(
    requestId,
    helmet({ strictTransportSecurity: env.NODE_ENV === 'production' ? undefined : false })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (origin && !env.CORS_ORIGIN.includes(origin))
          return cb(new AppError(403, 'ORIGIN', 'Origin is not allowed.'));
        cb(null, true);
      },
      methods: ['GET', 'POST', 'DELETE'],
      credentials: true,
    })
  );
  app.get('/', (_req, res) => res.json({ name: 'Repovet API', health: '/api/health' }));
  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.get('/ready', (_req, res) => {
    const ok =
      !shutdown.signal.aborted &&
      mongoose.connection.readyState === 1 &&
      aiReady() &&
      app.locals.started !== false;
    res.status(ok ? 200 : 503).json({ ok });
  });
  app.use(
    '/api',
    general,
    (req, res, next) => {
      const limit =
        req.path === '/sessions' || req.path === '/sessions/jobs'
          ? '2mb'
          : req.path.endsWith('/answer')
            ? '320kb'
            : '32kb';
      express.json({ limit, inflate: false })(req, res, next);
    },
    express.urlencoded({ extended: false, limit: '32kb', parameterLimit: 10 }),
    routes
  );
  app.use((_req, _res, next) => next(new AppError(404, 'UNKNOWN_ROUTE', 'Route not found.')));
  app.use(errorHandler);
  return app;
}
