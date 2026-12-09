import { formatDelivery, formatMoney } from '../src/lib/format.js';

describe('format', () => {
  it('formats cents as EUR', () => {
    expect(formatMoney(1499)).toBe('€14.99');
    expect(formatMoney(5000)).toBe('€50.00');
    expect(formatMoney(609)).toBe('€6.09');
  });
  it('formats delivery dates independent of timezone', () => {
    expect(formatDelivery('2026-07-21')).toBe('Tue 21 Jul');
  });
});
