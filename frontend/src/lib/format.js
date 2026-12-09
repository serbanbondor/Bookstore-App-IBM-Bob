const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });

/** Formats integer euro cents as EUR, e.g. 1499 -> "€14.99". */
export const formatMoney = (minor) => eur.format(minor / 100);

/** "2026-07-21" -> "Tue, 21 Jul" (the date is shown as a calendar date, independent of time zone). */
export function formatDelivery(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(',', '');
}

export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

export const PAYMENT_LABELS = { credit_card: 'Credit card', debit_card: 'Debit card', upi: 'UPI', wallet: 'Wallet' };
