import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import BooksBackdrop from '../components/BooksBackdrop.jsx';
import { ErrorMessage } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAsync } from '../hooks.js';
import { formatMoney } from '../lib/format.js';

const METHODS = [['credit_card', 'Credit Card'], ['debit_card', 'Debit card'], ['upi', 'UPI'], ['wallet', 'Wallet']];

function luhn(d) {
  let sum = 0;
  let dbl = false;
  for (let i = d.length - 1; i >= 0; i -= 1) {
    let n = Number(d[i]);
    if (dbl) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** Validates the form for the selected method; returns { errors, payment }. */
export function buildPayment(method, f, now = new Date()) {
  const errors = {};
  if (method === 'credit_card' || method === 'debit_card') {
    const digits = f.cardNumber.replace(/[\s-]/g, '');
    if (!/^[0-9]{13,19}$/.test(digits) || !luhn(digits)) errors.cardNumber = 'Enter a valid card number';
    if (!f.nameOnCard.trim()) errors.nameOnCard = 'Required';
    if (!/^[0-9]{3,4}$/.test(f.cvv)) errors.cvv = 'Invalid CVV';
    const m = /^(0[1-9]|1[0-2])\/([0-9]{4})$/.exec(f.expiry);
    if (!m) errors.expiry = 'Use MM/YYYY';
    else if (Number(m[2]) < now.getFullYear() || (Number(m[2]) === now.getFullYear() && Number(m[1]) < now.getMonth() + 1)) errors.expiry = 'Card has expired';
    if (Object.keys(errors).length) return { errors };
    return { errors, payment: { method, cardNumber: digits, nameOnCard: f.nameOnCard.trim(), cvv: f.cvv, expiryMonth: Number(m[1]), expiryYear: Number(m[2]) } };
  }
  if (method === 'upi') {
    if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(f.upiId.trim())) errors.upiId = 'Enter a valid UPI ID, e.g. name@bank';
    return Object.keys(errors).length ? { errors } : { errors, payment: { method, upiId: f.upiId.trim() } };
  }
  return { errors, payment: { method: 'wallet', provider: f.provider } };
}

export default function PaymentPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { clear } = useCart();
  const { refreshUser } = useAuth();
  const [method, setMethod] = useState('credit_card');
  const [form, setForm] = useState({ cardNumber: '', nameOnCard: '', cvv: '', expiry: '', upiId: '', provider: 'bookworm' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const price = useAsync(
    () => (state ? api.cart({ couponCode: state.couponCode, points: state.redeemPoints }) : Promise.resolve(null)),
    [state],
  );

  useEffect(() => { document.title = 'Complete payment | Paper & Poetry'; }, []);

  if (!state || (!state.addressId && !state.address)) return <Navigate to="/checkout" replace />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function pay(e) {
    e.preventDefault();
    setError('');
    const { errors: errs, payment } = buildPayment(method, form);
    setErrors(errs);
    if (!payment) return;
    setBusy(true);
    try {
      const { order } = await api.placeOrder({
        addressId: state.addressId, address: state.address, saveAddress: state.saveAddress,
        couponCode: state.couponCode, redeemPoints: state.redeemPoints, payment,
      });
      clear();
      await refreshUser();
      navigate(`/confirmation/${order.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const field = (id, label, key, props = {}) => (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} className="field" value={form[key]} onChange={set(key)} aria-invalid={Boolean(errors[key])} disabled={busy} {...props} />
      {errors[key] && <p className="mt-1 text-[0.7rem] text-danger">{errors[key]}</p>}
    </div>
  );

  return (
    <BooksBackdrop>
      <form onSubmit={pay} className="mx-auto w-full max-w-2xl bg-surface" aria-labelledby="pay-h" noValidate>
        <div className="flex items-center justify-between bg-surface-2 px-4 py-3">
          <h1 id="pay-h" className="text-sm">Complete Payment</h1>
          <p className="text-sm font-semibold">Payable Amount: {price.data ? formatMoney(price.data.pricing.totalMinor) : '…'}</p>
        </div>
        <div className="flex flex-col sm:flex-row">
          <div role="tablist" aria-label="Payment options" className="flex sm:w-40 sm:flex-col">
            {METHODS.map(([v, l]) => (
              <button
                key={v} type="button" role="tab" aria-selected={method === v} id={`tab-${v}`} aria-controls="pay-panel"
                onClick={() => { setMethod(v); setErrors({}); setError(''); }}
                className={`flex-1 border-l-2 px-4 py-3 text-left text-xs ${method === v ? 'border-primary bg-surface font-semibold' : 'border-transparent bg-surface-2 text-muted hover:text-white'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <div id="pay-panel" role="tabpanel" aria-labelledby={`tab-${method}`} className="flex-1 space-y-3 p-4">
            {(method === 'credit_card' || method === 'debit_card') && (
              <div className="grid gap-3 sm:grid-cols-2">
                {field('card-number', 'Card Number', 'cardNumber', { placeholder: 'XXXX-XXXX-XXXX-XXXX', inputMode: 'numeric', autoComplete: 'cc-number', maxLength: 23 })}
                {field('card-name', 'Name on Card', 'nameOnCard', { placeholder: 'Name', autoComplete: 'cc-name', maxLength: 80 })}
                {field('card-cvv', 'CVV', 'cvv', { placeholder: 'XXX', type: 'password', inputMode: 'numeric', autoComplete: 'cc-csc', maxLength: 4 })}
                {field('card-expiry', 'Date of Expiry', 'expiry', { placeholder: 'MM/YYYY', autoComplete: 'cc-exp', maxLength: 7 })}
              </div>
            )}
            {method === 'upi' && field('upi-id', 'UPI ID', 'upiId', { placeholder: 'name@bank', maxLength: 100 })}
            {method === 'wallet' && (
              <div>
                <label htmlFor="wallet" className="field-label">Wallet</label>
                <select id="wallet" className="field" value={form.provider} onChange={set('provider')} disabled={busy}>
                  <option value="bookworm">Paper & Poetry Wallet</option>
                  <option value="paytm">Paytm</option>
                  <option value="phonepe">PhonePe</option>
                </select>
              </div>
            )}
            <ErrorMessage>{error}</ErrorMessage>
            <div className="flex justify-end pt-2">
              <button type="submit" className="btn-primary" disabled={busy || price.loading}>{busy ? 'Processing…' : 'Pay Now'}</button>
            </div>
            <p className="text-[0.7rem] text-muted">Demo gateway: no real payment is made. Card details are validated and never stored. Test card 4000 0000 0000 0002 is declined.</p>
          </div>
        </div>
      </form>
    </BooksBackdrop>
  );
}
