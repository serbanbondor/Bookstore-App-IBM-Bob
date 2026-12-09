import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCover from '../components/BookCover.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAsync } from '../hooks.js';
import { formatDateTime, formatDelivery, formatMoney, PAYMENT_LABELS } from '../lib/format.js';

function OrderCard({ order, onChanged }) {
  const { reload } = useCart();
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function act(kind, fn, after) {
    setBusy(kind);
    setError('');
    try {
      await fn();
      await after();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const cancel = () => {
    if (!window.confirm(`Cancel order #${order.id}? Redeemed gift points will be returned.`)) return;
    act('cancel', () => api.cancelOrder(order.id), async () => { await refreshUser(); onChanged(); });
  };
  const buyAgain = () => act('again', () => api.buyAgain(order.id), async () => { await reload(); navigate('/checkout'); });

  return (
    <article className="rounded-sm bg-surface p-4" aria-labelledby={`order-${order.id}`}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={`order-${order.id}`} className="text-sm font-medium">Order #{order.id}</h2>
          <p className="text-xs text-muted">
            Placed {formatDateTime(order.placedAt)} · {PAYMENT_LABELS[order.payment.method]}
            {order.payment.last4 ? ` ending ${order.payment.last4}` : ''}
          </p>
        </div>
        <div className="text-right">
          <span className={`rounded-sm px-2 py-0.5 text-[0.7rem] font-semibold ${order.status === 'CANCELLED' ? 'bg-danger/20 text-danger' : 'bg-success/20 text-success'}`}>
            {order.status === 'CANCELLED' ? 'Cancelled' : 'Placed'}
          </span>
          <p className="mt-1 text-sm font-semibold">{formatMoney(order.pricing.totalMinor)}</p>
        </div>
      </header>
      <ul className="mb-3 flex flex-wrap gap-5">
        {order.items.map((i) => (
          <li key={i.book.id} className="flex w-64 gap-3">
            <Link to={`/books/${i.book.id}`} className="block w-16 shrink-0 text-[0.55rem]" aria-label={`Open ${i.book.title}`}><BookCover book={i.book} /></Link>
            <div className="min-w-0 text-xs">
              <p className="truncate text-sm">{i.book.title}</p>
              <p className="text-muted">by {i.book.writer.name} · Qty {i.quantity}</p>
              <p>{formatMoney(i.unitPriceMinor)}</p>
              {order.status === 'PLACED' && <p className="text-muted">Delivery by {formatDelivery(i.deliveryDate)}</p>}
            </div>
          </li>
        ))}
      </ul>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={buyAgain} disabled={Boolean(busy)}>
          {busy === 'again' ? 'Adding…' : 'Buy Again'}
        </button>
        {order.canCancel && (
          <button type="button" className="btn-danger" onClick={cancel} disabled={Boolean(busy)}>
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel Order'}
          </button>
        )}
        {order.status === 'PLACED' && (
          <p className="text-[0.7rem] text-muted">
            {order.canCancel ? `Cancel until ${formatDateTime(order.cancellableUntil)}` : 'Cancellation window (48 hrs) has closed'}
          </p>
        )}
      </div>
    </article>
  );
}

export default function OrdersPage() {
  const [key, setKey] = useState(0);
  const { data, loading, error } = useAsync(() => api.orders(), [key]);
  return (
    <div>
      <h1 className="mb-3 text-lg font-semibold">My Orders</h1>
      {loading && <Spinner label="Loading orders" />}
      <ErrorMessage>{error}</ErrorMessage>
      {data?.orders.length === 0 && (
        <p className="p-8 text-center text-muted">No orders yet. <Link to="/" className="link">Start browsing</Link>.</p>
      )}
      <div className="space-y-4">
        {data?.orders.map((o) => <OrderCard key={o.id} order={o} onChanged={() => setKey((k) => k + 1)} />)}
      </div>
    </div>
  );
}
