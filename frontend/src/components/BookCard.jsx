import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import { formatDelivery, formatMoney } from '../lib/format.js';

/** Horizontal book summary used on the shelves and the "Related Reads" column. */
export default function BookCard({ book, compact = false }) {
  return (
    <article className="flex gap-3">
      <Link to={`/books/${book.id}`} className="block w-24 shrink-0 text-[0.65rem] sm:w-28" aria-label={`Open ${book.title}`}>
        <BookCover book={book} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="truncate text-sm font-medium">
          <Link to={`/books/${book.id}`} className="hover:underline">{book.title}</Link>
        </h3>
        <p className="text-xs text-muted">
          by <Link to={`/?writer=${book.writer.id}`} className="link">{book.writer.name}</Link>
        </p>
        <p className="mt-1 line-clamp-2 text-[0.7rem] text-muted">{book.description}</p>
        <p className="mt-1 text-[0.7rem] text-muted">{book.format}</p>
        <p className="text-[0.7rem]">
          {book.tags.map((t, i) => (
            <span key={t}>
              {i > 0 && ', '}
              <Link to={`/?category=${book.category.slug}`} className="link">{t}</Link>
            </span>
          ))}
        </p>
        <div className="mt-auto pt-1">
          <p className="text-sm font-semibold">{formatMoney(book.priceMinor)}</p>
          {!compact && (
            <p className="text-[0.7rem] text-muted">
              Delivery by <strong className="text-neutral-200">{formatDelivery(book.deliveryDate)}</strong>
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
