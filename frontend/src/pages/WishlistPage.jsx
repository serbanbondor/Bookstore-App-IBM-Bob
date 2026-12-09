import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import AddToCartButton from '../components/AddToCartButton.jsx';
import BookCard from '../components/BookCard.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAsync } from '../hooks.js';

export default function WishlistPage() {
  const [key, setKey] = useState(0);
  const [error, setError] = useState('');
  const { data, loading, error: loadError } = useAsync(() => api.wishlist(), [key]);

  async function remove(id) {
    setError('');
    try {
      await api.removeWish(id);
      setKey((k) => k + 1);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h1 className="mb-3 text-lg font-semibold">My Wishlist</h1>
      {loading && <Spinner label="Loading wishlist" />}
      <ErrorMessage>{loadError || error}</ErrorMessage>
      {data?.books.length === 0 && <p className="p-8 text-center text-muted">Your wishlist is empty. <Link to="/" className="link">Browse books</Link>.</p>}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {data?.books.map((b) => (
          <div key={b.id}>
            <BookCard book={b} />
            <div className="mt-2 flex gap-2">
              <AddToCartButton bookId={b.id} className="btn-primary !py-1 text-xs" />
              <button type="button" className="btn-secondary !py-1 text-xs" onClick={() => remove(b.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
