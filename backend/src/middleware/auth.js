import { config } from '../config.js';
import { unauthorized } from '../errors.js';
import { findSessionUser } from '../services/session.js';

/** Attaches req.user when a valid session cookie is present (guests pass through). */
export const loadUser = (pool) => async (req, _res, next) => {
  const token = req.cookies?.[config.cookieName];
  req.sessionToken = typeof token === 'string' ? token : null;
  req.user = req.sessionToken ? await findSessionUser(pool, req.sessionToken) : null;
  next();
};

export const requireUser = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  return next();
};
