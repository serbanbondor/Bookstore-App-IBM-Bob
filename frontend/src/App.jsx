import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import BookPage from './pages/BookPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import ConfirmationPage from './pages/ConfirmationPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import PaymentPage from './pages/PaymentPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import WritersPage from './pages/WritersPage.jsx';

const guarded = (el) => <RequireAuth>{el}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<LoginPage mode="register" />} />
        <Route path="books/:id" element={<BookPage />} />
        <Route path="cart" element={<Navigate to="/checkout" replace />} />
        <Route path="checkout" element={guarded(<CheckoutPage />)} />
        <Route path="payment" element={guarded(<PaymentPage />)} />
        <Route path="confirmation/:id" element={guarded(<ConfirmationPage />)} />
        <Route path="orders" element={guarded(<OrdersPage />)} />
        <Route path="wishlist" element={guarded(<WishlistPage />)} />
        <Route path="writers" element={<WritersPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
