import { randomUUID } from 'node:crypto';

/** Luhn checksum for card numbers. */
export function luhnValid(digits) {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = digits.charCodeAt(i) - 48;
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function cardExpired(month, year, now = new Date()) {
  return year < now.getUTCFullYear() || (year === now.getUTCFullYear() && month < now.getUTCMonth() + 1);
}

/**
 * Simulated payment gateway. No real money moves and no card data is retained:
 * the caller only keeps the returned reference and the last four digits.
 * The test card 4000000000000002 is always declined.
 */
export async function chargePayment({ method, amountMinor, card }) {
  if (amountMinor === 0) return { approved: true, reference: `PAY-${randomUUID()}`, last4: null };
  if (card?.number === '4000000000000002') return { approved: false };
  return {
    approved: true,
    reference: `PAY-${randomUUID()}`,
    last4: method === 'credit_card' || method === 'debit_card' ? card.number.slice(-4) : null,
  };
}
