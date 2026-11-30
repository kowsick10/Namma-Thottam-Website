import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { catalogApi } from '../api/services';
import { errorMessage } from '../api/client';
import ProductCard from '../components/ProductCard';
import { EmptyState, ErrorState, Pagination, ProductCardSkeleton } from '../components/ui';

const SORTS = [
  ['popular', 'Popularity'],
  ['price_asc', 'Price: Low to High'],
  ['price_desc', 'Price: High to Low'],
  ['newest', 'Newest first'],
  ['name', 'Name (A-Z)'],
];

/**
 * Used for three routes:
 *  /products              - all products
 *  /category/:slug        - one category
 *  /search?q=...          - search results (mode="search")
 */
export default function ProductListing({ mode = 'browse' }) {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const q = params.get('q') || '';
  const sort = params.get('sort') || 'popular';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const inStock = params.get('inStock') === 'true';
  const page = Number(params.get('page') || 0);
  const categorySlug = slug || params.get('category') || '';

  const [priceDraft, setPriceDraft] = useState({ min: minPrice, max: maxPrice });
  useEffect(() => {
    setPriceDraft({ min: minPrice, max: maxPrice });
  }, [minPrice, maxPrice]);

  useEffect(() => {
    catalogApi.categories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (!slug) {
      setCategory(null);
      return;
    }
    catalogApi.category(slug).then(setCategory).catch(() => setCategory(null));
  }, [slug]);

  const load = useCallback(() => {
    setResult(null);
    setError('');
    catalogApi
      .products({
        q: q || undefined,
        category: categorySlug || undefined,
        sort,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        inStock: inStock || undefined,
        page,
        size: 24,
      })
      .then(setResult)
      .catch((e) => setError(errorMessage(e)));
  }, [q, categorySlug, sort, minPrice, maxPrice, inStock, page]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === '' || v === undefined || v === false ? next.delete(k) : next.set(k, v)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const title = mode === 'search' ? `Results for “${q}”` : category?.name || 'All products';

  return (
    <div className="container-nt py-5">
      <nav className="mb-2 text-xs text-earth-400">
        <Link to="/" className="hover:text-leaf-700">Home</Link> / {mode === 'search' ? 'Search' : <span>{title}</span>}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">{category?.icon} {title}</h1>
          {category?.description && <p className="mt-1 text-sm text-earth-500">{category.description}</p>}
          {result && <p className="mt-1 text-xs text-earth-400">{result.totalElements} products</p>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowFilters((s) => !s)} className="btn-ghost border border-earth-200 bg-white lg:hidden">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>
          <select className="input w-auto py-2" value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort products">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} space-y-5 lg:block`}>
          <div className="card p-4">
            <p className="label">Categories</p>
            <div className="space-y-1">
              <Link to={mode === 'search' ? `/search?q=${encodeURIComponent(q)}` : '/products'}
                className={`block rounded-lg px-2 py-1.5 text-sm ${!categorySlug ? 'bg-leaf-50 font-semibold text-leaf-700' : 'hover:bg-earth-50'}`}>
                All
              </Link>
              {categories.map((c) =>
                mode === 'search' ? (
                  <button key={c.id} onClick={() => update({ category: c.slug })}
                    className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm ${categorySlug === c.slug ? 'bg-leaf-50 font-semibold text-leaf-700' : 'hover:bg-earth-50'}`}>
                    {c.icon} {c.name}
                  </button>
                ) : (
                  <Link key={c.id} to={`/category/${c.slug}`}
                    className={`block rounded-lg px-2 py-1.5 text-sm ${categorySlug === c.slug ? 'bg-leaf-50 font-semibold text-leaf-700' : 'hover:bg-earth-50'}`}>
                    {c.icon} {c.name}
                  </Link>
                ),
              )}
            </div>
          </div>
          <div className="card space-y-3 p-4">
            <p className="label">Price (₹)</p>
            <div className="flex items-center gap-2">
              <input className="input py-2" inputMode="numeric" placeholder="Min" value={priceDraft.min}
                onChange={(e) => setPriceDraft({ ...priceDraft, min: e.target.value.replace(/\D/g, '') })} />
              <span className="text-earth-400">-</span>
              <input className="input py-2" inputMode="numeric" placeholder="Max" value={priceDraft.max}
                onChange={(e) => setPriceDraft({ ...priceDraft, max: e.target.value.replace(/\D/g, '') })} />
            </div>
            <button className="btn-outline w-full py-2" onClick={() => update({ minPrice: priceDraft.min, maxPrice: priceDraft.max })}>
              Apply
            </button>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-leaf-600" checked={inStock} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} />
              In stock only
            </label>
            {(minPrice || maxPrice || inStock) && (
              <button className="text-xs font-semibold text-red-600" onClick={() => update({ minPrice: '', maxPrice: '', inStock: '' })}>
                Clear filters
              </button>
            )}
          </div>
        </aside>

        <section>
          {error ? (
            <ErrorState message={error} onRetry={load} />
          ) : !result ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : result.content.length === 0 ? (
            <EmptyState
              icon="🔍"
              title="No products found"
              message={mode === 'search' ? `We couldn't find anything for “${q}”. Try a different word like "oil" or "rice".` : 'Try changing the filters.'}
              action={<Link to="/products" className="btn-primary">Browse all products</Link>}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {result.content.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              <Pagination page={result.page} totalPages={result.totalPages} onChange={(p) => update({ page: String(p) })} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
