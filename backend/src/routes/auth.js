import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { AppError, conflict } from '../errors.js';
import { requireUser } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../services/password.js';
import { cookieOptions, createSession, destroySession } from '../services/session.js';
import { serializeUser } from '../serializers.js';
import { logger } from '../logger.js';

const credentials = {
  email: z.email().max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(12, 'Password must be at least 12 characters').max(128),
};
const registerSchema = z.object({ name: z.string().trim().min(1).max(100), ...credentials });
const loginSchema = z.object({ email: credentials.email, password: z.string().min(1).max(128) });

export function authRouter(pool, { rateLimitMax = 20 } = {}) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: rateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, please try again later')),
  });

  async function startSession(res, userId) {
    const { token, expiresAt } = await createSession(pool, userId);
    res.cookie(config.cookieName, token, cookieOptions(expiresAt));
  }

  router.post('/register', limiter, validate(registerSchema), async (req, res) => {
    const { name, email, password } = req.valid.body;
    const passwordHash = await hashPassword(password);
    let row;
    try {
      ({ rows: [row] } = await pool.query(
        'INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, name, gift_points',
        [email, name, passwordHash],
      ));
    } catch (err) {
      if (err.code === '23505') throw conflict('An account with this email already exists');
      throw err;
    }
    await startSession(res, row.id);
    logger.info({ userId: row.id }, 'user registered');
    res.status(201).json({ user: serializeUser(row) });
  });

  router.post('/login', limiter, validate(loginSchema), async (req, res) => {
    const { email, password } = req.valid.body;
    const { rows: [row] } = await pool.query(
      'SELECT id, email, name, gift_points, password_hash FROM users WHERE email = $1', [email],
    );
    const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !ok) {
      logger.warn('failed login attempt');
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    await startSession(res, row.id);
    logger.info({ userId: row.id }, 'user logged in');
    res.json({ user: serializeUser(row) });
  });

  router.post('/logout', async (req, res) => {
    if (req.sessionToken) await destroySession(pool, req.sessionToken);
    res.clearCookie(config.cookieName, { ...cookieOptions(), expires: undefined });
    res.status(204).end();
  });

  router.get('/me', requireUser, (req, res) => {
    res.json({ user: serializeUser(req.user) });
  });

  return router;
}
