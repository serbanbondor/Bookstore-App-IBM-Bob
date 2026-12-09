import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../errors.js';
import { requireUser } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { BOOK_FROM, BOOK_SELECT, serializeBook } from '../serializers.js';

const idParam = z.object({ id: z.coerce.number().int().positive() });

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  brand: z.coerce.number().int().positive().optional(),
  writer: z.coerce.number().int().positive().optional(),
  language: z.string().trim().max(40).optional(),
  format: z.enum(['Paperback', 'Hardcover', 'eBook']).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['relevance', 'price_asc', 'price_desc', 'rating', 'newest']).default('relevance'),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  offset: z.coerce.number().int().min(0).default(0),
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(1).max(100),
});

const SORTS = {
  relevance: 'b.copies_sold DESC, b.id',
  price_asc: 'b.price_minor ASC, b.id',
  price_desc: 'b.price_minor DESC, b.id',
  rating: 'rating DESC, review_count DESC, b.id',
  newest: 'b.created_at DESC, b.id DESC',
};

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function catalogRouter(pool) {
  const router = Router();

  const listBooks = async (where, params, orderBy, limit, offset) => {
    const { rows } = await pool.query(
      `SELECT ${BOOK_SELECT} ${BOOK_FROM} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY ${orderBy} LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
      params,
    );
    return rows.map(serializeBook);
  };

  router.get('/categories', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT c.id, c.name, c.slug, (SELECT count(*) FROM books b WHERE b.category_id = c.id)::int AS book_count
         FROM categories c ORDER BY c.sort_order`,
    );
    res.json({ categories: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, bookCount: r.book_count })) });
  });

  router.get('/brands', async (_req, res) => {
    const { rows } = await pool.query('SELECT id, name FROM brands ORDER BY name');
    res.json({ brands: rows });
  });

  router.get('/writers', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT w.id, w.name, w.bio, (SELECT count(*) FROM books b WHERE b.writer_id = w.id)::int AS book_count
         FROM writers w ORDER BY w.name`,
    );
    res.json({ writers: rows.map((r) => ({ id: r.id, name: r.name, bio: r.bio, bookCount: r.book_count })) });
  });

  router.get('/books', validate(listQuery, 'query'), async (req, res) => {
    const f = req.valid.query;
    const where = [];
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replaceAll('?', `$${params.length}`));
    };
    if (f.q) add("(b.title ILIKE ? ESCAPE '\\' OR w.name ILIKE ? ESCAPE '\\')", `%${escapeLike(f.q)}%`);
    if (f.category) add('c.slug = ?', f.category);
    if (f.brand) add('b.brand_id = ?', f.brand);
    if (f.writer) add('b.writer_id = ?', f.writer);
    if (f.language) add('b.language = ?', f.language);
    if (f.format) add('b.format = ?', f.format);
    if (f.minPrice !== undefined) add('b.price_minor >= ?', f.minPrice);
    if (f.maxPrice !== undefined) add('b.price_minor <= ?', f.maxPrice);
    const books = await listBooks(where, params, SORTS[f.sort], f.limit, f.offset);
    res.json({ books });
  });

  // Home page shelves: personalised recommendations, bestsellers and new launches.
  router.get('/shelves', async (req, res) => {
    const [bestsellers, newLaunches] = await Promise.all([
      listBooks(["b.shelf = 'bestseller'"], [], 'b.copies_sold DESC, b.id', 6, 0),
      listBooks(["b.shelf = 'new'"], [], 'b.created_at DESC, b.id DESC', 6, 0),
    ]);
    let recommended = [];
    let purchased = [];
    if (req.user) {
      purchased = (await pool.query(
        'SELECT DISTINCT oi.book_id FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = $1', [req.user.id],
      )).rows.map((r) => r.book_id);
      // Books from categories/writers the user has bought, excluding books already purchased.
      recommended = (await pool.query(
        `SELECT ${BOOK_SELECT} ${BOOK_FROM}
          WHERE b.id NOT IN (SELECT oi.book_id FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = $1)
            AND (b.category_id IN (SELECT b2.category_id FROM order_items oi JOIN orders o ON o.id = oi.order_id
                                     JOIN books b2 ON b2.id = oi.book_id WHERE o.user_id = $1)
              OR b.writer_id IN (SELECT b2.writer_id FROM order_items oi JOIN orders o ON o.id = oi.order_id
                                   JOIN books b2 ON b2.id = oi.book_id WHERE o.user_id = $1))
          ORDER BY b.copies_sold DESC, b.id LIMIT 6`,
        [req.user.id],
      )).rows.map(serializeBook);
    }
    if (recommended.length < 3) {
      const fallback = await listBooks([], [], 'b.copies_sold DESC, b.id', 60, 0);
      const seen = new Set([...recommended.map((b) => b.id), ...purchased]);
      recommended = [...recommended, ...fallback.filter((b) => !seen.has(b.id))].slice(0, 6);
    }
    res.json({ recommended, bestsellers, newLaunches });
  });

  router.get('/books/:id', validate(idParam, 'params'), async (req, res) => {
    const { id } = req.valid.params;
    const { rows: [row] } = await pool.query(
      `SELECT ${BOOK_SELECT}, w.bio AS writer_bio ${BOOK_FROM} WHERE b.id = $1`, [id],
    );
    if (!row) throw notFound('Book not found');
    const related = await listBooks(
      ['b.id <> $1', '(b.category_id = $2 OR b.writer_id = $3)'], [id, row.category_id, row.writer_id],
      'b.copies_sold DESC, b.id', 3, 0,
    );
    res.json({ book: { ...serializeBook(row), writer: { id: row.writer_id, name: row.writer_name, bio: row.writer_bio } }, related });
  });

  router.get('/books/:id/reviews', validate(idParam, 'params'), async (req, res) => {
    const { rows } = await pool.query(
      `SELECT r.id, r.rating, r.body, r.created_at, u.name AS author
         FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.book_id = $1 ORDER BY r.created_at DESC LIMIT 50`,
      [req.valid.params.id],
    );
    res.json({ reviews: rows.map((r) => ({ id: r.id, rating: r.rating, body: r.body, author: r.author, createdAt: r.created_at })) });
  });

  router.post('/books/:id/reviews', requireUser, validate(idParam, 'params'), validate(reviewSchema), async (req, res) => {
    const { rowCount } = await pool.query('SELECT 1 FROM books WHERE id = $1', [req.valid.params.id]);
    if (!rowCount) throw notFound('Book not found');
    const { rating, body } = req.valid.body;
    await pool.query(
      `INSERT INTO reviews (book_id, user_id, rating, body) VALUES ($1, $2, $3, $4)
       ON CONFLICT (book_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, body = EXCLUDED.body, created_at = now()`,
      [req.valid.params.id, req.user.id, rating, body],
    );
    res.status(201).json({ ok: true });
  });

  return router;
}
