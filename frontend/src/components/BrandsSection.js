import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, BadgeCheck } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL + '/api/catalog';

const BRAND_CATEGORY_CARDS = [
  { label: 'Personal Care', category: 'Beauty and personal care', tileKey: 'Beauty and personal care' },
  { label: 'Electronics', category: 'Electronics', tileKey: 'Electronics' },
  { label: 'Makeup & Skincare', category: 'Beauty and personal care', tileKey: 'Makeup' },
  { label: "Men's Fashion", category: 'Men', tileKey: 'Men' },
  { label: 'Bags', category: 'Bags and accessories', tileKey: 'Bags and accessories' },
  { label: 'Footwear', category: 'Shoes and footwear', tileKey: 'Shoes and footwear' },
  { label: 'Watches', category: 'Watches', tileKey: 'Watches' },
  { label: 'Jewellery', category: 'Jewellery', tileKey: 'Jewellery' },
  { label: 'Ethnic Wear', category: 'Sarees', tileKey: 'Sarees' },
  { label: 'Home Essentials', category: 'Home and kitchen', tileKey: 'Home and kitchen' },
];

const BRAND_ACCENTS = {
  'Urban Bazaar': { color: '#ea580c', tag: 'LIFESTYLE & DAILY' },
  'Aarav Enterprises': { color: '#1d4ed8', tag: 'ESSENTIALS & VALUE' },
  'Shree Creations': { color: '#9f2089', tag: 'ETHNIC & FESTIVE' },
  'Fab Deals India': { color: '#db2777', tag: 'TRENDING DEALS' },
  'Meera Textiles': { color: '#0f766e', tag: 'HANDLOOM & ETHNIC' },
  'Aura Living': { color: '#6d28d9', tag: 'HOME & WELLNESS' },
  'Kora Studio': { color: '#6b21a8', tag: 'DESIGNER STUDIO' },
  'Tara Craft': { color: '#9333ea', tag: 'ARTISAN CRAFT' },
  'NovaTech Audio': { color: '#0f172a', tag: 'TECH & AUDIO' },
  'Indigo House': { color: '#1e3a8a', tag: 'MENSWEAR & DENIM' },
  'Mogra Works': { color: '#15803d', tag: 'HOME & BOTANICALS' },
  'Nila Atelier': { color: '#4338ca', tag: 'FINE JEWELLERY' },
  'Saffron Lane': { color: '#d97706', tag: 'HERITAGE PICKS' },
  StyleKart: { color: '#e11d48', tag: 'FASHION EDIT' },
  'Veda Botanics': { color: '#047857', tag: 'CARE & WELLNESS' },
  'Krishna Collections': { color: '#7c2d12', tag: 'FESTIVE HERITAGE' },
};

const toSlug = (name = '') =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function BrandLogoCard({ brand, pageMode = false }) {
  const accent = BRAND_ACCENTS[brand.name] || { color: '#570d48', tag: brand.category || 'STOREFRONT' };
  const slug = brand.slug || toSlug(brand.name);
  const logoSrc = brand.logo_url || `/assets/brands/${slug}.svg`;

  return (
    <Link
      to={`/search?brand=${encodeURIComponent(brand.name)}`}
      className={`ms-brand-card ${pageMode ? 'ms-brand-card--page' : ''}`}
      aria-label={`${brand.name} — ${brand.count} products`}
    >
      <div className="ms-brand-card__logo">
        <img src={logoSrc} alt={`${brand.name} logo`} width={80} height={80} loading="lazy" />
      </div>
      <strong className="ms-brand-card__name" style={{ color: accent.color }}>
        {brand.name}
      </strong>
      <small className="ms-brand-card__cat">{accent.tag}</small>
      <span className="ms-brand-card__count">
        {brand.count} {brand.count === 1 ? 'product' : 'products'}
      </span>
    </Link>
  );
}

export default function BrandsSection({ tiles = {}, initialBrands = null }) {
  const [brands, setBrands] = useState(initialBrands || []);
  const [direction, setDirection] = useState('rtl'); // 'rtl' | 'ltr'
  const [manualPaused, setManualPaused] = useState(false);
  const catTrackRef = useRef(null);
  const brandViewportRef = useRef(null);
  const resumeTimerRef = useRef(null);

  useEffect(() => {
    if (initialBrands && initialBrands.length > 0) {
      setBrands(initialBrands);
      return;
    }
    let active = true;
    fetch(`${API}/brands`)
      .then((r) => (r.ok ? r.json() : { brands: [] }))
      .then((d) => active && setBrands(d.brands || []))
      .catch(() => active && setBrands([]));
    return () => {
      active = false;
    };
  }, [initialBrands]);

  useEffect(() => () => clearTimeout(resumeTimerRef.current), []);

  const pauseBriefly = () => {
    setManualPaused(true);
    clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => setManualPaused(false), 2600);
  };

  const scrollRow = (ref, dir) => {
    if (ref.current) ref.current.scrollBy({ left: dir * 300, behavior: 'smooth' });
  };

  const stepBrands = (dir) => {
    setDirection(dir > 0 ? 'rtl' : 'ltr');
    pauseBriefly();
    scrollRow(brandViewportRef, dir);
  };

  // Duplicate brands for seamless infinite horizontal carousel loop
  const loopBrands = brands.length > 0 ? [...brands, ...brands] : [];

  return (
    <>
      {/* 1. Featured Brand Collections (Purple-strip category cards) */}
      <section className="ms-brand-cats" aria-label="Featured Brand Collections">
        <div className="ms-sec-head">
          <h2>
            Featured Brand Collections <BadgeCheck size={21} className="ms-verified-icon" />
          </h2>
          <div className="ms-trending__ctrls">
            <Link to="/brands" className="ms-sec-link" style={{ marginRight: 8 }}>
              View All Brands →
            </Link>
            <button type="button" aria-label="Scroll collections left" onClick={() => scrollRow(catTrackRef, -1)}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Scroll collections right" onClick={() => scrollRow(catTrackRef, 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="ms-brand-cats__track" ref={catTrackRef}>
          {BRAND_CATEGORY_CARDS.map(({ label, category, tileKey }) => {
            const img = tiles[tileKey] || tiles[category];
            return (
              <Link key={label} to={`/category/${encodeURIComponent(category)}`} className="ms-bcat-card">
                <div className="ms-bcat-card__img">
                  {img ? <img src={img} alt={label} loading="lazy" /> : <span className="ms-skel-img" />}
                </div>
                <div className="ms-bcat-card__strip">{label}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. Popular Brands Animated Infinite Logo Carousel */}
      <section className="ms-pop-brands" aria-label="Popular Brands">
        <div className="ms-pop-brands__head">
          <div>
            <div className="ms-pop-brands__title-row">
              <h2>Popular Brands</h2>
              <span className="ms-demo-pill">Demo Brands</span>
            </div>
            <small>Discover your favourite brands and collections.</small>
          </div>
          <div className="ms-trending__ctrls">
            <Link to="/brands" className="ms-sec-link" style={{ marginRight: 8 }}>
              View All ({brands.length}) →
            </Link>
            <button
              type="button"
              aria-label="Scroll brands left"
              onClick={() => stepBrands(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Scroll brands right"
              onClick={() => stepBrands(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div
          className={`ms-pop-brands__strip ${manualPaused ? 'is-manual-paused' : ''}`}
          onTouchStart={() => setManualPaused(true)}
          onTouchEnd={pauseBriefly}
        >
          <div className="ms-pop-brands__viewport" ref={brandViewportRef}>
            <div className={`ms-pop-brands__marquee is-${direction}`}>
              {loopBrands.map((b, idx) => (
                <BrandLogoCard key={`${b.id || b.name}-${idx}`} brand={b} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
