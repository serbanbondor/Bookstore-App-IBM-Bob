import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppError } from './errors.js';
import { logger } from './logger.js';
import { loadUser, requireUser } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { accountRouter } from './routes/account.js';
import { ordersRouter } from './routes/orders.js';

export function createApp(pool, { authRateLimitMax } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.use('/api', loadUser(pool));
  app.use('/api/auth', authRouter(pool, { rateLimitMax: authRateLimitMax }));
  app.use('/api', catalogRouter(pool));
  // Everything below requires an authenticated session.
  app.use('/api', requireUser, accountRouter(pool), ordersRouter(pool));

  app.use('/api', (_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Not found')));

  app.use((err, req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request' } });
    }
    logger.error({ err, path: req.path }, 'unhandled error');
    return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });

  return app;
}
