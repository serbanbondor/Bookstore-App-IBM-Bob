import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config.js';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export async function createSession(pool, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionTtlMs);
  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  await pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
    sha256(token), userId, expiresAt,
  ]);
  return { token, expiresAt };
}

export async function findSessionUser(pool, token) {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.name, u.gift_points
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function destroySession(pool, token) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}

export function cookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
    expires: expiresAt,
  };
}
