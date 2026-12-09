import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCard from '../components/BookCard.jsx';
import { ErrorMessage, Spinner } from '../components/Spinner.jsx';
import { useAsync } from '../hooks.js';

const PRICE_RANGES = [
  { value: '', label: 'All' },
  { value: '0-1000', label: 'Under €10' },
  { value: '1000-1500', label: '€10 - €15' },
  { value: '1500-2000', label: '€15 - €20' },
  { value: '2000-', label: 'Above €20' },
];
const SORTS = [
  ['relevance', 'Relevance'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'],
  ['rating', 'Rating'], ['newest', 'Newest'],
];
const FORMATS = ['Paperback', 'Hardcover', 'eBook'];
const LANGUAGES = ['English', 'French', 'German', 'Italian', 'Romanian', 'Spanish'];

function Shelf({ title, books }) {
  if (!books?.length) return null;
  return (
    <section className="mb-6" aria-labelledby={`shelf-${title}`}>
      <h2 id={`shelf-${title}`} className="mb-3 text-sm text-neutral-200">{title}</h2>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {books.map((b) => <BookCard key={b.id} book={b} />)}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const writer = params.get('writer') ?? '';
  const brand = params.get('brand') ?? '';
  const format = params.get('format') ?? '';
  const language = params.get('language') ?? '';
  const price = params.get('price') ?? '';
  const sort = params.get('sort') ?? 'relevance';
  const urlQuery = params.get('q') ?? '';
  const [search, setSearch] = useState(urlQuery);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const firstRender = useRef(true);

  const cats = useAsync(() => api.categories(), []);
  const brands = useAsync(() => api.brands(), []);
  const filtered = Boolean(category || writer || brand || format || language || price || urlQuery || sort !== 'relevance');

  const shelves = useAsync(() => (filtered ? Promise.resolve(null) : api.shelves()), [filtered]);
  const results = useAsync(() => {
    if (!filtered) return Promise.resolve(null);
    const [minPrice, maxPrice] = price ? price.split('-') : [];
    return api.books({ q: urlQuery, category, writer, brand, format, language, sort, minPrice, maxPrice, limit: 60 });
  }, [category, writer, brand, format, language, price, sort, urlQuery, filtered]);

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value && !(key === 'sort' && value === 'relevance')) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  // Debounce the search box into the URL.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return undefined; }
    const t = setTimeout(() => setParam('q', search.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const categories = cats.data?.categories ?? [];
  const activeCategory = categories.find((c) => c.slug === category);

  return (
    <div className="flex gap-4">
      <button
        type="button"
        className="fixed bottom-4 left-4 z-20 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white shadow-lg lg:hidden"
        onClick={() => setSidebarOpen((o) => !o)}
        aria-expanded={sidebarOpen}
        aria-controls="category-nav"
      >
        Categories
      </button>

      <nav
        id="category-nav"
        aria-label="Categories"
        className={`${sidebarOpen ? 'block' : 'hidden'} fixed inset-y-12 left-0 z-20 w-56 overflow-y-auto border-r border-border bg-bg p-2 lg:static lg:block lg:w-44 lg:shrink-0 lg:border-0 lg:p-0`}
      >
        <ul className="text-xs">
          <li>
            <button
              type="button"
              onClick={() => { setParam('category', ''); setSidebarOpen(false); }}
              className={`w-full border-l-2 px-3 py-2 text-left ${!category ? 'border-primary bg-surface-2 font-semibold' : 'border-transparent hover:bg-surface'}`}
              aria-current={!category ? 'page' : undefined}
            >
              All
            </button>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => { setParam('category', c.slug); setSidebarOpen(false); }}
                className={`w-full border-l-2 px-3 py-2 text-left ${category === c.slug ? 'border-primary bg-surface-2 font-semibold' : 'border-transparent hover:bg-surface'}`}
                aria-current={category === c.slug ? 'page' : undefined}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 flex-1">
        <form role="search" className="mb-5 grid grid-cols-2 gap-2 xl:grid-cols-6" onSubmit={(e) => e.preventDefault()}>
          <div className="col-span-2 xl:col-span-2">
            <label htmlFor="search" className="field-label">Search you want to read here</label>
            <input id="search" type="search" className="field" placeholder="Search" maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div>
            <label htmlFor="language" className="field-label">Language</label>
            <select id="language" className="field" value={language} onChange={(e) => setParam('language', e.target.value)}>
              <option value="">All</option>
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="format" className="field-label">Format (Paperback, ebook etc)</label>
            <select id="format" className="field" value={format} onChange={(e) => setParam('format', e.target.value)}>
              <option value="">All</option>
              {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="price" className="field-label">Price Range</label>
            <select id="price" className="field" value={price} onChange={(e) => setParam('price', e.target.value)}>
              {PRICE_RANGES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sort" className="field-label">Sort by</label>
            <select id="sort" className="field" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="col-span-2 xl:col-span-2">
            <label htmlFor="brand" className="field-label">Brand (publisher)</label>
            <select id="brand" className="field" value={brand} onChange={(e) => setParam('brand', e.target.value)}>
              <option value="">All brands</option>
              {(brands.data?.brands ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </form>

        {filtered ? (
          <section aria-live="polite">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm text-neutral-200">
                {activeCategory ? activeCategory.name : 'Search results'}
                {results.data && <span className="ml-2 text-muted">({results.data.books.length})</span>}
              </h2>
              <button type="button" className="link text-xs" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>
                Clear filters
              </button>
            </div>
            {results.loading && <Spinner label="Loading books" />}
            <ErrorMessage>{results.error}</ErrorMessage>
            {results.data && results.data.books.length === 0 && <p className="p-8 text-center text-muted">No books match your filters.</p>}
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {results.data?.books.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          </section>
        ) : (
          <>
            {shelves.loading && <Spinner label="Loading books" />}
            <ErrorMessage>{shelves.error}</ErrorMessage>
            {shelves.data && (
              <>
                <Shelf title="Recommended for You" books={shelves.data.recommended} />
                <Shelf title="Bestsellers this Month" books={shelves.data.bestsellers} />
                <Shelf title="New Launches" books={shelves.data.newLaunches} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
