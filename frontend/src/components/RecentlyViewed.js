import React, { useEffect, useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import ProductCard from './ProductCard';

const KEY = 'ms_recently_viewed';

export function recordRecentlyViewed(product) {
  if (!product || !product.id) return;
  try {
    const prev = JSON.parse(localStorage.getItem(KEY) || '[]');
    const compact = {
      id: product.id,
      name: product.name,
      price: product.price,
      original_price: product.original_price,
      discount: product.discount,
      rating: product.rating,
      reviews: product.reviews,
      images: product.images,
      free_delivery: product.free_delivery,
      sizes: product.sizes,
      colors: product.colors,
      category: product.category,
    };
    const next = [compact, ...prev.filter((p) => p.id !== product.id)].slice(0, 10);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

export default function RecentlyViewed({ excludeId = '' }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      setItems(saved.filter((p) => p.id !== excludeId));
    } catch {
      setItems([]);
    }
  }, [excludeId]);

  if (!items.length) return null;

  const clearHistory = () => {
    setItems([]);
    try {
      localStorage.removeItem(KEY);
    } catch {}
  };

  return (
    <section className="ms-trending" aria-label="Recently Viewed Products">
      <div className="ms-sec-head">
        <h2>
          <History size={20} style={{ color: '#9f2089' }} /> Recently Viewed
        </h2>
        <button type="button" className="ms-clear-btn" onClick={clearHistory} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Trash2 size={13} /> Clear History
        </button>
      </div>
      <div className="ms-trending__track">
        {items.map((p) => (
          <div className="ms-trending__slide" key={p.id}>
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
