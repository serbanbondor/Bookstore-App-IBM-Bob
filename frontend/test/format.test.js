import { formatDelivery, formatMoney } from '../src/lib/format.js';

describe('format', () => {
  it('formats paise as INR', () => {
    expect(formatMoney(14900)).toBe('₹149');
    expect(formatMoney(50800)).toBe('₹508');
    expect(formatMoney(6096)).toBe('₹60.96');
  });
  it('formats delivery dates independent of timezone', () => {
    expect(formatDelivery('2026-07-21')).toBe('Tue 21 Jul');
  });
});
