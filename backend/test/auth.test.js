import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomPassword, registerAgent, setupApp } from './helpers.js';
import { hashPassword, verifyPassword } from '../src/services/password.js';

let ctx;
beforeAll(async () => { ctx = await setupApp({ authRateLimitMax: 1000 }); });
afterAll(async () => { await ctx.pool.end(); });

describe('password hashing', () => {
  it('verifies correct and rejects wrong passwords', async () => {
    const pw = randomPassword();
    const hash = await hashPassword(pw);
    expect(hash).not.toContain(pw);
    expect(await verifyPassword(pw, hash)).toBe(true);
    expect(await verifyPassword(`${pw}x`, hash)).toBe(false);
  });
});

describe('auth', () => {
  it('registers, sets an httpOnly strict cookie, and returns the current user', async () => {
    const { agent, email } = await registerAgent(ctx.app, 'Reader One');
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);
    expect(me.body.user).not.toHaveProperty('password_hash');
  });

  it('sets secure cookie attributes', async () => {
    const res = await request(ctx.app).post('/api/auth/register')
      .send({ name: 'Cookie', email: 'cookie@example.test', password: randomPassword() });
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('rejects weak passwords and invalid emails', async () => {
    const weak = await request(ctx.app).post('/api/auth/register').send({ name: 'A', email: 'a@example.test', password: 'short' });
    expect(weak.status).toBe(400);
    const bad = await request(ctx.app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: randomPassword() });
    expect(bad.status).toBe(400);
  });

  it('rejects duplicate registration with 409', async () => {
    const { email } = await registerAgent(ctx.app);
    const res = await request(ctx.app).post('/api/auth/register').send({ name: 'Dup', email, password: randomPassword() });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials and gives a generic error otherwise', async () => {
    const { email, password } = await registerAgent(ctx.app);
    const ok = await request(ctx.app).post('/api/auth/login').send({ email: email.toUpperCase(), password });
    expect(ok.status).toBe(200);
    const wrong = await request(ctx.app).post('/api/auth/login').send({ email, password: `${password}x` });
    const missing = await request(ctx.app).post('/api/auth/login').send({ email: 'nobody@example.test', password });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(wrong.body.error.message).toBe(missing.body.error.message);
  });

  it('logout invalidates the session server-side', async () => {
    const email = `logout-${Date.now()}@example.test`;
    const reg = await request(ctx.app).post('/api/auth/register').send({ name: 'Out', email, password: randomPassword() });
    const cookie = reg.headers['set-cookie'][0].split(';')[0];
    expect((await request(ctx.app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);
    expect((await request(ctx.app).post('/api/auth/logout').set('Cookie', cookie)).status).toBe(204);
    // replaying the old token must fail: the session no longer exists server-side
    expect((await request(ctx.app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
  });

  it('protects private routes for guests', async () => {
    for (const path of ['/api/cart', '/api/orders', '/api/wishlist', '/api/addresses']) {
      expect((await request(ctx.app).get(path)).status).toBe(401);
    }
  });

  it('rate limits repeated auth attempts', async () => {
    const limited = await setupApp({ authRateLimitMax: 3 });
    let last;
    for (let i = 0; i < 5; i += 1) {
      last = await request(limited.app).post('/api/auth/login').send({ email: 'x@example.test', password: 'whatever-password' });
    }
    expect(last.status).toBe(429);
    await limited.pool.end();
  });
});
