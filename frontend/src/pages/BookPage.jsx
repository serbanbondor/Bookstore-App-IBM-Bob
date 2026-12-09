import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import AddToCartButton from '../components/AddToCartButton.jsx';
import BookCard from '../components/BookCard.jsx';
import BookCover from '../components/BookCover.jsx';
import Rating from '../components/Rating.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAsync } from '../hooks.js';
import { formatDelivery, formatMoney } from '../lib/format.js';

function ReviewForm({ bookId, onSaved }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError('Please choose a star rating.');
    if (!body.trim()) return setError('Please write a short review.');
    setBusy(true);
    setError('');
    try {
      await api.addReview(bookId, { rating, body: body.trim() });
      setBody('');
      setRating(0);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!user) return <p className="text-xs text-muted"><Link to="/login" state={{ from: `/books/${bookId}` }} className="link">Log in</Link> to leave a review.</p>;

  return (
    <form onSubmit={submit} className="space-y-2" noValidate>
      <div className="flex justify-between text-[0.7rem] text-muted">
        <label htmlFor="review">Leave Your Review</label>
        <span>{body.length}/100</span>
      </div>
      <textarea id="review" className="field h-28 resize-none" maxLength={100} placeholder="Placeholder text" value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex items-center justify-between">
        <div role="radiogroup" aria-label="Your rating" className="flex text-lg text-yellow-400">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setRating(n)} className="px-0.5"
            >
              {n <= rating ? '★' : '☆'}
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Submit →'}</button>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </form>
  );
}

export default function BookPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [wishBusy, setWishBusy] = useState(false);
  const [wished, setWished] = useState(false);
  const [wishError, setWishError] = useState('');
  const detail = useAsync(() => api.book(id), [id]);
  const reviews = useAsync(() => api.reviews(id), [id, reloadKey]);

  async function addToWishlist() {
    if (!user) { setWishError('Log in to use your wishlist.'); return; }
    setWishBusy(true);
    setWishError('');
    try {
      await api.addWish(id);
      setWished(true);
    } catch (e) {
      setWishError(e.message);
    } finally {
      setWishBusy(false);
    }
  }

  if (detail.loading) return <Spinner label="Loading book" />;
  if (detail.error) return <ErrorMessage>{detail.error}</ErrorMessage>;
  const { book, related } = detail.data;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted">
          <Link to="/" className="link">Home</Link> / <Link to={`/?category=${book.category.slug}`} className="link">{book.category.name}</Link> / {book.title}
        </nav>
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="w-48 shrink-0 self-center text-sm sm:self-start sm:text-base"><BookCover book={book} className="!p-4" /></div>
          <div className="flex-1">
            <h1 className="text-lg font-semibold">{book.title}</h1>
            <p className="text-xs">by <Link to={`/?writer=${book.writer.id}`} className="link">{book.writer.name}</Link></p>
            <p className="mt-2 text-xs text-muted">{book.description}</p>
            <p className="mt-3 text-xs text-muted">Published by: <Link to={`/?brand=${book.brand.id}`} className="link">{book.brand.name}</Link></p>
            <p className="mt-3 text-xs text-muted">{book.format}</p>
            <p className="text-xs">{book.tags.join(', ')}</p>
            <p className="mt-3 text-2xl font-semibold">{formatMoney(book.priceMinor)}</p>
            <p className="text-xs text-muted">Delivery by <strong className="text-neutral-200">{formatDelivery(book.deliveryDate)}</strong></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <AddToCartButton bookId={book.id} />
              <button type="button" className="btn-secondary" onClick={addToWishlist} disabled={wishBusy || wished}>
                {wished ? 'In wishlist ✓' : 'Add to Wishlist'}
              </button>
            </div>
            <div className="mt-2"><ErrorMessage>{wishError}</ErrorMessage></div>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-xs">
              <div><dt className="text-muted">Language</dt><dd className="link">{book.language}</dd></div>
              <div><dt className="text-muted">Rating</dt><dd><Rating value={book.rating} label={`Rated ${book.rating} out of 5 from ${book.reviewCount} reviews`} /></dd></div>
              <div><dt className="text-muted">Sells</dt><dd className="font-semibold">{book.copiesSold} copies sold</dd></div>
            </dl>
          </div>
        </div>

        <section className="mt-8" aria-labelledby="about-writer">
          <h2 id="about-writer" className="mb-3 text-sm">About the writer</h2>
          <div className="flex gap-4">
            <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xl font-bold text-link">
              {book.writer.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
            <div>
              <p className="text-sm font-medium">{book.writer.name}</p>
              <p className="mt-1 text-xs text-muted">{book.writer.bio || 'More about this writer is coming soon.'}</p>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 md:grid-cols-2" aria-labelledby="reviews-h">
          <div>
            <h2 id="reviews-h" className="mb-3 text-sm">Reviews</h2>
            <ReviewForm bookId={book.id} onSaved={() => setReloadKey((k) => k + 1)} />
          </div>
          <div className="space-y-4 pt-7">
            {reviews.loading && <Spinner label="Loading reviews" />}
            {reviews.data?.reviews.length === 0 && <p className="text-xs text-muted">No reviews yet. Be the first.</p>}
            {reviews.data?.reviews.map((r) => (
              <article key={r.id}>
                <p className="text-xs">{r.author}</p>
                <p className="mt-1 text-xs text-muted">{r.body}</p>
                <Rating value={r.rating} />
              </article>
            ))}
          </div>
        </section>
      </div>

      <aside aria-labelledby="related-h" className="lg:border-l lg:border-border lg:pl-4">
        <h2 id="related-h" className="mb-3 text-sm">Related Reads</h2>
        <div className="space-y-5">
          {related.map((b) => <BookCard key={b.id} book={b} />)}
          {related.length === 0 && <p className="text-xs text-muted">No related books yet.</p>}
        </div>
      </aside>
    </div>
  );
}
