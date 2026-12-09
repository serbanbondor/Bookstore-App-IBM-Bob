import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { AppError, badRequest, notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { withTransaction } from '../db/pool.js';
import { BOOK_FROM, BOOK_SELECT, serializeBook } from '../serializers.js';
import { loadCartItems, priceCart } from '../services/cart.js';
import { cardExpired, chargePayment, luhnValid } from '../services/payment.js';
import { deliveryDate } from '../services/pricing.js';
import { addressSchema } from './account.js';

const idParam = z.object({ id: z.coerce.number().int().positive() });

const cardPayment = (method) => z.object({
  method: z.literal(method),
  cardNumber: z.string().transform((v) => v.replace(/[\s-]/g, '')).pipe(z.string().regex(/^[0-9]{13,19}$/, 'Invalid card number')),
  nameOnCard: z.string().trim().min(1).max(80),
  cvv: z.string().regex(/^[0-9]{3,4}$/, 'Invalid CVV'),
  expiryMonth: z.number().int().min(1).max(12),
  expiryYear: z.number().int().min(2000).max(2100),
});

const paymentSchema = z.discriminatedUnion('method', [
  cardPayment('credit_card'),
  cardPayment('debit_card'),
  z.object({ method: z.literal('upi'), upiId: z.string().trim().regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/, 'Invalid UPI ID') }),
  z.object({ method: z.literal('wallet'), provider: z.enum(['bookworm', 'paytm', 'phonepe']) }),
]);

const checkoutSchema = z.object({
  addressId: z.number().int().positive().optional(),
  address: addressSchema.optional(),
  saveAddress: z.boolean().default(false),
  couponCode: z.string().trim().max(30).optional(),
  redeemPoints: z.number().int().min(0).default(0),
  payment: paymentSchema,
}).refine((v) => Boolean(v.addressId) !== Boolean(v.address), { message: 'Provide either addressId or address', path: ['address'] });

async function loadOrders(db, userId, orderId) {
  const { rows: orders } = await db.query(
    `SELECT * FROM orders WHERE user_id = $1 ${orderId ? 'AND id = $2' : ''} ORDER BY placed_at DESC, id DESC LIMIT 50`,
    orderId ? [userId, orderId] : [userId],
  );
  if (!orders.length) return [];
  const { rows: items } = await db.query(
    `SELECT oi.order_id, oi.quantity, oi.unit_price_minor, oi.delivery_days, ${BOOK_SELECT}
       ${BOOK_FROM} JOIN order_items oi ON oi.book_id = b.id WHERE oi.order_id = ANY($1::bigint[]) ORDER BY oi.id`,
    [orders.map((o) => o.id)],
  );
  return orders.map((o) => {
    const placed = new Date(o.placed_at);
    const cancelDeadline = new Date(placed.getTime() + config.cancelWindowMs);
    return {
      id: o.id,
      status: o.status,
      placedAt: o.placed_at,
      cancelledAt: o.cancelled_at,
      cancellableUntil: o.status === 'PLACED' ? cancelDeadline.toISOString() : null,
      canCancel: o.status === 'PLACED' && cancelDeadline > new Date(),
      pricing: {
        subtotalMinor: o.subtotal_minor, taxMinor: o.tax_minor, deliveryMinor: o.delivery_minor,
        discountMinor: o.discount_minor, pointsRedeemed: o.points_redeemed, pointsEarned: o.points_earned,
        totalMinor: o.total_minor, couponCode: o.coupon_code,
      },
      payment: { method: o.payment_method, reference: o.payment_reference, last4: o.payment_last4 },
      address: o.address,
      items: items.filter((i) => i.order_id === o.id).map((i) => ({
        quantity: i.quantity,
        unitPriceMinor: i.unit_price_minor,
        deliveryDate: deliveryDate(i.delivery_days, placed),
        book: serializeBook(i),
      })),
    };
  });
}

export function ordersRouter(pool) {
  const router = Router();

  router.get('/orders', async (req, res) => {
    res.json({ orders: await loadOrders(pool, req.user.id) });
  });

  router.get('/orders/:id', validate(idParam, 'params'), async (req, res) => {
    const [order] = await loadOrders(pool, req.user.id, req.valid.params.id);
    if (!order) throw notFound('Order not found');
    res.json({ order });
  });

  router.post('/orders', validate(checkoutSchema), async (req, res) => {
    const { addressId, address: inlineAddress, saveAddress, couponCode, redeemPoints, payment } = req.valid.body;

    if ((payment.method === 'credit_card' || payment.method === 'debit_card') &&
        (!luhnValid(payment.cardNumber) || cardExpired(payment.expiryMonth, payment.expiryYear))) {
      throw badRequest('Card details are invalid or expired');
    }

    const orderId = await withTransaction(pool, async (db) => {
      // Lock the user row so concurrent checkouts cannot double-spend gift points.
      const { rows: [user] } = await db.query('SELECT id, gift_points FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
      const items = await loadCartItems(db, user.id, { lock: true });
      if (!items.length) throw badRequest('Your cart is empty');

      let address = inlineAddress;
      if (addressId) {
        const { rows: [a] } = await db.query('SELECT * FROM addresses WHERE id = $1 AND user_id = $2', [addressId, user.id]);
        if (!a) throw badRequest('Delivery address not found');
        address = {
          firstName: a.first_name, lastName: a.last_name, email: a.email, line1: a.line1, line2: a.line2, city: a.city,
          state: a.state, pin: a.pin, country: a.country, phoneCode: a.phone_code, phone: a.phone,
        };
      } else if (saveAddress) {
        const a = inlineAddress;
        await db.query(
          `INSERT INTO addresses (user_id, first_name, last_name, email, line1, line2, city, state, pin, country, phone_code, phone)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [user.id, a.firstName, a.lastName, a.email, a.line1, a.line2, a.city, a.state, a.pin, a.country, a.phoneCode, a.phone],
        );
      }

      const pricing = await priceCart(db, user, items, { couponCode, redeemPoints });
      const charge = await chargePayment({
        method: payment.method,
        amountMinor: pricing.totalMinor,
        card: payment.cardNumber ? { number: payment.cardNumber } : undefined,
      });
      if (!charge.approved) throw new AppError(402, 'PAYMENT_DECLINED', 'Payment was declined. Please try another payment option.');

      const { rows: [order] } = await db.query(
        `INSERT INTO orders (user_id, subtotal_minor, tax_minor, delivery_minor, discount_minor, points_redeemed, points_earned,
                             total_minor, coupon_code, address, payment_method, payment_reference, payment_last4)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [user.id, pricing.subtotalMinor, pricing.taxMinor, pricing.deliveryMinor, pricing.discountMinor, pricing.pointsRedeemed,
          pricing.pointsEarned, pricing.totalMinor, pricing.couponCode, JSON.stringify(address), payment.method, charge.reference, charge.last4],
      );
      for (const i of items) {
        await db.query(
          'INSERT INTO order_items (order_id, book_id, quantity, unit_price_minor, delivery_days) VALUES ($1,$2,$3,$4,$5)',
          [order.id, i.book.id, i.quantity, i.unitPriceMinor, i.deliveryDays],
        );
      }
      await db.query('UPDATE users SET gift_points = gift_points - $2 + $3 WHERE id = $1', [user.id, pricing.pointsRedeemed, pricing.pointsEarned]);
      await db.query('UPDATE books b SET copies_sold = b.copies_sold + ci.quantity FROM cart_items ci WHERE ci.book_id = b.id AND ci.user_id = $1', [user.id]);
      await db.query('DELETE FROM cart_items WHERE user_id = $1', [user.id]);
      return order.id;
    });

    const [order] = await loadOrders(pool, req.user.id, orderId);
    res.status(201).json({ order });
  });

  router.post('/orders/:id/cancel', validate(idParam, 'params'), async (req, res) => {
    await withTransaction(pool, async (db) => {
      const { rows: [o] } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE', [req.valid.params.id, req.user.id]);
      if (!o) throw notFound('Order not found');
      if (o.status !== 'PLACED') throw new AppError(409, 'CONFLICT', 'Order is already cancelled');
      if (Date.now() - new Date(o.placed_at).getTime() > config.cancelWindowMs) {
        throw new AppError(409, 'CANCEL_WINDOW_CLOSED', 'Orders can only be cancelled within 48 hours of purchase');
      }
      await db.query("UPDATE orders SET status = 'CANCELLED', cancelled_at = now() WHERE id = $1", [o.id]);
      await db.query(
        'UPDATE users SET gift_points = GREATEST(0, gift_points + $2 - $3) WHERE id = $1',
        [req.user.id, o.points_redeemed, o.points_earned],
      );
      await db.query(
        'UPDATE books b SET copies_sold = GREATEST(0, b.copies_sold - oi.quantity) FROM order_items oi WHERE oi.book_id = b.id AND oi.order_id = $1',
        [o.id],
      );
    });
    const [order] = await loadOrders(pool, req.user.id, req.valid.params.id);
    res.json({ order });
  });

  // "Buy again": copy an earlier order's books into the cart.
  router.post('/orders/:id/buy-again', validate(idParam, 'params'), async (req, res) => {
    const { rowCount } = await pool.query('SELECT 1 FROM orders WHERE id = $1 AND user_id = $2', [req.valid.params.id, req.user.id]);
    if (!rowCount) throw notFound('Order not found');
    await pool.query(
      `INSERT INTO cart_items (user_id, book_id, quantity)
       SELECT $1, oi.book_id, LEAST(20, oi.quantity) FROM order_items oi WHERE oi.order_id = $2
       ON CONFLICT (user_id, book_id) DO NOTHING`,
      [req.user.id, req.valid.params.id],
    );
    res.status(204).end();
  });

  return router;
}
