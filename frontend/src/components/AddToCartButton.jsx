import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function AddToCartButton({ bookId, className = 'btn-primary', children = 'Add to Cart' }) {
  const { user } = useAuth();
  const { add } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onClick() {
    if (!user) return navigate('/login', { state: { from: `/books/${bookId}` } });
    setBusy(true);
    try {
      await add(bookId, 1);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      /* the cart context exposes the error message */
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" className={className} onClick={onClick} disabled={busy}>
      {done ? 'Added ✓' : busy ? 'Adding…' : children}
    </button>
  );
}
