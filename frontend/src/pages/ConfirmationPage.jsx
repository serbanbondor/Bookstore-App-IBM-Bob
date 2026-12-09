import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCover from '../components/BookCover.jsx';
import BooksBackdrop from '../components/BooksBackdrop.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAsync } from '../hooks.js';
import { formatDelivery, formatMoney } from '../lib/format.js';

export default function ConfirmationPage() {
  const { id } = useParams();
  const { data, loading, error } = useAsync(() => api.order(id), [id]);
  if (loading) return <Spinner label="Loading your order" />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  const { order } = data;

  return (
    <BooksBackdrop>
      <section aria-labelledby="done-h" className="mx-auto w-full max-w-2xl bg-surface p-6 text-center">
        <svg aria-hidden="true" className="mx-auto mb-3 h-10 w-10" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="20" fill="var(--color-success)" />
          <path d="M11 21l6 6 12-13" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h1 id="done-h" className="mb-1 text-sm">Your purchase of the following reads is successful</h1>
        <p className="mb-4 text-xs text-muted">Order #{order.id} · Total {formatMoney(order.pricing.totalMinor)} · Confirmation sent to {order.address.email}</p>
        <ul className="mb-4 flex flex-wrap justify-center gap-6 text-left">
          {order.items.map((i) => (
            <li key={i.book.id} className="flex w-64 gap-3">
              <div className="w-20 shrink-0 text-[0.6rem]"><BookCover book={i.book} /></div>
              <div className="min-w-0">
                <h2 className="truncate text-sm">{i.book.title}</h2>
                <p className="text-xs text-muted">by <span className="link">{i.book.writer.name}</span></p>
                <p className="mt-1 text-[0.7rem] text-muted">{i.book.format} · Qty {i.quantity}</p>
                <p className="mt-2 text-sm font-semibold">{formatMoney(i.unitPriceMinor)}</p>
                <p className="text-[0.7rem] text-muted">Delivery by <strong className="text-neutral-200">{formatDelivery(i.deliveryDate)}</strong></p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mb-4 text-[0.7rem] text-muted">Changed your mind? You can cancel this order within 48 hours from My Orders.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn-primary">Continue your Shopping</Link>
          <Link to="/orders" className="btn-secondary">View My Orders</Link>
        </div>
      </section>
    </BooksBackdrop>
  );
}
