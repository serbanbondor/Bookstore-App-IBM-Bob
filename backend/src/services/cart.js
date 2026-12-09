import { badRequest } from '../errors.js';
import { BOOK_SELECT, serializeBook } from '../serializers.js';
import { computePricing } from './pricing.js';

export async function loadCartItems(db, userId, { lock = false } = {}) {
  const { rows } = await db.query(
    `SELECT ci.quantity, ${BOOK_SELECT}
       FROM cart_items ci JOIN books b ON b.id = ci.book_id
       JOIN writers w ON w.id = b.writer_id JOIN brands br ON br.id = b.brand_id JOIN categories c ON c.id = b.category_id
      WHERE ci.user_id = $1 ORDER BY b.id ${lock ? 'FOR UPDATE OF ci' : ''}`,
    [userId],
  );
  return rows.map((r) => ({ quantity: r.quantity, unitPriceMinor: r.price_minor, deliveryDays: r.delivery_days, book: serializeBook(r) }));
}

/** Validates a coupon against the subtotal; returns the discount in minor units. */
export async function resolveCoupon(db, code, subtotalMinor) {
  if (!code) return { couponCode: null, discountMinor: 0 };
  const { rows: [c] } = await db.query(
    'SELECT code, discount_minor, min_subtotal_minor FROM coupons WHERE code = $1 AND active AND (expires_at IS NULL OR expires_at > now())',
    [code.toUpperCase()],
  );
  if (!c) throw badRequest('Coupon is not valid');
  if (subtotalMinor < c.min_subtotal_minor) {
    throw badRequest(`Coupon requires a minimum order of EUR ${(c.min_subtotal_minor / 100).toFixed(2)}`);
  }
  return { couponCode: c.code, discountMinor: c.discount_minor };
}

export async function priceCart(db, user, items, { couponCode, redeemPoints = 0 }) {
  const subtotalMinor = items.reduce((s, i) => s + i.unitPriceMinor * i.quantity, 0);
  const coupon = await resolveCoupon(db, couponCode, subtotalMinor);
  const pricing = computePricing({
    subtotalMinor,
    couponDiscountMinor: coupon.discountMinor,
    requestedPoints: redeemPoints,
    availablePoints: user.gift_points,
  });
  return { ...pricing, couponCode: coupon.couponCode };
}

export function serializeCart(items, pricing, user) {
  return {
    items: items.map((i) => ({ quantity: i.quantity, book: i.book })),
    pricing,
    giftPoints: user.gift_points,
  };
}
