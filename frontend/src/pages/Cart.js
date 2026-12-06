import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Trash2, Plus, Minus, ShoppingBag, Tag, ShieldCheck, TicketPercent, X, CheckCircle2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL + '/api';
const formatINR = (n) => Number(n || 0).toLocaleString('en-IN');

const Cart = () => {
  const navigate = useNavigate();
  const { cart, removeFromCart, updateQuantity, getCartTotal, clearCart, basketLoading } = useCart();

  const [coupons, setCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, discount_amount }
  const [couponError, setCouponError] = useState('');
  const [applying, setApplying] = useState(false);

  const subtotal = getCartTotal();

  useEffect(() => {
    axios
      .get(`${API}/coupons`)
      .then((r) => setCoupons(Array.isArray(r.data) ? r.data : []))
      .catch(() => setCoupons([]));
  }, []);

  // Re-validate applied coupon when subtotal changes
  useEffect(() => {
    if (!appliedCoupon || subtotal <= 0) return;
    axios
      .post(`${API}/coupons/validate`, { code: appliedCoupon.code, cart_total: subtotal })
      .then((r) => {
        if (r.data?.is_valid) {
          setAppliedCoupon({ code: appliedCoupon.code, discount_amount: Number(r.data.discount_amount || 0) });
        } else {
          setAppliedCoupon(null);
        }
      })
      .catch(() => {});
  }, [subtotal]);

  const applyCoupon = async (codeToApply) => {
    const code = (codeToApply || couponInput).trim().toUpperCase();
    if (!code) return;
    setApplying(true);
    setCouponError('');
    try {
      const r = await axios.post(`${API}/coupons/validate`, { code, cart_total: subtotal });
      if (r.data?.is_valid) {
        const disc = Math.round(Number(r.data.discount_amount || 0));
        setAppliedCoupon({ code, discount_amount: disc });
        setCouponInput(code);
        toast({ title: `Coupon ${code} Applied!`, description: `You saved an extra ₹${formatINR(disc)}.` });
      } else {
        setCouponError(r.data?.message || 'Coupon is not valid for this cart.');
      }
    } catch {
      setCouponError('Could not validate coupon right now.');
    } finally {
      setApplying(false);
    }
  };

  if (basketLoading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="ms-skel-line w-40" style={{ height: 28, marginBottom: 20 }} />
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="ms-skel-card" style={{ display: 'flex', gap: 16, padding: 16 }}>
                  <div className="ms-skel-img" style={{ width: 96, height: 96, flexShrink: 0, borderRadius: 8 }} />
                  <div style={{ flex: 1 }}>
                    <div className="ms-skel-line w-80" />
                    <div className="ms-skel-line w-55" />
                    <div className="ms-skel-line w-40" />
                  </div>
                </div>
              ))}
            </div>
            <div className="ms-skel-card" style={{ padding: 20, height: 220 }} />
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 py-16">
        <div className="container mx-auto px-4 text-center">
          <ShoppingBag className="w-24 h-24 mx-auto text-gray-300 mb-4" />
          <h2 className="text-2xl font-bold mb-2">Your cart is empty</h2>
          <p className="text-gray-600 mb-6">Add products to get started</p>
          <Button
            onClick={() => navigate('/')}
            style={{ background: '#9f2089' }}
            className="hover:opacity-90 text-white"
          >
            Continue Shopping
          </Button>
        </div>
      </div>
    );
  }

  const totalMrp = cart.reduce((sum, item) => {
    const mrp = item.original_price || item.originalPrice || item.price;
    return sum + Number(mrp) * item.quantity;
  }, 0);
  const productDiscount = Math.max(0, totalMrp - subtotal);
  const couponDiscount = appliedCoupon ? Math.min(subtotal, Math.round(appliedCoupon.discount_amount)) : 0;
  const finalTotal = Math.max(0, subtotal - couponDiscount);
  const totalSavings = productDiscount + couponDiscount;
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-gray-50 py-8 pb-24">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Shopping Cart <span className="text-base font-medium text-gray-500">({totalItems} items)</span>
          </h1>
          <Button variant="outline" onClick={clearCart} className="text-red-600 border-red-200 hover:bg-red-50">
            Clear Cart
          </Button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Cart Items */}
          <div className="md:col-span-2 space-y-4">
            {cart.map((item) => {
              const mrp = item.original_price || item.originalPrice || 0;
              const discount =
                item.discount || (mrp > item.price ? Math.round(((mrp - item.price) / mrp) * 100) : 0);
              return (
                <Card key={`${item.id}-${item.selectedSize}-${item.selectedColor}`} className="p-4 bg-white">
                  <div className="flex gap-4">
                    <img
                      src={item.images?.[0] || item.image}
                      alt={item.name}
                      className="w-24 h-24 object-cover rounded-lg cursor-pointer border border-gray-100 flex-shrink-0"
                      onClick={() => navigate(`/product/${encodeURIComponent(item.id)}`)}
                    />
                    <div className="flex-1 min-w-0">
                      <h3
                        className="font-semibold text-gray-900 mb-1 cursor-pointer hover:text-[#9f2089] truncate"
                        onClick={() => navigate(`/product/${encodeURIComponent(item.id)}`)}
                      >
                        {item.name}
                      </h3>

                      <div className="flex flex-wrap gap-2 mb-2">
                        {item.selectedSize && (
                          <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                            Size: {item.selectedSize}
                          </span>
                        )}
                        {item.selectedColor && (
                          <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                            Colour: {item.selectedColor}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline flex-wrap gap-2">
                        <span className="text-lg font-bold text-gray-900">₹{formatINR(item.price)}</span>
                        {mrp > item.price && (
                          <span className="text-sm text-gray-400 line-through">₹{formatINR(mrp)}</span>
                        )}
                        {discount > 0 && (
                          <span className="text-xs font-semibold text-emerald-700">{discount}% off</span>
                        )}
                      </div>

                      <p className="text-xs text-gray-500 mt-1">
                        Item total: <strong className="text-gray-800">₹{formatINR(item.price * item.quantity)}</strong>
                      </p>
                    </div>

                    <div className="flex flex-col justify-between items-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeFromCart(item.id, item.selectedSize, item.selectedColor)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>

                      <div className="flex items-center gap-1.5 border rounded-lg p-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            updateQuantity(
                              item.id,
                              Math.max(1, item.quantity - 1),
                              item.selectedSize,
                              item.selectedColor
                            )
                          }
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </Button>
                        <span className="w-7 text-center text-sm font-semibold">{item.quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="Increase quantity"
                          onClick={() =>
                            updateQuantity(
                              item.id,
                              item.quantity + 1,
                              item.selectedSize,
                              item.selectedColor
                            )
                          }
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Right Column: Interactive Coupons + Price Details */}
          <div className="space-y-4">
            {/* Apply Coupon Card */}
            <Card className="p-5 bg-white">
              <div className="flex items-center gap-2 mb-3">
                <TicketPercent className="w-5 h-5 text-[#9f2089]" />
                <h2 className="text-base font-bold text-gray-900">Apply Coupon</h2>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. WELCOME10)"
                  aria-label="Coupon code"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:border-[#9f2089]"
                />
                <Button
                  type="button"
                  disabled={applying || !couponInput.trim()}
                  onClick={() => applyCoupon()}
                  style={{ background: '#9f2089' }}
                  className="text-white text-sm px-4"
                >
                  {applying ? '...' : 'Apply'}
                </Button>
              </div>

              {couponError && <p className="text-xs text-red-600 mt-2">{couponError}</p>}

              {appliedCoupon && (
                <div className="mt-3 flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-800">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    {appliedCoupon.code} applied (-₹{formatINR(couponDiscount)})
                  </span>
                  <button
                    type="button"
                    aria-label="Remove coupon"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {coupons.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-xs font-semibold text-gray-500 mb-2">Available Offers:</p>
                  <div className="space-y-2">
                    {coupons.map((c) => {
                      const isApplied = appliedCoupon?.code === c.code;
                      return (
                        <div
                          key={c.code}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-dashed border-purple-200 bg-purple-50/40"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#9f2089] tracking-wide">{c.code}</span>
                            <p className="text-[11px] text-gray-600 truncate">{c.description}</p>
                          </div>
                          <button
                            type="button"
                            disabled={isApplied}
                            onClick={() => applyCoupon(c.code)}
                            className="text-xs font-bold px-2.5 py-1 rounded bg-white border border-[#9f2089] text-[#9f2089] hover:bg-[#9f2089] hover:text-white disabled:opacity-50"
                          >
                            {isApplied ? 'Applied' : 'Tap'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>

            {/* Price Details */}
            <Card className="p-6 sticky top-24 bg-white">
              <h2 className="text-lg font-bold mb-4 text-gray-900">Price Details ({totalItems} Items)</h2>
              <div className="space-y-3 mb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Product Price</span>
                  <span className="font-medium">₹{formatINR(totalMrp)}</span>
                </div>
                {productDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Product Discounts</span>
                    <span className="font-semibold">- ₹{formatINR(productDiscount)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon.code})</span>
                    <span className="font-semibold">- ₹{formatINR(couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Delivery Charges</span>
                  <span className="font-semibold text-emerald-700">FREE</span>
                </div>
                <div className="border-t pt-3 flex justify-between text-base">
                  <span className="font-bold text-gray-900">Order Total</span>
                  <span className="font-bold text-[#9f2089]">₹{formatINR(finalTotal)}</span>
                </div>
              </div>

              {totalSavings > 0 && (
                <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 text-xs font-semibold px-3 py-2 rounded-lg mb-4">
                  <Tag className="w-4 h-4 flex-shrink-0" />
                  <span>Yay! Your total discount is ₹{formatINR(totalSavings)}</span>
                </div>
              )}

              <Button
                className="w-full text-white font-semibold"
                style={{ background: '#9f2089' }}
                onClick={() => navigate('/checkout')}
              >
                Proceed to Checkout
              </Button>
              <Button variant="outline" className="w-full mt-3" onClick={() => navigate('/')}>
                Continue Shopping
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500 mt-4">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9f2089]" />
                Safe Demo Checkout · Independent Portfolio Storefront
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
