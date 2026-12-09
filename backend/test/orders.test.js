import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { cardPayment, registerAgent, setupApp, validAddress } from './helpers.js';
import { computePricing } from '../src/services/pricing.js';
import { luhnValid } from '../src/services/payment.js';

let ctx;
let books;
beforeAll(async () => {
  ctx = await setupApp({ authRateLimitMax: 1000 });
  books = (await request(ctx.app).get('/api/books?limit=60')).body.books;
});
afterAll(async () => { await ctx.pool.end(); });

const byTitle = (t) => books.find((b) => b.title === t);

describe('pricing', () => {
  it('applies tax, delivery, coupon and points in order', () => {
    const p = computePricing({ subtotalMinor: 50800, couponDiscountMinor: 10000, requestedPoints: 50, availablePoints: 250 });
    expect(p.taxMinor).toBe(6096);
    expect(p.deliveryMinor).toBe(0);
    expect(p.discountMinor).toBe(10000);
    expect(p.pointsRedeemed).toBe(50);
    expect(p.totalMinor).toBe(50800 + 6096 - 10000 - 5000);
  });
  it('charges delivery below the free threshold and caps points at available balance', () => {
    const p = computePricing({ subtotalMinor: 14900, requestedPoints: 999, availablePoints: 10 });
    expect(p.deliveryMinor).toBe(4000);
    expect(p.pointsRedeemed).toBe(10);
  });
  it('never produces a negative total', () => {
    const p = computePricing({ subtotalMinor: 1000, couponDiscountMinor: 999999, requestedPoints: 999, availablePoints: 999 });
    expect(p.totalMinor).toBe(0);
  });
  it('validates card numbers with Luhn', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('4242424242424241')).toBe(false);
  });
});

describe('cart', () => {
  it('adds, merges, updates and removes items with pricing', async () => {
    const { agent } = await registerAgent(ctx.app);
    const joy = byTitle('Joy of Minimalism');
    await agent.post('/api/cart/items').send({ bookId: joy.id, quantity: 1 });
    const merged = await agent.post('/api/cart/items').send({ bookId: joy.id, quantity: 2 });
    expect(merged.body.items[0].quantity).toBe(3);
    expect(merged.body.pricing.subtotalMinor).toBe(joy.priceMinor * 3);
    const upd = await agent.put(`/api/cart/items/${joy.id}`).send({ quantity: 1 });
    expect(upd.body.pricing.subtotalMinor).toBe(joy.priceMinor);
    const del = await agent.delete(`/api/cart/items/${joy.id}`);
    expect(del.body.items).toHaveLength(0);
  });

  it('validates quantities and unknown books', async () => {
    const { agent } = await registerAgent(ctx.app);
    expect((await agent.post('/api/cart/items').send({ bookId: byTitle('Joy of Minimalism').id, quantity: 0 })).status).toBe(400);
    expect((await agent.post('/api/cart/items').send({ bookId: 999999, quantity: 1 })).status).toBe(404);
  });

  it('keeps carts private between users', async () => {
    const a = await registerAgent(ctx.app);
    const b = await registerAgent(ctx.app);
    await a.agent.post('/api/cart/items').send({ bookId: byTitle('Joy of Minimalism').id, quantity: 1 });
    expect((await b.agent.get('/api/cart')).body.items).toHaveLength(0);
  });
});

describe('checkout', () => {
  async function cartWithTwoBooks() {
    const ctxUser = await registerAgent(ctx.app);
    await ctxUser.agent.post('/api/cart/items').send({ bookId: byTitle('Joy of Minimalism').id, quantity: 1 });
    await ctxUser.agent.post('/api/cart/items').send({ bookId: byTitle('The Path to Success').id, quantity: 1 });
    return ctxUser;
  }

  it('places an order, clears the cart and never stores card data', async () => {
    const { agent } = await cartWithTwoBooks();
    const res = await agent.post('/api/orders').send({ address: validAddress, saveAddress: true, payment: cardPayment() });
    expect(res.status).toBe(201);
    const { order } = res.body;
    expect(order.items).toHaveLength(2);
    expect(order.status).toBe('PLACED');
    expect(order.canCancel).toBe(true);
    expect(order.payment.last4).toBe('4242');
    expect(JSON.stringify(order)).not.toContain('4242 4242');
    expect(JSON.stringify(order)).not.toContain('"123"');
    expect(order.pricing.subtotalMinor).toBe(14900 + 35900);
    expect((await agent.get('/api/cart')).body.items).toHaveLength(0);
    expect((await agent.get('/api/addresses')).body.addresses).toHaveLength(1);
    const dump = await ctx.pool.query('SELECT row_to_json(o)::text AS t FROM orders o WHERE id = $1', [order.id]);
    expect(dump.rows[0].t).not.toMatch(/4242424242424242/);
  });

  it('rejects empty carts, bad cards, expired cards and bad addresses', async () => {
    const { agent } = await registerAgent(ctx.app);
    expect((await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment() })).status).toBe(400);
    await agent.post('/api/cart/items').send({ bookId: byTitle('Joy of Minimalism').id, quantity: 1 });
    expect((await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment({ cardNumber: '4242424242424241' }) })).status).toBe(400);
    expect((await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment({ expiryYear: 2020 }) })).status).toBe(400);
    expect((await agent.post('/api/orders').send({ address: { ...validAddress, pin: 'abc' }, payment: cardPayment() })).status).toBe(400);
    expect((await agent.post('/api/orders').send({ payment: cardPayment() })).status).toBe(400);
  });

  it('returns 402 for declined payments and keeps the cart', async () => {
    const { agent } = await cartWithTwoBooks();
    const res = await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment({ cardNumber: '4000000000000002' }) });
    expect(res.status).toBe(402);
    expect((await agent.get('/api/cart')).body.items).toHaveLength(2);
    expect((await agent.get('/api/orders')).body.orders).toHaveLength(0);
  });

  it('supports UPI and wallet payment options', async () => {
    const { agent } = await cartWithTwoBooks();
    expect((await agent.post('/api/orders').send({ address: validAddress, payment: { method: 'upi', upiId: 'bad id' } })).status).toBe(400);
    const res = await agent.post('/api/orders').send({ address: validAddress, payment: { method: 'upi', upiId: 'asha@okbank' } });
    expect(res.status).toBe(201);
    expect(res.body.order.payment.method).toBe('upi');
  });

  it('applies coupons and rejects invalid ones', async () => {
    const { agent } = await cartWithTwoBooks();
    const pre = await agent.get('/api/cart?couponCode=WELCOME100');
    expect(pre.body.pricing.discountMinor).toBe(10000);
    const bad = await agent.post('/api/orders').send({ address: validAddress, couponCode: 'NOPE', payment: cardPayment() });
    expect(bad.status).toBe(400);
    const ok = await agent.post('/api/orders').send({ address: validAddress, couponCode: 'welcome100', payment: cardPayment() });
    expect(ok.status).toBe(201);
    expect(ok.body.order.pricing.discountMinor).toBe(10000);
  });

  it('redeems gift points and earns new ones, and cancel reverses both', async () => {
    const { agent, user } = await cartWithTwoBooks();
    await ctx.pool.query('UPDATE users SET gift_points = 100 WHERE id = $1', [user.id]);
    const res = await agent.post('/api/orders').send({ address: validAddress, redeemPoints: 40, payment: cardPayment() });
    expect(res.status).toBe(201);
    const { order } = res.body;
    expect(order.pricing.pointsRedeemed).toBe(40);
    const afterBuy = (await agent.get('/api/auth/me')).body.user.giftPoints;
    expect(afterBuy).toBe(100 - 40 + order.pricing.pointsEarned);

    const cancelled = await agent.post(`/api/orders/${order.id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.status).toBe('CANCELLED');
    expect((await agent.get('/api/auth/me')).body.user.giftPoints).toBe(100);
    expect((await agent.post(`/api/orders/${order.id}/cancel`)).status).toBe(409);
  });

  it('cannot spend more points than owned', async () => {
    const { agent } = await cartWithTwoBooks();
    const res = await agent.post('/api/orders').send({ address: validAddress, redeemPoints: 5000, payment: cardPayment() });
    expect(res.status).toBe(201);
    expect(res.body.order.pricing.pointsRedeemed).toBe(0);
  });

  it('blocks cancellation after 48 hours', async () => {
    const { agent } = await cartWithTwoBooks();
    const { order } = (await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment() })).body;
    await ctx.pool.query("UPDATE orders SET placed_at = now() - interval '49 hours' WHERE id = $1", [order.id]);
    const res = await agent.post(`/api/orders/${order.id}/cancel`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANCEL_WINDOW_CLOSED');
    const detail = await agent.get(`/api/orders/${order.id}`);
    expect(detail.body.order.canCancel).toBe(false);
  });

  it("prevents users from seeing or cancelling each other's orders", async () => {
    const owner = await cartWithTwoBooks();
    const { order } = (await owner.agent.post('/api/orders').send({ address: validAddress, payment: cardPayment() })).body;
    const other = await registerAgent(ctx.app);
    expect((await other.agent.get(`/api/orders/${order.id}`)).status).toBe(404);
    expect((await other.agent.post(`/api/orders/${order.id}/cancel`)).status).toBe(404);
    expect((await other.agent.post(`/api/orders/${order.id}/buy-again`)).status).toBe(404);
  });

  it('buy again copies an earlier order into the cart', async () => {
    const { agent } = await cartWithTwoBooks();
    const { order } = (await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment() })).body;
    expect((await agent.post(`/api/orders/${order.id}/buy-again`)).status).toBe(204);
    expect((await agent.get('/api/cart')).body.items).toHaveLength(2);
  });

  it('uses a saved address and rejects someone else\'s address id', async () => {
    const a = await cartWithTwoBooks();
    const saved = await a.agent.post('/api/addresses').send(validAddress);
    expect(saved.status).toBe(201);
    const b = await cartWithTwoBooks();
    const stolen = await b.agent.post('/api/orders').send({ addressId: saved.body.address.id, payment: cardPayment() });
    expect(stolen.status).toBe(400);
    const own = await a.agent.post('/api/orders').send({ addressId: saved.body.address.id, payment: cardPayment() });
    expect(own.status).toBe(201);
    expect(own.body.order.address.city).toBe('Pune');
  });

  it('wishlist add/list/remove works', async () => {
    const { agent } = await registerAgent(ctx.app);
    const id = byTitle('Joy of Minimalism').id;
    expect((await agent.put(`/api/wishlist/${id}`)).status).toBe(204);
    expect((await agent.put(`/api/wishlist/${id}`)).status).toBe(204);
    expect((await agent.get('/api/wishlist')).body.books).toHaveLength(1);
    expect((await agent.delete(`/api/wishlist/${id}`)).status).toBe(204);
    expect((await agent.get('/api/wishlist')).body.books).toHaveLength(0);
  });
});

describe('error handling and headers', () => {
  it('returns generic JSON errors and security headers', async () => {
    const res = await request(ctx.app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid request');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
