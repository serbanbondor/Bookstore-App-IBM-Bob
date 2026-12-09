import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="p-10 text-center">
      <h1 className="mb-2 text-lg font-semibold">Page not found</h1>
      <Link to="/" className="link">Back to the bookstore</Link>
    </div>
  );
}
