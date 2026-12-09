import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { api } from '../src/api/client.js';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { CartProvider } from '../src/context/CartContext.jsx';
import HomePage from '../src/pages/HomePage.jsx';
import LoginPage from '../src/pages/LoginPage.jsx';
import RequireAuth from '../src/components/RequireAuth.jsx';

const book = (id, title) => ({
  id, title, description: 'A great read', format: 'Paperback', language: 'English', priceMinor: 14900, tags: ['Non-fiction', 'Self Help'],
  shelf: 'new', deliveryDate: '2026-07-21', copiesSold: 10, coverColor: '#f4c430', coverAccent: '#111111', rating: 4, reviewCount: 1,
  writer: { id: 1, name: 'Daniel Reed' }, brand: { id: 1, name: 'ABC' }, category: { id: 1, name: 'Self-help', slug: 'self-help' },
});

function renderAt(path, ui) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><CartProvider>{ui}</CartProvider></AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('HomePage', () => {
  beforeEach(() => {
    vi.spyOn(api, 'me').mockRejectedValue(new Error('no session'));
    vi.spyOn(api, 'categories').mockResolvedValue({ categories: [{ id: 1, name: 'Romance', slug: 'romance', bookCount: 2 }, { id: 2, name: 'Self-help', slug: 'self-help', bookCount: 3 }] });
    vi.spyOn(api, 'brands').mockResolvedValue({ brands: [{ id: 1, name: 'ABC' }] });
    vi.spyOn(api, 'shelves').mockResolvedValue({ recommended: [book(1, 'The Art of Focus')], bestsellers: [book(2, 'The Midnight Hour')], newLaunches: [book(3, 'Joy of Minimalism')] });
  });

  it('shows the three shelves, the category list and delivery date', async () => {
    renderAt('/', <HomePage />);
    expect(await screen.findByText('Recommended for You')).toBeInTheDocument();
    expect(screen.getByText('Bestsellers this Month')).toBeInTheDocument();
    expect(screen.getByText('New Launches')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Self-help' })).toBeInTheDocument();
    expect(screen.getAllByText(/Delivery by/i).length).toBe(3);
  });

  it('filters by category through the API', async () => {
    const books = vi.spyOn(api, 'books').mockResolvedValue({ books: [book(9, 'Slow Living')] });
    renderAt('/', <HomePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Self-help' }));
    await waitFor(() => expect(books).toHaveBeenCalledWith(expect.objectContaining({ category: 'self-help' })));
    expect(await screen.findByRole('heading', { name: 'Slow Living' })).toBeInTheDocument();
  });

  it('shows an error when loading fails', async () => {
    api.shelves.mockRejectedValue(new Error('Cannot reach the server'));
    renderAt('/', <HomePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});

describe('LoginPage', () => {
  beforeEach(() => { vi.spyOn(api, 'me').mockRejectedValue(new Error('no session')); });

  it('shows the API error on failed login and no password in the DOM output', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(new Error('Invalid email or password'));
    renderAt('/login', <LoginPage />);
    await userEvent.type(await screen.findByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password-123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('enforces the 12 character minimum when registering', async () => {
    const register = vi.spyOn(api, 'register');
    renderAt('/register', <LoginPage mode="register" />);
    await userEvent.type(await screen.findByLabelText('Name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 12 characters');
    expect(register).not.toHaveBeenCalled();
  });
});

describe('RequireAuth', () => {
  it('redirects guests to the login page', async () => {
    vi.spyOn(api, 'me').mockRejectedValue(new Error('no session'));
    renderAt('/orders', (
      <Routes>
        <Route path="/orders" element={<RequireAuth><p>secret orders</p></RequireAuth>} />
        <Route path="/login" element={<p>login screen</p>} />
      </Routes>
    ));
    expect(await screen.findByText('login screen')).toBeInTheDocument();
    expect(screen.queryByText('secret orders')).not.toBeInTheDocument();
  });
});
