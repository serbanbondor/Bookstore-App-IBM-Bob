import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAsync } from '../hooks.js';

export default function WritersPage() {
  const { data, loading, error } = useAsync(() => api.writers(), []);
  return (
    <div>
      <h1 className="mb-3 text-lg font-semibold">My Writers</h1>
      {loading && <Spinner label="Loading writers" />}
      <ErrorMessage>{error}</ErrorMessage>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.writers.map((w) => (
          <li key={w.id} className="flex gap-3 rounded-sm bg-surface p-4">
            <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2 font-bold text-link">
              {w.name.replace(/^(Dr\.|Chef)\s+/, '').split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-medium">{w.name}</h2>
              <p className="line-clamp-3 text-xs text-muted">{w.bio || 'Author on Paper & Poetry.'}</p>
              <Link to={`/?writer=${w.id}`} className="link mt-1 inline-block text-xs">{w.bookCount} book{w.bookCount === 1 ? '' : 's'}</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
