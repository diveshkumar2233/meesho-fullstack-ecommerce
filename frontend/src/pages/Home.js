import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Banknote,
  Tag,
  ShieldCheck,
  Sparkles,
  Flame,
  Clock,
  ArrowRight,
} from 'lucide-react';
import Catalog from '../components/Catalog';
import ProductCard from '../components/ProductCard';
import BrandsSection from '../components/BrandsSection';
import RecentlyViewed from '../components/RecentlyViewed';
import './Storefront.css';

const API = process.env.REACT_APP_BACKEND_URL + '/api/catalog';

const CATEGORIES = [
  ['Sarees', 'Sarees'],
  ['Kurtis and suits', 'Kurtis & Suits'],
  ['Women Western', 'Western Wear'],
  ['Men', 'Men'],
  ['Kids', 'Kids'],
  ['Jewellery', 'Jewellery'],
  ['Shoes and footwear', 'Footwear'],
  ['Bags and accessories', 'Bags'],
  ['Beauty and personal care', 'Beauty'],
  ['Home and kitchen', 'Home & Kitchen'],
  ['Electronics', 'Electronics'],
  ['Grocery and daily essentials', 'Essentials'],
  ['Books and stationery', 'Books & Study'],
];

const HERO_SLIDES = [
  {
    id: 'ethnic',
    badge: 'Ethnic Festive Sale',
    title: 'Timeless Sarees & Festive Kurtis',
    subtitle: 'Handpicked silk sarees, anarkalis & ethnic sets starting at ₹299.',
    cta: 'Shop Ethnic Wear',
    to: '/category/Sarees',
    theme: 'ms-hero--ethnic',
    categories: ['Sarees', 'Kurtis and suits', 'Jewellery'],
  },
  {
    id: 'western-men',
    badge: "Everyday Western & Men's Wear",
    title: 'Fresh Styles for Every Day',
    subtitle: 'Upgrade your wardrobe with dresses, denim, shirts & casuals.',
    cta: 'Explore Fashion',
    to: '/category/Women%20Western',
    theme: 'ms-hero--fashion',
    categories: ['Women Western', 'Men', 'Shoes and footwear'],
  },
  {
    id: 'tech-home',
    badge: 'Electronics & Home Deals',
    title: 'Smart Gadgets & Kitchen Upgrades',
    subtitle: 'Top-rated audio, smartwatches, cookware & daily essentials.',
    cta: 'Shop Deals Now',
    to: '/category/Electronics',
    theme: 'ms-hero--tech',
    categories: ['Electronics', 'Home and kitchen', 'Bags and accessories'],
  },
  {
    id: 'brands-budget',
    badge: 'Brand & Budget Deals',
    title: '16 Demo Brands · Deals Under ₹499',
    subtitle: 'Explore curated storefront brands, watches, jewellery & everyday steals.',
    cta: 'Explore All Brands',
    to: '/brands',
    theme: 'ms-hero--brands',
    categories: ['Jewellery', 'Watches', 'Beauty and personal care'],
  },
];

const BUDGET_CARDS = [
  { label: 'Under ₹199', sub: 'Everyday Steals', to: '/search?max_price=199', accent: 'ms-budget--1' },
  { label: 'Under ₹299', sub: 'Best Value Picks', to: '/search?max_price=299', accent: 'ms-budget--2' },
  { label: 'Under ₹499', sub: 'Style Upgrades', to: '/search?max_price=499', accent: 'ms-budget--3' },
  { label: '50%+ Off', sub: 'Mega Savings', to: '/search?discount=50', accent: 'ms-budget--4' },
];

const MARQUEE_ITEMS = [
  'Festive Ethnic Deals: Up to 60% Off',
  'Free Delivery on 90%+ Catalog Picks',
  '7-Day Easy Demo Returns',
  'Cash on Delivery Available',
  '280+ Unique Real-Photo Products',
  'New Arrivals Added Across 13 Categories',
];

function useDealCountdown() {
  const [secs, setSecs] = useState(4 * 3600 + 27 * 60 + 42);
  useEffect(() => {
    const id = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 4 * 3600 + 27 * 60 + 42)), 1000);
    return () => clearInterval(id);
  }, []);
  const h = String(Math.floor(secs / 3600)).padStart(2, '0');
  const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${h}h : ${m}m : ${s}s`;
}

function Reveal({ children, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`ms-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

export default function Home() {
  const [tiles, setTiles] = useState({});
  const [trending, setTrending] = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [topRated, setTopRated] = useState([]);
  const [essentials, setEssentials] = useState([]);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(0);
  const trendingRef = useRef(null);
  const countdown = useDealCountdown();

  useEffect(() => {
    let active = true;
    Promise.all(
      CATEGORIES.map(([key]) =>
        fetch(`${API}?limit=1&category=${encodeURIComponent(key)}`)
          .then((r) => (r.ok ? r.json() : { products: [] }))
          .then((d) => [key, d.products?.[0]?.images?.[0] || ''])
          .catch(() => [key, ''])
      )
    ).then((pairs) => active && setTiles(Object.fromEntries(pairs)));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setTrendingLoading(true);
    fetch(`${API}?sort=popular&limit=12`)
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => {
        if (active) {
          setTrending(d.products || []);
          setTrendingLoading(false);
        }
      })
      .catch(() => active && setTrendingLoading(false));
    fetch(`${API}?sort=rating&limit=10`)
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => active && setTopRated(d.products || []))
      .catch(() => {});
    fetch(`${API}?category=${encodeURIComponent('Grocery and daily essentials')}&limit=8`)
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => active && setEssentials(d.products || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(id);
  }, [paused]);

  const activeSlide = HERO_SLIDES[slide];
  const slidePics = activeSlide.categories.map((c) => tiles[c]).filter(Boolean);

  function scrollTrending(dir) {
    if (!trendingRef.current) return;
    trendingRef.current.scrollBy({ left: dir * 340, behavior: 'smooth' });
  }

  return (
    <div className="shop ms-home">
      {/* Animated Offer Marquee */}
      <div className="ms-marquee" aria-label="Storefront highlights">
        <div className="ms-marquee__track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((text, idx) => (
            <span key={idx}>
              <Sparkles size={13} /> {text}
            </span>
          ))}
        </div>
      </div>

      {/* Auto-Playing Hero Carousel */}
      <section
        className={`ms-hero ${activeSlide.theme}`}
        aria-roledescription="carousel"
        aria-label="Featured promotions"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (Math.abs(dx) > 40) {
            setSlide((s) => (s + (dx < 0 ? 1 : HERO_SLIDES.length - 1)) % HERO_SLIDES.length);
          }
        }}
      >
        <div className="ms-hero__text" key={activeSlide.id}>
          <span className="ms-hero__pill">
            <Sparkles size={14} /> {activeSlide.badge}
          </span>
          <h1>{activeSlide.title}</h1>
          <p>{activeSlide.subtitle}</p>
          <div className="ms-hero__actions">
            <Link to={activeSlide.to} className="ms-hero__btn ms-shine">
              {activeSlide.cta} <ArrowRight size={17} />
            </Link>
            <a href="#catalog" className="ms-hero__ghost">
              Browse All
            </a>
          </div>
        </div>

        <div className="ms-hero__pics" aria-hidden="true">
          {slidePics.map((src, i) => (
            <img key={`${activeSlide.id}-${i}`} src={src} alt="" className={`ms-float-${i}`} />
          ))}
        </div>

        <button
          type="button"
          className="ms-hero__arrow ms-hero__arrow--prev"
          aria-label="Previous slide"
          onClick={() => setSlide((s) => (s + HERO_SLIDES.length - 1) % HERO_SLIDES.length)}
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="ms-hero__arrow ms-hero__arrow--next"
          aria-label="Next slide"
          onClick={() => setSlide((s) => (s + 1) % HERO_SLIDES.length)}
        >
          <ChevronRight size={20} />
        </button>

        <div className="ms-hero__dots" role="tablist" aria-label="Carousel slides">
          {HERO_SLIDES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === slide}
              aria-label={`Slide ${idx + 1}: ${item.badge}`}
              className={`${idx === slide ? 'is-active' : ''} ${paused ? 'is-paused' : ''}`}
              onClick={() => setSlide(idx)}
            />
          ))}
        </div>
      </section>

      {/* Trust Strip */}
      <Reveal>
        <div className="ms-trust" aria-label="Demo storefront highlights">
          <span>
            <RotateCcw size={18} />
            <b>7 Days</b> Easy Return
          </span>
          <span>
            <Banknote size={18} />
            <b>Cash</b> on Delivery
          </span>
          <span>
            <Tag size={18} />
            <b>Lowest</b> Prices
          </span>
          <span>
            <ShieldCheck size={18} />
            <b>Quality</b> Checked
          </span>
        </div>
      </Reveal>

      {/* Shop by Category */}
      <Reveal>
        <section className="ms-cats">
          <div className="ms-sec-head">
            <h2>Shop by Category</h2>
            <Link to="/categories" className="ms-sec-link">
              View All →
            </Link>
          </div>
          <nav aria-label="Shop by category">
            {CATEGORIES.map(([key, label]) => (
              <Link key={key} to={'/category/' + encodeURIComponent(key)}>
                <span className="ms-cats__img">
                  {tiles[key] ? (
                    <img src={tiles[key]} alt={label} loading="lazy" />
                  ) : (
                    <span className="ms-skel-circle" />
                  )}
                </span>
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </section>
      </Reveal>

      {/* Curated Style Banners (Top Categories to Choose From) */}
      <Reveal>
        <section className="ms-editorial" aria-label="Top styles to choose from">
          <div className="ms-sec-head">
            <h2>Top Styles to Choose From</h2>
            <span className="ms-sec-sub">Curated collections across fashion, jewellery &amp; living</span>
          </div>
          <div className="ms-editorial__grid">
            <Link to="/category/Kurtis%20and%20suits" className="ms-ed-card ms-ed-card--wide">
              {tiles['Kurtis and suits'] && <img src={tiles['Kurtis and suits']} alt="Women's Ethnic Store" loading="lazy" />}
              <div className="ms-ed-card__overlay">
                <span>FESTIVE WARDROBE</span>
                <h3>Women&apos;s Ethnic Store</h3>
                <em>Explore Sarees &amp; Kurtis →</em>
              </div>
            </Link>

            <Link to="/category/Men" className="ms-ed-card">
              {tiles['Men'] && <img src={tiles['Men']} alt="Men's Fashion" loading="lazy" />}
              <div className="ms-ed-card__overlay">
                <span>EVERYDAY BASICS</span>
                <h3>Men&apos;s Fashion</h3>
                <em>Shop Shirts &amp; Tees →</em>
              </div>
            </Link>

            <Link to="/category/Jewellery" className="ms-ed-card">
              {tiles['Jewellery'] && <img src={tiles['Jewellery']} alt="Jewellery & Accessories" loading="lazy" />}
              <div className="ms-ed-card__overlay">
                <span>SPARKLE &amp; SHINE</span>
                <h3>Jewellery Picks</h3>
                <em>Shop Accessories →</em>
              </div>
            </Link>
          </div>
        </section>
      </Reveal>

      {/* Brand Collections + Popular Brands Lavender Carousel */}
      <Reveal>
        <BrandsSection tiles={tiles} />
      </Reveal>

      {/* Budget Store with Live Countdown */}
      <Reveal>
        <section className="ms-budget" aria-label="Budget Store">
          <div className="ms-sec-head">
            <h2>Budget Store</h2>
            <span className="ms-countdown" aria-label="Daily deals countdown">
              <Clock size={14} /> Daily Deals refresh in <strong>{countdown}</strong>
            </span>
          </div>
          <div className="ms-budget__grid">
            {BUDGET_CARDS.map((b) => (
              <Link key={b.label} to={b.to} className={`ms-budget__card ms-shine ${b.accent}`}>
                <strong>{b.label}</strong>
                <span>{b.sub}</span>
                <em>Shop Now →</em>
              </Link>
            ))}
          </div>
        </section>
      </Reveal>

      {/* Trending Now & Top Rated Deals */}
      <Reveal>
        <section className="ms-trending" aria-label="Trending Now and Top Rated Deals">
          <div className="ms-sec-head">
            <h2>
              <Flame size={22} className="ms-flame" /> Trending Now &amp; Top Rated Deals
            </h2>
            <div className="ms-trending__ctrls">
              <button type="button" aria-label="Scroll left" onClick={() => scrollTrending(-1)}>
                <ChevronLeft size={18} />
              </button>
              <button type="button" aria-label="Scroll right" onClick={() => scrollTrending(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="ms-trending__track" ref={trendingRef}>
            {trendingLoading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div className="ms-skel-card" key={i} aria-hidden="true">
                    <div className="ms-skel-img" />
                    <div className="ms-skel-line w-80" />
                    <div className="ms-skel-line w-55" />
                    <div className="ms-skel-line w-40" />
                  </div>
                ))
              : trending.map((p) => (
                  <div className="ms-trending__slide" key={p.id}>
                    <ProductCard product={p} />
                  </div>
                ))}
          </div>
        </section>
      </Reveal>

      {/* Top Rated Picks */}
      {topRated.length > 0 && (
        <Reveal>
          <section className="ms-trending" aria-label="Top Rated Picks">
            <div className="ms-sec-head">
              <h2>Top Rated Picks</h2>
              <Link to="/search?sort=rating" className="ms-sec-link">
                View All →
              </Link>
            </div>
            <div className="ms-trending__track">
              {topRated.map((p) => (
                <div className="ms-trending__slide" key={p.id}>
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* Daily Essentials */}
      {essentials.length > 0 && (
        <Reveal>
          <section className="ms-trending" aria-label="Daily Essentials">
            <div className="ms-sec-head">
              <h2>Daily Essentials &amp; Pantry</h2>
              <Link to="/category/Grocery%20and%20daily%20essentials" className="ms-sec-link">
                Shop Essentials →
              </Link>
            </div>
            <div className="ms-trending__track">
              {essentials.map((p) => (
                <div className="ms-trending__slide" key={p.id}>
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* Recently Viewed (auto-appears once user views any product) */}
      <RecentlyViewed />

      {/* Products For You */}
      <Catalog embedded />
    </div>
  );
}
