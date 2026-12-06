import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, BadgeCheck } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL + '/api/catalog';

// Exact 10 brand-category cards matching the purple-strip screenshot aesthetic
const BRAND_CATEGORY_CARDS = [
  { label: 'Personal Care', category: 'Beauty and personal care' },
  { label: 'Electronics', category: 'Electronics' },
  { label: 'Makeup', category: 'Beauty & Health' },
  { label: "Men's Fashion", category: 'Men' },
  { label: 'Bags', category: 'Bags and accessories' },
  { label: 'Footwear', category: 'Shoes and footwear' },
  { label: 'Watches', category: 'Watches' },
  { label: 'Jewellery', category: 'Jewellery' },
  { label: 'Ethnic Wear', category: 'Sarees' },
  { label: 'Home Essentials', category: 'Home and kitchen' },
];

// Styled original wordmark palettes for each demonstration brand
const BRAND_STYLES = {
  'Kora Studio': { color: '#6b21a8', font: 'Georgia, serif', style: 'italic', tag: 'ETHNIC STUDIO' },
  'Shree Creations': { color: '#9f2089', font: 'Inter, sans-serif', weight: 800, tag: 'FESTIVE WEAR' },
  'Aarav Enterprises': { color: '#1d4ed8', font: 'Inter, sans-serif', weight: 800, tag: 'DAILY VALUE' },
  StyleKart: { color: '#e11d48', font: 'Georgia, serif', style: 'italic', weight: 800, tag: 'TREND EDIT' },
  'Meera Textiles': { color: '#0f766e', font: 'Georgia, serif', weight: 700, tag: 'HANDLOOM' },
  'Urban Bazaar': { color: '#ea580c', font: 'Inter, sans-serif', weight: 900, tag: 'LIFESTYLE' },
  'Krishna Collections': { color: '#7c2d12', font: 'Georgia, serif', weight: 700, tag: 'HERITAGE' },
  'Fab Deals India': { color: '#be185d', font: 'Inter, sans-serif', weight: 800, tag: 'BEST PICKS' },
  'Indigo House': { color: '#1e3a8a', font: 'Inter, sans-serif', weight: 800, tag: 'DENIM & MEN' },
  'Nila Atelier': { color: '#4338ca', font: 'Georgia, serif', style: 'italic', tag: 'JEWELLERY' },
  'Saffron Lane': { color: '#b45309', font: 'Georgia, serif', weight: 700, tag: 'ARTISAN' },
  'Mogra Works': { color: '#15803d', font: 'Inter, sans-serif', weight: 700, tag: 'BOTANICALS' },
  'Tara Craft': { color: '#9333ea', font: 'Georgia, serif', weight: 700, tag: 'CRAFTED' },
  'Veda Botanics': { color: '#047857', font: 'Inter, sans-serif', weight: 800, tag: 'CARE & WELLNESS' },
  'NovaTech Audio': { color: '#111827', font: 'Inter, sans-serif', weight: 900, tag: 'TECH & AUDIO' },
  'Aura Living': { color: '#6d28d9', font: 'Georgia, serif', weight: 700, tag: 'HOME & LIVING' },
};

export function BrandWordmark({ name }) {
  const s = BRAND_STYLES[name] || { color: '#570d48', font: 'Inter, sans-serif', weight: 800, tag: 'DEMO BRAND' };
  return (
    <div className="ms-brand-mark">
      <span
        style={{
          color: s.color,
          fontFamily: s.font,
          fontStyle: s.style || 'normal',
          fontWeight: s.weight || 700,
        }}
      >
        {name}
      </span>
      <small>{s.tag}</small>
    </div>
  );
}

export default function BrandsSection({ tiles = {} }) {
  const [brands, setBrands] = useState([]);
  const [extraTiles, setExtraTiles] = useState({});
  const catTrackRef = useRef(null);
  const brandTrackRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch(`${API}/brands`)
      .then((r) => (r.ok ? r.json() : { brands: [] }))
      .then((d) => active && setBrands(d.brands || []))
      .catch(() => active && setBrands([]));

    // Fetch images for categories not already in tiles
    const missing = BRAND_CATEGORY_CARDS.map((c) => c.category).filter((c) => !tiles[c]);
    if (missing.length) {
      Promise.all(
        missing.map((cat) =>
          fetch(`${API}?limit=1&category=${encodeURIComponent(cat)}`)
            .then((r) => (r.ok ? r.json() : { products: [] }))
            .then((d) => [cat, d.products?.[0]?.images?.[0] || ''])
            .catch(() => [cat, ''])
        )
      ).then((pairs) => active && setExtraTiles(Object.fromEntries(pairs)));
    }
    return () => {
      active = false;
    };
  }, []);

  const scrollRow = (ref, dir) => {
    if (ref.current) ref.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <>
      {/* 1. Original / Featured Brand Collections (Purple-strip category cards) */}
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
          {BRAND_CATEGORY_CARDS.map(({ label, category }) => {
            const img = tiles[category] || extraTiles[category];
            return (
              <Link
                key={label}
                to={`/category/${encodeURIComponent(category)}`}
                className="ms-bcat-card"
              >
                <div className="ms-bcat-card__img">
                  {img ? <img src={img} alt={label} loading="lazy" /> : <span className="ms-skel-img" />}
                </div>
                <div className="ms-bcat-card__strip">{label}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. Popular Brands Carousel (Soft lavender strip with wide white brand cards) */}
      <section className="ms-pop-brands" aria-label="Popular Brands">
        <div className="ms-pop-brands__head">
          <div>
            <h2>Popular Demo Brands</h2>
            <small>Original demonstration storefront brands backed by live MySQL catalog</small>
          </div>
          <div className="ms-trending__ctrls">
            <Link to="/brands" className="ms-sec-link" style={{ marginRight: 8 }}>
              View All ({brands.length}) →
            </Link>
            <button type="button" aria-label="Scroll brands left" onClick={() => scrollRow(brandTrackRef, -1)}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Scroll brands right" onClick={() => scrollRow(brandTrackRef, 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="ms-pop-brands__strip">
          <div className="ms-pop-brands__track" ref={brandTrackRef}>
            {brands.map((b) => (
              <Link
                key={b.name}
                to={`/search?brand=${encodeURIComponent(b.name)}`}
                className="ms-brand-card"
                aria-label={`${b.name} (${b.count} products)`}
              >
                <BrandWordmark name={b.name} />
                <span className="ms-brand-card__count">{b.count} products</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
