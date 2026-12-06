import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="ms-footer">
      <div className="ms-footer__grid">
        <div className="ms-footer__brand">
          <h3>meesho</h3>
          <p>
            A modern full-stack e-commerce storefront built with React, FastAPI, and MySQL.
            Designed as an educational &amp; portfolio demonstration inspired by Indian social commerce.
          </p>
          <span className="ms-footer__badge">Independent Portfolio Project · Not affiliated with Meesho</span>
        </div>

        <div>
          <h4>Shop Categories</h4>
          <ul>
            <li><Link to="/category/Sarees">Women Ethnic &amp; Sarees</Link></li>
            <li><Link to="/category/Women%20Western">Women Western</Link></li>
            <li><Link to="/category/Men">Men</Link></li>
            <li><Link to="/category/Kids">Kids</Link></li>
            <li><Link to="/category/Jewellery">Jewellery</Link></li>
            <li><Link to="/category/Electronics">Electronics</Link></li>
            <li><Link to="/category/Home%20and%20kitchen">Home &amp; Kitchen</Link></li>
          </ul>
        </div>

        <div>
          <h4>Useful Links</h4>
          <ul>
            <li><Link to="/info/about">About This Project</Link></li>
            <li><Link to="/info/privacy">Privacy Policy</Link></li>
            <li><Link to="/info/terms">Terms &amp; Conditions</Link></li>
            <li><Link to="/info/returns">Return Policy (Demo)</Link></li>
            <li><Link to="/info/shipping">Shipping Information</Link></li>
            <li><Link to="/info/credits">Image Credits &amp; Licences</Link></li>
          </ul>
        </div>

        <div>
          <h4>Support</h4>
          <ul>
            <li><Link to="/help">Help Centre &amp; FAQs</Link></li>
            <li><Link to="/orders">Order Tracking</Link></li>
            <li><Link to="/supplier">Become a Supplier</Link></li>
            <li><Link to="/account">My Account</Link></li>
            <li><Link to="/wishlist">Saved Wishlist</Link></li>
          </ul>
        </div>
      </div>

      <div className="ms-footer__bottom">
        <span>© {new Date().getFullYear()} Independent E-Commerce Portfolio Demo. All orders are local/sandbox demonstrations.</span>
        <span>Photography via Unsplash &amp; Pexels royalty-free licences.</span>
      </div>
    </footer>
  );
}
