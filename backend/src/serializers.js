import { deliveryDate } from './services/pricing.js';

/** SQL fragment shared by book queries; keeps the JSON shape in one place. */
export const BOOK_SELECT = `
  b.id, b.title, b.description, b.format, b.language, b.price_minor, b.tags, b.shelf, b.delivery_days,
  b.copies_sold, b.cover_color, b.cover_accent,
  w.id AS writer_id, w.name AS writer_name,
  br.id AS brand_id, br.name AS brand_name,
  c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
  COALESCE((SELECT round(avg(rating)::numeric, 1) FROM reviews r WHERE r.book_id = b.id), 0)::float AS rating,
  (SELECT count(*) FROM reviews r WHERE r.book_id = b.id)::int AS review_count`;

export const BOOK_FROM = `
  FROM books b
  JOIN writers w ON w.id = b.writer_id
  JOIN brands br ON br.id = b.brand_id
  JOIN categories c ON c.id = b.category_id`;

export function serializeBook(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    format: row.format,
    language: row.language,
    priceMinor: row.price_minor,
    tags: row.tags,
    shelf: row.shelf,
    deliveryDate: deliveryDate(row.delivery_days),
    copiesSold: row.copies_sold,
    coverColor: row.cover_color,
    coverAccent: row.cover_accent,
    rating: row.rating,
    reviewCount: row.review_count,
    writer: { id: row.writer_id, name: row.writer_name },
    brand: { id: row.brand_id, name: row.brand_name },
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug },
  };
}

export function serializeAddress(row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    pin: row.pin,
    country: row.country,
    phoneCode: row.phone_code,
    phone: row.phone,
  };
}

export function serializeUser(row) {
  return { id: row.id, email: row.email, name: row.name, giftPoints: row.gift_points };
}
