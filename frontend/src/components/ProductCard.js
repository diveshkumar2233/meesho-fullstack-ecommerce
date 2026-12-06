import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';
import './ProductCard.css';

const formatINR = (n) => Number(n || 0).toLocaleString('en-IN');

const ProductCard = ({ product }) => {
  const navigate = useNavigate();
  const { addToWishlist, isInWishlist, removeFromWishlist } = useCart();

  const handleWishlistClick = (e) => {
    e.stopPropagation();
    if (isInWishlist(product.id)) removeFromWishlist(product.id);
    else addToWishlist(product);
  };

  // Handle both API and mock data structures
  const name = product.name || product.title || 'Unknown Product';
  const price = product.price || product.currentPrice || 0;
  const originalPrice = product.original_price || product.originalPrice;
  const discount =
    product.discount ||
    (originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);
  const rating = Number(product.rating || 0);
  const reviews = product.reviews || product.reviewCount || 0;
  const image = (product.images && product.images[0]) || product.image || product.imageUrl;
  const freeDelivery =
    product.free_delivery !== undefined ? product.free_delivery : product.freeDelivery || false;
  const wished = isInWishlist(product.id);

  return (
    <div
      className="ms-card"
      role="link"
      tabIndex={0}
      onClick={() => navigate(`/product/${encodeURIComponent(product.id || name)}`)}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/product/${encodeURIComponent(product.id || name)}`)}
    >
      <div className="ms-card__img">
        <img src={image} alt={name} loading="lazy" />
        <button
          type="button"
          className={`ms-card__wish ${wished ? 'is-active' : ''}`}
          aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
          onClick={handleWishlistClick}
        >
          <Heart size={16} />
        </button>
      </div>

      <div className="ms-card__body">
        <p className="ms-card__title" title={name}>{name}</p>

        <div className="ms-card__price">
          <h5>₹{formatINR(price)}</h5>
          {originalPrice > price && <span className="ms-card__mrp">₹{formatINR(originalPrice)}</span>}
          {discount > 0 && <span className="ms-card__off">{discount}% off</span>}
        </div>

        {freeDelivery ? (
          <span className="ms-card__delivery">Free Delivery</span>
        ) : (
          <span className="ms-card__delivery ms-card__delivery--placeholder" aria-hidden="true">&nbsp;</span>
        )}

        {rating > 0 && (
          <div className="ms-card__rating">
            <span className={`ms-card__badge ${rating < 3 ? 'is-low' : rating < 4 ? 'is-mid' : ''}`}>
              {rating.toFixed(1)}
              <Star size={10} />
            </span>
            <span className="ms-card__reviews">{formatINR(reviews)} Reviews</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
