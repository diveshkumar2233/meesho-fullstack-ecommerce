import React from 'react';
import { Link } from 'react-router-dom';
export default function PaymentPage() {
  return <main className="mx-auto max-w-lg p-8"><h1>Online payments unavailable</h1><p>This portfolio store supports demo cash-on-delivery orders.</p><Link to="/checkout">Return to checkout</Link></main>;
}
