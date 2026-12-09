import { Router } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { BOOK_FROM, BOOK_SELECT, serializeAddress, serializeBook } from '../serializers.js';
import { loadCartItems, priceCart, serializeCart } from '../services/cart.js';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const bookIdParam = z.object({ bookId: z.coerce.number().int().positive() });

export const addressSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.email().max(254),
  line1: z.string().trim().min(1).max(120),
  line2: z.string().trim().max(120).default(''),
  city: z.string().trim().min(1).max(60),
  state: z.string().trim().min(1).max(60),
  pin: z.string().trim().regex(/^[0-9]{6}$/, 'PIN must be 6 digits'),
  country: z.string().trim().min(1).max(60),
  phoneCode: z.string().trim().regex(/^\+[0-9]{1,4}$/, 'Invalid country code'),
  phone: z.string().trim().regex(/^[0-9]{7,12}$/, 'Phone must be 7-12 digits'),
});

const cartQuery = z.object({
  couponCode: z.string().trim().max(30).optional(),
  points: z.coerce.number().int().min(0).default(0),
});
const cartItemSchema = z.object({ bookId: z.number().int().positive(), quantity: z.number().int().min(1).max(20).default(1) });
const cartQtySchema = z.object({ quantity: z.number().int().min(1).max(20) });

const ADDRESS_COLS = 'user_id, first_name, last_name, email, line1, line2, city, state, pin, country, phone_code, phone';

export function accountRouter(pool) {
  const router = Router();

  const sendCart = async (req, res, status = 200) => {
    const { couponCode, points } = req.valid?.query ?? {};
    const items = await loadCartItems(pool, req.user.id);
    const user = (await pool.query('SELECT id, gift_points FROM users WHERE id = $1', [req.user.id])).rows[0];
    let pricing;
    try {
      pricing = await priceCart(pool, user, items, { couponCode, redeemPoints: points });
    } catch (err) {
      if (err.status !== 400 || !couponCode) throw err;
      // Cart changes can invalidate a coupon; return pricing without it plus a message.
      pricing = { ...(await priceCart(pool, user, items, { redeemPoints: points })), couponError: err.message };
    }
    res.status(status).json(serializeCart(items, pricing, user));
  };

  // ---- Cart ----
  router.get('/cart', validate(cartQuery, 'query'), (req, res) => sendCart(req, res));

  router.post('/cart/items', validate(cartItemSchema), async (req, res) => {
    const { bookId, quantity } = req.valid.body;
    const { rowCount } = await pool.query('SELECT 1 FROM books WHERE id = $1', [bookId]);
    if (!rowCount) throw notFound('Book not found');
    await pool.query(
      `INSERT INTO cart_items (user_id, book_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, book_id) DO UPDATE SET quantity = LEAST(20, cart_items.quantity + EXCLUDED.quantity)`,
      [req.user.id, bookId, quantity],
    );
    await sendCart(req, res, 201);
  });

  router.put('/cart/items/:bookId', validate(bookIdParam, 'params'), validate(cartQtySchema), async (req, res) => {
    const { rowCount } = await pool.query(
      'UPDATE cart_items SET quantity = $3 WHERE user_id = $1 AND book_id = $2',
      [req.user.id, req.valid.params.bookId, req.valid.body.quantity],
    );
    if (!rowCount) throw notFound('Item not in cart');
    await sendCart(req, res);
  });

  router.delete('/cart/items/:bookId', validate(bookIdParam, 'params'), async (req, res) => {
    await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND book_id = $2', [req.user.id, req.valid.params.bookId]);
    await sendCart(req, res);
  });

  // ---- Wishlist ----
  router.get('/wishlist', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT ${BOOK_SELECT} ${BOOK_FROM} JOIN wishlist_items wi ON wi.book_id = b.id
        WHERE wi.user_id = $1 ORDER BY wi.created_at DESC`,
      [req.user.id],
    );
    res.json({ books: rows.map(serializeBook) });
  });

  router.put('/wishlist/:bookId', validate(bookIdParam, 'params'), async (req, res) => {
    const { rowCount } = await pool.query('SELECT 1 FROM books WHERE id = $1', [req.valid.params.bookId]);
    if (!rowCount) throw notFound('Book not found');
    await pool.query('INSERT INTO wishlist_items (user_id, book_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      req.user.id, req.valid.params.bookId,
    ]);
    res.status(204).end();
  });

  router.delete('/wishlist/:bookId', validate(bookIdParam, 'params'), async (req, res) => {
    await pool.query('DELETE FROM wishlist_items WHERE user_id = $1 AND book_id = $2', [req.user.id, req.valid.params.bookId]);
    res.status(204).end();
  });

  // ---- Addresses ----
  router.get('/addresses', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json({ addresses: rows.map(serializeAddress) });
  });

  router.post('/addresses', validate(addressSchema), async (req, res) => {
    const a = req.valid.body;
    const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM addresses WHERE user_id = $1', [req.user.id]);
    if (n >= 10) throw badRequest('Address book is full');
    const { rows: [row] } = await pool.query(
      `INSERT INTO addresses (${ADDRESS_COLS}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [req.user.id, a.firstName, a.lastName, a.email, a.line1, a.line2, a.city, a.state, a.pin, a.country, a.phoneCode, a.phone],
    );
    res.status(201).json({ address: serializeAddress(row) });
  });

  router.delete('/addresses/:id', validate(idParam, 'params'), async (req, res) => {
    await pool.query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [req.valid.params.id, req.user.id]);
    res.status(204).end();
  });

  return router;
}
