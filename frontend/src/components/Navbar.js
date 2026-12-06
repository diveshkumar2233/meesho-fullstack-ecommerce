import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, User, Heart, Store, Package, Clock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const RECENT_KEY = 'ms_recent_searches';

const departments = [
  { label: 'Popular', to: '/search?sort=popular', items: ['Sarees', 'Kurtis and suits', 'Electronics', 'Jewellery'] },
  { label: 'Kurti, Saree & Lehenga', items: ['Sarees', 'Kurtis and suits', 'Women Ethnic'] },
  { label: 'Women Western', items: ['Women Western'] },
  { label: 'Lingerie', items: ['Lingerie'] },
  { label: 'Men', items: ['Men'] },
  { label: 'Kids & Toys', items: ['Kids'] },
  { label: 'Home & Kitchen', items: ['Home and kitchen', 'Home & Kitchen'] },
  { label: 'Beauty & Health', items: ['Beauty and personal care', 'Beauty & Health'] },
  { label: 'Jewellery & Accessories', items: ['Jewellery', 'Bags and accessories'] },
  { label: 'Bags & Footwear', items: ['Shoes and footwear', 'Bags and accessories', 'Bags & Footwear'] },
  { label: 'Electronics', items: ['Electronics'] },
  { label: 'Watches', items: ['Watches'] },
  { label: 'Sports & Fitness', items: ['Sports & Fitness'] },
  { label: 'Car & Motorbike', items: ['Car & Motorbike'] },
  { label: 'Office & Stationery', items: ['Books and stationery'] },
  { label: 'Grocery', items: ['Grocery and daily essentials'] },
  { label: 'Books', items: ['Books and stationery'] },
  { label: 'Pet Supplies', items: ['Pet Supplies'] },
  { label: 'Musical Instruments', items: ['Musical Instruments'] },
];

export default function Navbar() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getCartCount, wishlist } = useCart();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [recent, setRecent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [openSearch, setOpenSearch] = useState(false);
  const [cartBump, setCartBump] = useState(false);
  const searchWrapRef = useRef(null);
  const count = getCartCount();
  const wishCount = Array.isArray(wishlist) ? wishlist.length : 0;

  // Cart badge bounce animation on count change
  useEffect(() => {
    if (count > 0) {
      setCartBump(true);
      const t = setTimeout(() => setCartBump(false), 380);
      return () => clearTimeout(t);
    }
  }, [count]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setOpenSearch(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Debounced live search suggestions
  useEffect(() => {
    const abort = new AbortController();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          `${process.env.REACT_APP_BACKEND_URL}/api/catalog?limit=6&search=${encodeURIComponent(trimmed)}`,
          { signal: abort.signal }
        );
        if (r.ok) {
          const data = await r.json();
          setSuggestions(data.products || []);
        }
      } catch {
        if (!abort.signal.aborted) setSuggestions([]);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  function saveRecent(term) {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
  }

  function runSearch(term) {
    const clean = term.trim();
    if (!clean) return;
    saveRecent(clean);
    setQuery(clean);
    setOpenSearch(false);
    navigate('/search?q=' + encodeURIComponent(clean));
  }

  function handleSubmit(event) {
    event.preventDefault();
    runSearch(query);
  }

  function clearRecent() {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
  }

  const showDropdown = openSearch && (suggestions.length > 0 || (query.trim().length < 2 && recent.length > 0));

  return (
    <header className="market-header ms-header">
      <div className="market-bar ms-bar">
        <Link className="market-logo ms-logo" to="/" aria-label="Meesho Independent Portfolio Home">
          meesho
          <small>INDEPENDENT PORTFOLIO</small>
        </Link>

        <div className="ms-search-wrap" ref={searchWrapRef}>
          <form className="ms-search" role="search" onSubmit={handleSubmit}>
            <button type="submit" aria-label="Search">
              <Search size={19} />
            </button>
            <input
              aria-label="Search products"
              placeholder="Try Saree, Kurti, Earbuds or Search by Category"
              value={query}
              onFocus={() => setOpenSearch(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenSearch(true);
              }}
            />
            {query && (
              <button
                type="button"
                className="ms-search__clear"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setSuggestions([]);
                }}
              >
                <X size={16} />
              </button>
            )}
          </form>

          {showDropdown && (
            <div className="ms-search-pop" role="listbox" aria-label="Search suggestions">
              {suggestions.length > 0 ? (
                <>
                  <div className="ms-search-pop__head">Suggestions</div>
                  {suggestions.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className="ms-search-pop__item"
                      onClick={() => {
                        saveRecent(p.name);
                        setOpenSearch(false);
                        navigate(`/product/${encodeURIComponent(p.id)}`);
                      }}
                    >
                      {p.images?.[0] && <img src={p.images[0]} alt="" />}
                      <span>
                        <strong>{p.name}</strong>
                        <small>{p.category} · ₹{Number(p.price).toLocaleString('en-IN')}</small>
                      </span>
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <div className="ms-search-pop__head">
                    <span>Recent Searches</span>
                    <button type="button" onClick={clearRecent}>Clear</button>
                  </div>
                  {recent.map((term) => (
                    <button
                      type="button"
                      key={term}
                      className="ms-search-pop__recent"
                      onClick={() => runSearch(term)}
                    >
                      <Clock size={14} />
                      <span>{term}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        <div className="ms-links">
          <Link className="ms-link" to="/supplier">
            <Store size={17} /> Become a Supplier
          </Link>
          <Link className="ms-link" to="/orders">
            <Package size={17} /> My Orders
          </Link>
        </div>

        <div className="ms-icons">
          <Link className="ms-icon" to={user ? '/account' : '/login'}>
            <User size={21} />
            <span>{user ? 'Account' : 'Profile'}</span>
          </Link>
          <Link className="ms-icon" to="/wishlist">
            <span className="ms-cart">
              <Heart size={21} />
              {wishCount > 0 && <em>{wishCount}</em>}
            </span>
            <span>Wishlist</span>
          </Link>
          <Link className="ms-icon" to="/cart">
            <span className={`ms-cart ${cartBump ? 'is-bumping' : ''}`}>
              <ShoppingCart size={21} />
              {count > 0 && <em>{count}</em>}
            </span>
            <span>Cart</span>
          </Link>
        </div>
      </div>

      <nav className="ms-nav" aria-label="Departments">
        {departments.map(({ label, to, items }) => (
          <div className="ms-nav__item" key={label}>
            <Link to={to || '/category/' + encodeURIComponent(items[0])}>{label}</Link>
            <div className="ms-nav__menu">
              <strong>{label}</strong>
              {items.map((c) => (
                <Link key={c} to={'/category/' + encodeURIComponent(c)}>
                  {c}
                </Link>
              ))}
              <Link className="ms-nav__all" to={to || '/category/' + encodeURIComponent(items[0])}>
                Explore all {label} →
              </Link>
            </div>
          </div>
        ))}
      </nav>
    </header>
  );
}
