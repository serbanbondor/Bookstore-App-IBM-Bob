import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-primary focus:p-2">Skip to content</a>
      <Navbar />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-3 py-4">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
