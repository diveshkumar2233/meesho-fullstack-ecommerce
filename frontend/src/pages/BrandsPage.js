import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogoCard } from '../components/BrandsSection';

const API = process.env.REACT_APP_BACKEND_URL + '/api/catalog/brands';

export default function BrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(API)
      .then((r) => (r.ok ? r.json() : { brands: [] }))
      .then((d) => {
        if (active) {
          setBrands(d.brands || []);
          setLoading(false);
        }
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="browse">
      <div className="browse-heading" style={{ marginBottom: 22 }}>
        <div>
          <Link to="/" className="ms-crumb">
            Home /
          </Link>
          <h1>All Storefront Brands</h1>
          <small>
            {loading ? 'Loading brands…' : `Discover your favourite brands and collections (${brands.length} demo brands)`}
          </small>
        </div>
      </div>

      {loading ? (
        <div className="ms-brands-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="ms-skel-card" style={{ height: 210, flex: 'none' }} />
          ))}
        </div>
      ) : (
        <div className="ms-brands-grid">
          {brands.map((b) => (
            <BrandLogoCard key={b.id || b.name} brand={b} pageMode />
          ))}
        </div>
      )}
    </section>
  );
}
