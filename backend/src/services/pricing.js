import { config } from '../config.js';

/**
 * Computes order totals in minor units.
 * Order of application: subtotal + tax + delivery, then coupon, then gift points.
 */
export function computePricing({ subtotalMinor, couponDiscountMinor = 0, requestedPoints = 0, availablePoints = 0 }) {
  const taxMinor = Math.round(subtotalMinor * config.taxRate);
  const deliveryMinor = subtotalMinor === 0 || subtotalMinor >= config.freeDeliveryThresholdMinor ? 0 : config.deliveryChargeMinor;
  const gross = subtotalMinor + taxMinor + deliveryMinor;
  const discountMinor = Math.min(couponDiscountMinor, gross);
  const maxPointsByValue = Math.floor((gross - discountMinor) / config.pointValueMinor);
  const pointsRedeemed = Math.max(0, Math.min(requestedPoints, availablePoints, maxPointsByValue));
  const pointsValueMinor = pointsRedeemed * config.pointValueMinor;
  const totalMinor = gross - discountMinor - pointsValueMinor;
  const pointsEarned = Math.floor(totalMinor / config.pointsEarnedPerMinor);
  return { subtotalMinor, taxMinor, deliveryMinor, discountMinor, pointsRedeemed, pointsValueMinor, totalMinor, pointsEarned };
}

export function deliveryDate(days, from = new Date()) {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
