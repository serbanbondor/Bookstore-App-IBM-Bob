const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Formats integer paise as INR, e.g. 14900 -> "₹149". */
export const formatMoney = (minor) => inr.format(minor / 100);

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
