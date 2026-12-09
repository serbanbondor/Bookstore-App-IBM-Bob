import { buildPayment } from '../src/pages/PaymentPage.jsx';
import { validateAddress, EMPTY_ADDRESS } from '../src/components/AddressForm.jsx';

const base = { cardNumber: '4242 4242 4242 4242', nameOnCard: 'Asha Rao', cvv: '123', expiry: '12/2099', upiId: '', provider: 'bookworm' };

describe('buildPayment', () => {
  it('accepts a valid card and normalises the number', () => {
    const { payment, errors } = buildPayment('credit_card', base);
    expect(errors).toEqual({});
    expect(payment).toMatchObject({ method: 'credit_card', cardNumber: '4242424242424242', expiryMonth: 12, expiryYear: 2099 });
  });
  it('rejects bad Luhn, bad CVV, wrong expiry format and expired cards', () => {
    expect(buildPayment('debit_card', { ...base, cardNumber: '4242424242424241' }).errors.cardNumber).toBeTruthy();
    expect(buildPayment('debit_card', { ...base, cvv: '12' }).errors.cvv).toBeTruthy();
    expect(buildPayment('debit_card', { ...base, expiry: '1/30' }).errors.expiry).toBeTruthy();
    expect(buildPayment('debit_card', { ...base, expiry: '01/2020' }).errors.expiry).toBe('Card has expired');
    expect(buildPayment('debit_card', { ...base, nameOnCard: ' ' }).errors.nameOnCard).toBeTruthy();
  });
  it('validates UPI ids and wallet selection', () => {
    expect(buildPayment('upi', { ...base, upiId: 'nope' }).errors.upiId).toBeTruthy();
    expect(buildPayment('upi', { ...base, upiId: 'asha@okbank' }).payment).toEqual({ method: 'upi', upiId: 'asha@okbank' });
    expect(buildPayment('wallet', base).payment).toEqual({ method: 'wallet', provider: 'bookworm' });
  });
});

describe('validateAddress', () => {
  it('flags every required field on an empty form', () => {
    const e = validateAddress(EMPTY_ADDRESS);
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['firstName', 'lastName', 'line1', 'city', 'state', 'email', 'pin', 'phone']));
  });
  it('accepts a complete address', () => {
    const a = { ...EMPTY_ADDRESS, firstName: 'A', lastName: 'R', email: 'a@b.co', line1: '1 Rd', city: 'Pune', state: 'MH', pin: '411001', phone: '9876543210' };
    expect(validateAddress(a)).toEqual({});
  });
});
