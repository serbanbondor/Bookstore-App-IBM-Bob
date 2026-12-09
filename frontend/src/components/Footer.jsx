import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-border bg-surface px-4 py-6 text-xs text-muted">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold text-neutral-200">Paper & Poetry</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
          <Link to="/" className="link text-muted">Browse books</Link>
          <Link to="/orders" className="link text-muted">My Orders</Link>
          <Link to="/wishlist" className="link text-muted">My Wishlist</Link>
          <Link to="/writers" className="link text-muted">My Writers</Link>
        </nav>
        <p>&copy; {new Date().getFullYear()} Paper & Poetry. Orders can be cancelled within 48 hours.</p>
      </div>
    </footer>
  );
}
