import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { registerAgent, setupApp } from './helpers.js';

let ctx;
beforeAll(async () => { ctx = await setupApp({ authRateLimitMax: 1000 }); });
afterAll(async () => { await ctx.pool.end(); });

describe('catalogue', () => {
  it('lists the 19 categories and the brands', async () => {
    const cats = await request(ctx.app).get('/api/categories');
    expect(cats.body.categories).toHaveLength(19);
    expect(cats.body.categories[0].name).toBe('Romance');
    const brands = await request(ctx.app).get('/api/brands');
    expect(brands.body.brands.length).toBeGreaterThan(0);
  });

  it('filters by category, brand, format, price and search', async () => {
    const byCat = await request(ctx.app).get('/api/books?category=self-help');
    expect(byCat.body.books.length).toBeGreaterThan(2);
    expect(byCat.body.books.every((b) => b.category.slug === 'self-help')).toBe(true);

    const brandId = byCat.body.books[0].brand.id;
    const byBrand = await request(ctx.app).get(`/api/books?brand=${brandId}`);
    expect(byBrand.body.books.every((b) => b.brand.id === brandId)).toBe(true);

    const ebooks = await request(ctx.app).get('/api/books?format=eBook');
    expect(ebooks.body.books.every((b) => b.format === 'eBook')).toBe(true);

    const cheap = await request(ctx.app).get('/api/books?maxPrice=1500&sort=price_asc');
    expect(cheap.body.books.every((b) => b.priceMinor <= 1500)).toBe(true);
    const prices = cheap.body.books.map((b) => b.priceMinor);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const french = await request(ctx.app).get('/api/books?language=French');
    expect(french.body.books.length).toBeGreaterThan(0);
    expect(french.body.books.every((b) => b.language === 'French')).toBe(true);

    const search = await request(ctx.app).get('/api/books?q=minimalism');
    expect(search.body.books.map((b) => b.title)).toContain('Joy of Minimalism');
    const byWriter = await request(ctx.app).get('/api/books?q=daniel%20reed');
    expect(byWriter.body.books.length).toBeGreaterThan(0);
  });

  it('treats search input as data, not SQL, and escapes wildcards', async () => {
    const inj = await request(ctx.app).get("/api/books?q=' OR 1=1 --");
    expect(inj.status).toBe(200);
    expect(inj.body.books).toHaveLength(0);
    const wildcard = await request(ctx.app).get('/api/books?q=%25');
    expect(wildcard.body.books).toHaveLength(0);
  });

  it('validates query parameters', async () => {
    expect((await request(ctx.app).get('/api/books?limit=1000')).status).toBe(400);
    expect((await request(ctx.app).get('/api/books?sort=drop')).status).toBe(400);
    expect((await request(ctx.app).get('/api/books/abc')).status).toBe(400);
  });

  it('returns a book with related reads and a tentative delivery date', async () => {
    const list = await request(ctx.app).get('/api/books?q=Joy%20of%20Minimalism');
    const id = list.body.books[0].id;
    const res = await request(ctx.app).get(`/api/books/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.book.deliveryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.book.writer.bio).toContain('Daniel Reed');
    expect(res.body.related.length).toBeGreaterThan(0);
    expect(res.body.related.map((b) => b.id)).not.toContain(id);
    expect((await request(ctx.app).get('/api/books/999999')).status).toBe(404);
  });

  it('serves home shelves for guests', async () => {
    const res = await request(ctx.app).get('/api/shelves');
    expect(res.body.recommended.length).toBeGreaterThan(0);
    expect(res.body.bestsellers.length).toBeGreaterThan(0);
    expect(res.body.newLaunches.length).toBeGreaterThan(0);
  });

  it('adds and replaces a review, validating length and rating', async () => {
    const { agent } = await registerAgent(ctx.app);
    const id = (await request(ctx.app).get('/api/books')).body.books[0].id;
    expect((await request(ctx.app).post(`/api/books/${id}/reviews`).send({ rating: 5, body: 'x' })).status).toBe(401);
    expect((await agent.post(`/api/books/${id}/reviews`).send({ rating: 6, body: 'x' })).status).toBe(400);
    expect((await agent.post(`/api/books/${id}/reviews`).send({ rating: 5, body: 'y'.repeat(101) })).status).toBe(400);
    expect((await agent.post(`/api/books/${id}/reviews`).send({ rating: 4, body: 'Great read' })).status).toBe(201);
    expect((await agent.post(`/api/books/${id}/reviews`).send({ rating: 5, body: 'Even better' })).status).toBe(201);
    const reviews = await request(ctx.app).get(`/api/books/${id}/reviews`);
    expect(reviews.body.reviews).toHaveLength(1);
    expect(reviews.body.reviews[0].body).toBe('Even better');
  });

  it('personalises recommendations from order history', async () => {
    const { agent } = await registerAgent(ctx.app);
    const romance = (await request(ctx.app).get('/api/books?category=romance')).body.books[0];
    await agent.post('/api/cart/items').send({ bookId: romance.id, quantity: 1 });
    const { cardPayment, validAddress } = await import('./helpers.js');
    const order = await agent.post('/api/orders').send({ address: validAddress, payment: cardPayment() });
    expect(order.status).toBe(201);
    const shelves = await agent.get('/api/shelves');
    expect(shelves.body.recommended.map((b) => b.id)).not.toContain(romance.id);
    expect(shelves.body.recommended[0].category.name === 'Romance' || shelves.body.recommended[0].writer.id === romance.writer.id).toBe(true);
  });
});
