import { fileURLToPath } from 'node:url';
import { createPool, withTransaction } from './pool.js';
import { runMigrations } from './migrate.js';
import { hashPassword } from '../services/password.js';
import { books, categories, coupons, publishers, writerBios } from './seedData.js';
import { logger } from '../logger.js';

const slugify = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Idempotent catalogue seed: inserts only when the catalogue is empty. */
export async function seedCatalogue(pool) {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM books');
  if (rows[0].n > 0) return false;

  await withTransaction(pool, async (db) => {
    for (const [i, name] of categories.entries()) {
      await db.query('INSERT INTO categories (name, slug, sort_order) VALUES ($1, $2, $3)', [name, slugify(name), i]);
    }
    for (const name of publishers) await db.query('INSERT INTO brands (name) VALUES ($1)', [name]);
    for (const [code, off, min] of coupons) {
      await db.query('INSERT INTO coupons (code, discount_minor, min_subtotal_minor) VALUES ($1, $2, $3)', [
        code, off * 100, min * 100,
      ]);
    }
    for (const writer of new Set(books.map((b) => b[1]))) {
      await db.query('INSERT INTO writers (name, bio) VALUES ($1, $2)', [writer, writerBios[writer] ?? '']);
    }
    for (const b of books) {
      const [title, writer, category, publisher, format, price, tags, shelf, cover, accent, description, language = 'English'] = b;
      await db.query(
        `INSERT INTO books (title, writer_id, brand_id, category_id, description, format, language, price_minor, tags, shelf,
                            delivery_days, copies_sold, cover_color, cover_accent)
         VALUES ($1,
                 (SELECT id FROM writers WHERE name = $2),
                 (SELECT id FROM brands WHERE name = $3),
                 (SELECT id FROM categories WHERE name = $4),
                 $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [title, writer, publisher, category, description, format, language, Math.round(price * 100), tags, shelf,
          format === 'eBook' ? 0 : 3 + (title.length % 3), 20 + ((title.length * 37) % 180), cover, accent],
      );
    }
  });
  logger.info({ books: books.length }, 'catalogue seeded');
  return true;
}

/** Creates a demo user with a short order history so "Buy Again" and recommendations can be exercised. */
export async function seedDemoUser(pool, password) {
  if (!password || password.length < 12) return false;
  const email = 'demo@bookworm.example';
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rowCount > 0) return false;

  const passwordHash = await hashPassword(password);
  await withTransaction(pool, async (db) => {
    const { rows } = await db.query(
      `INSERT INTO users (email, name, password_hash, gift_points) VALUES ($1, 'Demo Reader', $2, 250) RETURNING id`,
      [email, passwordHash],
    );
    const userId = rows[0].id;
    const address = {
      firstName: 'Demo', lastName: 'Reader', email, line1: '12 Library Road', line2: '', city: 'Bengaluru',
      state: 'Karnataka', pin: '560001', country: 'India', phoneCode: '+91', phone: '9876543210',
    };
    await db.query(
      `INSERT INTO addresses (user_id, first_name, last_name, email, line1, line2, city, state, pin, country, phone_code, phone)
       VALUES ($1,'Demo','Reader',$2,'12 Library Road','','Bengaluru','Karnataka','560001','India','+91','9876543210')`,
      [userId, email],
    );
    const history = [
      { titles: ['Joy of Minimalism', 'The Habit Loop'], ageHours: 24 * 12 },
      { titles: ['The Midnight Hour'], ageHours: 20 },
    ];
    for (const order of history) {
      const items = (await db.query(
        'SELECT id, price_minor, delivery_days FROM books WHERE title = ANY($1::text[])', [order.titles],
      )).rows;
      const subtotal = items.reduce((s, i) => s + i.price_minor, 0);
      const tax = Math.round(subtotal * 0.12);
      const total = subtotal + tax;
      const { rows: [o] } = await db.query(
        `INSERT INTO orders (user_id, subtotal_minor, tax_minor, delivery_minor, discount_minor, total_minor,
                             address, payment_method, payment_reference, payment_last4, placed_at)
         VALUES ($1,$2,$3,0,0,$4,$5,'credit_card','SEED-' || gen_random_uuid(),'4242', now() - make_interval(hours => $6))
         RETURNING id`,
        [userId, subtotal, tax, total, JSON.stringify(address), order.ageHours],
      );
      for (const i of items) {
        await db.query(
          'INSERT INTO order_items (order_id, book_id, quantity, unit_price_minor, delivery_days) VALUES ($1,$2,1,$3,$4)',
          [o.id, i.id, i.price_minor, i.delivery_days],
        );
      }
    }
  });
  logger.info('demo user seeded');
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.DATABASE_URL) {
    logger.error('DATABASE_URL is required');
    process.exit(1);
  }
  const pool = createPool(process.env.DATABASE_URL);
  try {
    await runMigrations(pool);
    await seedCatalogue(pool);
    await seedDemoUser(pool, process.env.DEMO_USER_PASSWORD);
  } finally {
    await pool.end();
  }
}
