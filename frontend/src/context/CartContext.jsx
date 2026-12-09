import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], pricing: null, giftPoints: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!user) {
      Promise.resolve().then(() => active && setCart({ items: [], pricing: null, giftPoints: 0 }));
    } else {
      api.cart().then((c) => active && setCart(c)).catch(() => {});
    }
    return () => { active = false; };
  }, [user]);

  const run = useCallback(async (fn) => {
    setError('');
    try {
      const c = await fn();
      setCart(c);
      return c;
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }, []);

  const value = useMemo(() => ({
    cart,
    error,
    count: cart.items.reduce((n, i) => n + i.quantity, 0),
    add: (bookId, qty = 1) => run(() => api.addToCart(bookId, qty)),
    setQty: (bookId, qty) => run(() => api.setCartQty(bookId, qty)),
    remove: (bookId) => run(() => api.removeFromCart(bookId)),
    reload: () => run(() => api.cart()),
    clear: () => setCart({ items: [], pricing: null, giftPoints: 0 }),
  }), [cart, error, run]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
