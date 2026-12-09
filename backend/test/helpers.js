import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalogue } from '../src/db/seed.js';

export async function setupApp(options) {
  const pool = createPool(inject('databaseUrl'));
  await runMigrations(pool);
  await seedCatalogue(pool);
  const app = createApp(pool, options);
  return { pool, app };
}

// Throwaway test credential generated per run (not a real secret).
export const randomPassword = () => `Pw-${randomUUID()}`;

/** Registers a new user and returns a supertest agent holding the session cookie. */
export async function registerAgent(app, name = 'Test Reader') {
  const agent = request.agent(app);
  const email = `user-${randomUUID()}@example.test`;
  const password = randomPassword();
  const res = await agent.post('/api/auth/register').send({ name, email, password });
  if (res.status !== 201) throw new Error(`register failed: ${res.status}`);
  return { agent, email, password, user: res.body.user };
}

export const validAddress = {
  firstName: 'Asha', lastName: 'Rao', email: 'asha@example.test', line1: '1 MG Road', line2: '', city: 'Pune',
  state: 'Maharashtra', pin: '411001', country: 'India', phoneCode: '+91', phone: '9876543210',
};

export const cardPayment = (overrides = {}) => ({
  method: 'credit_card', cardNumber: '4242 4242 4242 4242', nameOnCard: 'Asha Rao', cvv: '123',
  expiryMonth: 12, expiryYear: new Date().getUTCFullYear() + 2, ...overrides,
});
