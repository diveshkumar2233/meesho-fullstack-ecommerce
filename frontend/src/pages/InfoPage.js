import React from 'react';
import { Link, useParams } from 'react-router-dom';

const CONTENT = {
  about: {
    title: 'About This Independent Portfolio Project',
    body: [
      'This full-stack e-commerce storefront is an independent portfolio and educational project built with React, FastAPI, and MySQL.',
      'It demonstrates real-world shopping workflows including category-aware smart facets, search suggestions, persistent cart and wishlist, JWT authentication, order placement, and seller management.',
      'This site is NOT affiliated with, endorsed by, or connected to the official Meesho company.',
    ],
  },
  privacy: {
    title: 'Privacy Policy (Demo)',
    body: [
      'Account credentials registered in this demo environment are stored securely with bcrypt password hashing and stateless JWT authentication.',
      'No real payment card or banking details are collected or transmitted. All transactions are sandbox demonstrations.',
    ],
  },
  terms: {
    title: 'Terms & Conditions (Demo)',
    body: [
      'All product listings, prices, discounts, and order statuses shown on this platform are for demonstration and educational testing purposes only.',
      'No commercial goods are sold or shipped through this portfolio deployment.',
    ],
  },
  returns: {
    title: '7-Day Easy Return Policy (Demo)',
    body: [
      'Within this demo storefront, placed orders can be reviewed in the My Orders dashboard and tested through the simulated return/cancellation workflow.',
    ],
  },
  shipping: {
    title: 'Shipping Information (Demo)',
    body: [
      'Standard demo delivery timelines (4–7 business days) and Free Delivery indicators are modelled in the backend catalog to demonstrate realistic e-commerce checkout calculations.',
    ],
  },
  credits: {
    title: 'Image Credits & Licences',
    body: [
      'All product photography used across this storefront is sourced from royalty-free photography libraries — Unsplash (https://unsplash.com/license) and Pexels (https://www.pexels.com/license/) — along with bundled local catalog images.',
      'A complete product-level photo manifest is maintained in the project repository at docs/PHOTO_MANIFEST.json.',
    ],
  },
};

export default function InfoPage() {
  const { slug } = useParams();
  const page = CONTENT[slug] || CONTENT.about;

  return (
    <div className="ms-info-page">
      <div className="ms-info-card">
        <Link to="/" className="ms-crumb">
          ← Back to Storefront
        </Link>
        <h1>{page.title}</h1>
        {page.body.map((para, idx) => (
          <p key={idx} style={{ marginBottom: 12 }}>
            {para}
          </p>
        ))}
      </div>
    </div>
  );
}
