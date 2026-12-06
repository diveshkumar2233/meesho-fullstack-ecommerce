import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ChevronDown, SlidersHorizontal, X, Star } from 'lucide-react';
import ProductCard from './ProductCard';

const API = process.env.REACT_APP_BACKEND_URL + '/api/catalog';

const COLOR_MAP = {
  Maroon: '#800020',
  'Navy Blue': '#1e3a5f',
  Pink: '#ec4899',
  Green: '#16a34a',
  Black: '#18181b',
  Mustard: '#ca8a04',
  White: '#f8fafc',
  Peach: '#fdba74',
  Red: '#dc2626',
  Grey: '#6b7280',
  Gold: '#d4af37',
  'Rose Gold': '#b76e79',
  Silver: '#cbd5e1',
  Brown: '#78350f',
  Amber: '#d97706',
  Beige: '#d6c7ae',
  Multicolor: 'linear-gradient(135deg,#f43397,#f59e0b,#10b981,#3b82f6)',
};

const PRICE_CHIPS = [
  { label: 'Under ₹199', max: '199' },
  { label: 'Under ₹299', max: '299' },
  { label: 'Under ₹499', max: '499' },
];

const DISCOUNT_CHIPS = ['10', '20', '30', '50'];
const RATING_CHIPS = ['4', '3'];

function FilterSection({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`ms-acc ${open ? 'is-open' : ''}`}>
      <button type="button" className="ms-acc__btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{title}</span>
        <ChevronDown size={16} />
      </button>
      {open && <div className="ms-acc__body">{children}</div>}
    </div>
  );
}

export default function Catalog({ embedded = false }) {
  const { category } = useParams();
  const [url, setUrl] = useSearchParams();
  const [facets, setFacets] = useState({});
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeCategory = category || url.get('category') || '';
  const query = new URLSearchParams(url);
  if (category) query.set('category', category);
  if (query.has('q')) {
    query.set('search', query.get('q'));
    query.delete('q');
  }
  const queryString = query.toString();
  const page = Number(url.get('page') || 1);

  // Category-aware & search-aware smart facets
  useEffect(() => {
    const controller = new AbortController();
    const fParams = new URLSearchParams();
    if (activeCategory) fParams.set('category', activeCategory);
    if (url.get('q')) fParams.set('search', url.get('q'));
    axios
      .get(`${API}/facets?${fParams.toString()}`, { signal: controller.signal })
      .then((r) => setFacets(r.data || {}))
      .catch(() => {
        if (!controller.signal.aborted) setFacets({});
      });
    return () => controller.abort();
  }, [activeCategory, url.get('q'), retry]);

  // Fetch filtered products
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(null);
    axios
      .get(`${API}?${queryString}`, { signal: controller.signal })
      .then((r) => setData(r.data))
      .catch(() => {
        if (!controller.signal.aborted) setError('Products could not load.');
      });
    return () => controller.abort();
  }, [queryString, retry]);

  function change(key, value) {
    const next = new URLSearchParams(url);
    if (key !== 'page') next.delete('page');
    if (key === 'category') {
      // Reset category-dependent filters when switching category
      ['subcategory', 'size', 'color', 'fabric', 'gender'].forEach((k) => next.delete(k));
    }
    if (value) next.set(key, value);
    else next.delete(key);
    setUrl(next, { preventScrollReset: true });
  }

  function toggleMulti(key, val) {
    const current = (url.get(key) || '').split(',').filter(Boolean);
    const exists = current.includes(val);
    const updated = exists ? current.filter((x) => x !== val) : [...current, val];
    change(key, updated.join(','));
  }

  function clearAll() {
    setUrl(url.has('q') ? { q: url.get('q') } : {}, { preventScrollReset: true });
  }

  // Build active filter chips
  const activeChips = [];
  const chipLabels = {
    category: 'Category',
    subcategory: 'Subcategory',
    brand: 'Brand',
    gender: 'Gender',
    fabric: 'Material',
    color: 'Colour',
    size: 'Size',
    min_price: 'Min ₹',
    max_price: 'Under ₹',
    rating: 'Rating ≥',
    discount: 'Discount ≥',
    available: 'In Stock',
  };
  Object.entries(chipLabels).forEach(([k, label]) => {
    const val = url.get(k);
    if (!val) return;
    if (k === 'category' && category) return;
    activeChips.push({
      key: k,
      text: k === 'available' ? 'In Stock Only' : k === 'discount' ? `${val}%+ Off` : `${label} ${val}`,
    });
  });

  const selectedColors = (url.get('color') || '').split(',').filter(Boolean);
  const selectedSizes = (url.get('size') || '').split(',').filter(Boolean);

  const filterContent = (
    <>
      <div className="ms-filter-head">
        <h2>FILTERS</h2>
        {activeChips.length > 0 && (
          <button type="button" className="ms-clear-btn" onClick={clearAll}>
            Clear All
          </button>
        )}
      </div>

      {!category && (facets.category || []).length > 0 && (
        <FilterSection title="Category" defaultOpen>
          <div className="ms-check-list">
            {(facets.category || []).map((c) => {
              const checked = url.get('category') === c;
              const cnt = facets.counts?.category?.[c];
              return (
                <label key={c} className="ms-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => change('category', checked ? '' : c)}
                  />
                  <span>{c}</span>
                  {cnt !== undefined && <small>{cnt}</small>}
                </label>
              );
            })}
          </div>
        </FilterSection>
      )}

      {(facets.subcategory || []).length > 0 && (
        <FilterSection title="Subcategory" defaultOpen>
          <div className="ms-check-list">
            {(facets.subcategory || []).map((s) => {
              const checked = url.get('subcategory') === s;
              const cnt = facets.counts?.subcategory?.[s];
              return (
                <label key={s} className="ms-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => change('subcategory', checked ? '' : s)}
                  />
                  <span>{s}</span>
                  {cnt !== undefined && <small>{cnt}</small>}
                </label>
              );
            })}
          </div>
        </FilterSection>
      )}

      <FilterSection title="Price Range" defaultOpen>
        <div className="ms-pill-row">
          {PRICE_CHIPS.map((p) => {
            const active = url.get('max_price') === p.max && !url.get('min_price');
            return (
              <button
                type="button"
                key={p.max}
                className={`ms-pill ${active ? 'is-active' : ''}`}
                onClick={() => change('max_price', active ? '' : p.max)}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="ms-price-inputs">
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            aria-label="Minimum price"
            value={url.get('min_price') || ''}
            onChange={(e) => change('min_price', e.target.value)}
          />
          <span>–</span>
          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            aria-label="Maximum price"
            value={url.get('max_price') || ''}
            onChange={(e) => change('max_price', e.target.value)}
          />
        </div>
      </FilterSection>

      <FilterSection title="Rating" defaultOpen>
        <div className="ms-pill-row">
          {RATING_CHIPS.map((r) => {
            const active = url.get('rating') === r;
            return (
              <button
                type="button"
                key={r}
                className={`ms-pill ${active ? 'is-active' : ''}`}
                onClick={() => change('rating', active ? '' : r)}
              >
                {r} <Star size={11} /> &amp; above
              </button>
            );
          })}
        </div>
      </FilterSection>

      <FilterSection title="Discount" defaultOpen={false}>
        <div className="ms-pill-row">
          {DISCOUNT_CHIPS.map((d) => {
            const active = url.get('discount') === d;
            return (
              <button
                type="button"
                key={d}
                className={`ms-pill ${active ? 'is-active' : ''}`}
                onClick={() => change('discount', active ? '' : d)}
              >
                {d}% &amp; above
              </button>
            );
          })}
        </div>
      </FilterSection>

      {(facets.colors || []).length > 0 && (
        <FilterSection title="Colour" defaultOpen={false}>
          <div className="ms-swatch-row">
            {(facets.colors || []).map((col) => {
              const active = selectedColors.includes(col);
              const bg = COLOR_MAP[col] || '#9ca3af';
              return (
                <button
                  type="button"
                  key={col}
                  className={`ms-swatch ${active ? 'is-active' : ''}`}
                  onClick={() => toggleMulti('color', col)}
                  aria-pressed={active}
                >
                  <span className="ms-swatch__dot" style={{ background: bg }} />
                  <span>{col}</span>
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {(facets.sizes || []).length > 0 && (
        <FilterSection title="Size" defaultOpen={false}>
          <div className="ms-pill-row">
            {(facets.sizes || []).map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  type="button"
                  key={sz}
                  className={`ms-pill ${active ? 'is-active' : ''}`}
                  onClick={() => toggleMulti('size', sz)}
                  aria-pressed={active}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {(facets.gender || []).length > 0 && (
        <FilterSection title="Gender" defaultOpen={false}>
          <div className="ms-pill-row">
            {(facets.gender || []).map((g) => {
              const active = url.get('gender') === g;
              return (
                <button
                  type="button"
                  key={g}
                  className={`ms-pill ${active ? 'is-active' : ''}`}
                  onClick={() => change('gender', active ? '' : g)}
                >
                  {g}
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      <label className="ms-stock-toggle">
        <input
          type="checkbox"
          checked={url.has('available')}
          onChange={(e) => change('available', e.target.checked ? 'true' : '')}
        />
        <span>In Stock Only</span>
      </label>
    </>
  );

  return (
    <section className="browse" id="catalog">
      <div className="browse-heading">
        <div>
          {!embedded && (
            <Link to="/" className="ms-crumb">
              Home /
            </Link>
          )}
          <h1>
            {category || (url.get('q') ? `Results for “${url.get('q')}”` : 'Products For You')}
          </h1>
          <small>{data ? `${data.total} products` : 'Loading catalog…'}</small>
        </div>

        <div className="ms-browse-actions">
          <button
            type="button"
            className="ms-mobile-filter-btn"
            onClick={() => setDrawerOpen(true)}
          >
            <SlidersHorizontal size={16} />
            Filters {activeChips.length > 0 ? `(${activeChips.length})` : ''}
          </button>

          <select
            aria-label="Sort products"
            value={url.get('sort') || ''}
            onChange={(e) => change('sort', e.target.value)}
          >
            <option value="">Sort by: Relevance</option>
            <option value="popular">Popularity</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="discount">Biggest Discount</option>
            <option value="latest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="ms-active-chips" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              type="button"
              key={chip.key}
              className="ms-chip"
              onClick={() => change(chip.key, '')}
            >
              <span>{chip.text}</span>
              <X size={13} />
            </button>
          ))}
          <button type="button" className="ms-chip ms-chip--clear" onClick={clearAll}>
            Clear All
          </button>
        </div>
      )}

      <div className="browse-layout">
        {/* Desktop Sidebar */}
        <aside className="ms-sidebar">{filterContent}</aside>

        {/* Mobile Filter Drawer */}
        {drawerOpen && (
          <div className="ms-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
            <div
              className="ms-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Product filters"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ms-drawer__top">
                <strong>Filters</strong>
                <button type="button" aria-label="Close filters" onClick={() => setDrawerOpen(false)}>
                  <X size={20} />
                </button>
              </div>
              <div className="ms-drawer__body">{filterContent}</div>
              <div className="ms-drawer__foot">
                <button type="button" className="ms-drawer__reset" onClick={clearAll}>
                  Reset
                </button>
                <button type="button" className="ms-drawer__apply" onClick={() => setDrawerOpen(false)}>
                  Show {data ? data.total : ''} Products
                </button>
              </div>
            </div>
          </div>
        )}

        <div>
          {error && (
            <div className="ms-empty" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry(retry + 1)}>
                Retry
              </button>
            </div>
          )}

          {!data && !error && (
            <div className="shop-grid" aria-busy="true" aria-label="Loading products">
              {Array.from({ length: 8 }).map((_, i) => (
                <div className="ms-skel-card" key={i} aria-hidden="true">
                  <div className="ms-skel-img" />
                  <div className="ms-skel-line w-80" />
                  <div className="ms-skel-line w-55" />
                  <div className="ms-skel-line w-40" />
                </div>
              ))}
            </div>
          )}

          {data?.total === 0 && (
            <div className="ms-empty">
              <h3>No matching products found</h3>
              <p>Try clearing some filters or searching for another keyword.</p>
              <button type="button" onClick={clearAll}>
                Clear All Filters
              </button>
            </div>
          )}

          {data && data.products.length > 0 && (
            <div className="shop-grid ms-stagger">
              {data.products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {data?.total > 20 && (
            <div className="page-controls">
              <button type="button" disabled={page <= 1} onClick={() => change('page', String(page - 1))}>
                Previous
              </button>
              <span>
                Page {page} of {Math.ceil(data.total / 20)}
              </span>
              <button type="button" disabled={page * 20 >= data.total} onClick={() => change('page', String(page + 1))}>
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
