import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryAPI } from '../services/api';

const CategoryPage = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    categoryAPI
      .getAll()
      .then((data) => {
        if (active) {
          setCategories(data.categories || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Failed to load categories.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="browse">
      <div className="browse-heading" style={{ marginBottom: 20 }}>
        <div>
          <Link to="/" className="ms-crumb">
            Home /
          </Link>
          <h1>All Categories</h1>
          <small>{loading ? 'Loading categories…' : `${categories.length} categories`}</small>
        </div>
      </div>

      {error && (
        <div className="ms-empty" role="alert">
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="ms-cat-grid" aria-busy="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <div className="ms-skel-card" key={i} style={{ flex: 'none' }}>
              <div className="ms-skel-img" />
              <div className="ms-skel-line w-80" />
            </div>
          ))}
        </div>
      ) : (
        <div className="ms-cat-grid">
          {categories.map((cat) => (
            <Link
              key={cat.id || cat.name}
              to={`/category/${encodeURIComponent(cat.name)}`}
              className="ms-cat-tile"
            >
              <div className="ms-cat-tile__img">
                <img src={cat.image} alt={cat.name} loading="lazy" />
              </div>
              <div className="ms-cat-tile__name">{cat.name}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

export default CategoryPage;
