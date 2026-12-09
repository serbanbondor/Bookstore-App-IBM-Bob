import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import AddressForm, { EMPTY_ADDRESS, validateAddress } from '../components/AddressForm.jsx';
import BookCover from '../components/BookCover.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAsync } from '../hooks.js';
import { formatDelivery, formatMoney } from '../lib/format.js';

function CartItem({ item }) {
  const { setQty, remove } = useCart();
  const { book, quantity } = item;
  return (
    <article className="flex w-72 shrink-0 gap-3">
      <Link to={`/books/${book.id}`} className="block w-24 shrink-0 text-[0.65rem]" aria-label={`Open ${book.title}`}><BookCover book={book} /></Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="truncate text-sm">{book.title}</h3>
        <p className="text-xs text-muted">by <span className="link">{book.writer.name}</span></p>
        <p className="mt-1 line-clamp-2 text-[0.7rem] text-muted">{book.description}</p>
        <p className="mt-1 text-[0.7rem] text-muted">{book.format}</p>
        <p className="mt-auto text-sm font-semibold">{formatMoney(book.priceMinor)}</p>
        <p className="text-[0.7rem] text-muted">Delivery by <strong className="text-neutral-200">{formatDelivery(book.deliveryDate)}</strong></p>
        <div className="mt-2 flex items-center gap-1 text-xs">
          <button type="button" className="btn-secondary !px-2 !py-0.5" aria-label={`Decrease quantity of ${book.title}`} disabled={quantity <= 1} onClick={() => setQty(book.id, quantity - 1).catch(() => {})}>−</button>
          <span aria-live="polite" className="w-8 text-center" aria-label={`Quantity ${quantity}`}>{quantity}</span>
          <button type="button" className="btn-secondary !px-2 !py-0.5" aria-label={`Increase quantity of ${book.title}`} disabled={quantity >= 20} onClick={() => setQty(book.id, quantity + 1).catch(() => {})}>+</button>
          <button type="button" className="link ml-3 text-danger" onClick={() => remove(book.id).catch(() => {})}>Remove</button>
        </div>
      </div>
    </article>
  );
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const { cart, error: cartError, reload } = useCart();
  const navigate = useNavigate();
  const saved = useAsync(() => api.addresses(), []);
  const [useSaved, setUseSaved] = useState(false);
  const [addressId, setAddressId] = useState('');
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [saveAddress, setSaveAddress] = useState(false);
  const [errors, setErrors] = useState({});
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [points, setPoints] = useState(0);
  const [pricingBusy, setPricingBusy] = useState(false);

  const addresses = saved.data?.addresses ?? [];

  // Re-price whenever coupon/points change (server is the source of truth for totals).
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => active && setPricingBusy(true));
    reload()
      .catch(() => {})
      .finally(() => active && setPricingBusy(false));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyCoupon(e) {
    e.preventDefault();
    setCouponMsg('');
    const code = couponInput.trim().toUpperCase();
    if (!code) { setCoupon(''); return; }
    setPricingBusy(true);
    try {
      const c = await api.cart({ couponCode: code, points });
      if (c.pricing.couponError) { setCouponMsg(c.pricing.couponError); setCoupon(''); }
      else { setCoupon(code); setCouponMsg(`Coupon ${code} applied`); }
    } catch (err) {
      setCouponMsg(err.message);
    } finally {
      setPricingBusy(false);
    }
  }

  const preview = useAsync(
    () => api.cart({ couponCode: coupon || undefined, points }),
    [coupon, points, cart.items.length, cart.items.reduce((n, i) => n + i.quantity, 0)],
  );
  const pricing = preview.data?.pricing ?? cart.pricing;

  function onPayNow() {
    let chosen;
    if (useSaved) {
      if (!addressId) { setErrors({ saved: 'Choose a saved address' }); return; }
      chosen = { addressId: Number(addressId) };
    } else {
      const errs = validateAddress(address);
      setErrors(errs);
      if (Object.keys(errs).length) return;
      chosen = { address: { ...address, line2: address.line2.trim() }, saveAddress };
    }
    setErrors({});
    navigate('/payment', { state: { ...chosen, couponCode: coupon || undefined, redeemPoints: pricing?.pointsRedeemed ?? 0 } });
  }

  if (!cart.items.length && !pricingBusy) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="mb-2 text-lg font-semibold">Your cart is empty</h1>
        <p className="mb-4 text-sm text-muted">Find something to read and add it to your basket.</p>
        <Link to="/" className="btn-primary">Browse books</Link>
      </div>
    );
  }

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-1 text-xs text-muted">
        <Link to="/" className="link">Home</Link> / Checkout
      </nav>
      <h1 className="mb-3 text-sm">Shopping Cart</h1>
      <ErrorMessage>{cartError}</ErrorMessage>

      <section aria-label="Cart items" className="mb-4 flex gap-6 overflow-x-auto rounded-sm bg-surface p-4">
        {cart.items.map((i) => <CartItem key={i.book.id} item={i} />)}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="addr-h" className="rounded-sm bg-surface p-4">
          <h2 id="addr-h" className="mb-3 text-sm">Address</h2>
          {saved.loading ? <Spinner label="Loading addresses" /> : (
            addresses.length > 0 && (
              <div className="mb-3">
                <label className="mb-2 flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={useSaved} onChange={(e) => { setUseSaved(e.target.checked); setErrors({}); }} />
                  Use Saved Address
                </label>
                {useSaved && (
                  <div>
                    <label htmlFor="saved-address" className="field-label">Saved addresses</label>
                    <select id="saved-address" className="field" value={addressId} onChange={(e) => setAddressId(e.target.value)}>
                      <option value="">Select an address</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>{a.firstName} {a.lastName}, {a.line1}, {a.city} {a.pin}</option>
                      ))}
                    </select>
                    {errors.saved && <p className="mt-1 text-[0.7rem] text-danger">{errors.saved}</p>}
                  </div>
                )}
              </div>
            )
          )}
          {!useSaved && (
            <>
              <AddressForm
                value={address}
                onChange={(next) => {
                  // Clear the error of any field the user just edited.
                  setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => next[k] === address[k])));
                  setAddress(next);
                }}
                errors={errors}
              />
              <label className="mt-3 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                Save this address for next time
              </label>
            </>
          )}
        </section>

        <section aria-labelledby="total-h" className="rounded-sm bg-surface p-4">
          <h2 id="total-h" className="mb-3 text-sm">Grand Total</h2>
          {pricing ? (
            <dl className="space-y-1 text-xs" aria-busy={pricingBusy || preview.loading}>
              <div className="flex justify-between"><dt>Price ({cart.items.reduce((n, i) => n + i.quantity, 0)} items)</dt><dd>{formatMoney(pricing.subtotalMinor)}</dd></div>
              <div className="flex justify-between"><dt>Tax</dt><dd>{formatMoney(pricing.taxMinor)}</dd></div>
              <div className="flex justify-between"><dt>Delivery Charges</dt><dd>{pricing.deliveryMinor ? formatMoney(pricing.deliveryMinor) : 'Free'}</dd></div>
              <div className="flex justify-between"><dt>Discount</dt><dd>{formatMoney(pricing.discountMinor)}</dd></div>
              {pricing.pointsRedeemed > 0 && (
                <div className="flex justify-between"><dt>Gift points ({pricing.pointsRedeemed})</dt><dd>−{formatMoney(pricing.pointsValueMinor)}</dd></div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold"><dt>Total Amount</dt><dd>{formatMoney(pricing.totalMinor)}</dd></div>
              {pricing.pointsEarned > 0 && <p className="pt-1 text-[0.7rem] text-muted">You will earn {pricing.pointsEarned} gift points.</p>}
            </dl>
          ) : <Spinner label="Calculating" />}

          <form onSubmit={applyCoupon} className="mt-4 flex gap-2" aria-label="Coupon">
            <label htmlFor="coupon" className="sr-only">Coupon code</label>
            <input id="coupon" className="field" placeholder="Apply Coupon" maxLength={30} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={pricingBusy}>Apply</button>
          </form>
          {couponMsg && <p role="status" className={`mt-1 text-[0.7rem] ${coupon ? 'text-success' : 'text-danger'}`}>{couponMsg}</p>}

          <div className="mt-4 rounded-sm bg-surface-2 p-3">
            <label htmlFor="points" className="flex justify-between text-xs">
              <span>Redeem gift points</span>
              <span className="text-muted">Balance: {user?.giftPoints ?? 0}</span>
            </label>
            <input
              id="points" type="number" min="0" max={user?.giftPoints ?? 0} className="field mt-1" value={points}
              onChange={(e) => setPoints(Math.max(0, Math.min(user?.giftPoints ?? 0, Number.parseInt(e.target.value || '0', 10) || 0)))}
            />
            <p className="mt-1 text-[0.7rem] text-muted">1 point = €0.10 off. Points are applied after tax and coupon.</p>
          </div>

          <button type="button" className="btn-primary mt-4 w-full" onClick={onPayNow} disabled={pricingBusy || preview.loading}>Pay Now</button>
        </section>
      </div>
    </div>
  );
}
