import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

const linkClass = ({ isActive }) =>
  `px-2 py-1 text-xs hover:text-white ${isActive ? 'text-white' : 'text-muted'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg">
      <div className="mx-auto flex h-12 max-w-7xl items-center gap-2 px-3">
        <Link to="/" className="flex items-center gap-2 pr-3 text-sm font-semibold">
          <span aria-hidden="true">▤</span> Paper & Poetry
        </Link>
        <span className="hidden h-5 w-px bg-border sm:block" />
        <nav aria-label="Main" className="hidden items-center sm:flex">
          <NavLink to="/orders" className={linkClass}>My Orders</NavLink>
          <NavLink to="/wishlist" className={linkClass}>My Wishlist</NavLink>
          <NavLink to="/writers" className={linkClass}>My Writers</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link to="/cart" className="relative p-2 text-neutral-300 hover:text-white" aria-label={`Shopping cart, ${count} items`}>
            <span aria-hidden="true">🛒</span>
            {count > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.6rem] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-1 rounded-sm p-2 text-xs text-neutral-300 hover:text-white"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <span aria-hidden="true">◉</span>
                <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-1 w-52 rounded-sm border border-border bg-surface p-2 text-xs shadow-lg">
                  <p className="px-2 py-1 text-muted">Gift points: <strong className="text-neutral-100">{user.giftPoints}</strong></p>
                  <Link role="menuitem" to="/orders" className="block px-2 py-1 hover:bg-surface-2 sm:hidden" onClick={() => setMenuOpen(false)}>My Orders</Link>
                  <Link role="menuitem" to="/wishlist" className="block px-2 py-1 hover:bg-surface-2 sm:hidden" onClick={() => setMenuOpen(false)}>My Wishlist</Link>
                  <Link role="menuitem" to="/writers" className="block px-2 py-1 hover:bg-surface-2 sm:hidden" onClick={() => setMenuOpen(false)}>My Writers</Link>
                  <button
                    role="menuitem"
                    type="button"
                    className="block w-full px-2 py-1 text-left hover:bg-surface-2"
                    onClick={async () => { setMenuOpen(false); await logout(); navigate('/'); }}
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="btn-primary !px-3 !py-1 text-xs">Log in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
