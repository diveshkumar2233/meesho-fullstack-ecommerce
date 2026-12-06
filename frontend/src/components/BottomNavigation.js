import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, Heart, ShoppingCart, User } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function BottomNav() {
  const location = useLocation();
  const { getCartCount } = useCart();
  const { user } = useAuth();
  const count = getCartCount();
  const isActive = (path) => location.pathname === path;

  const tabs = [
    { to: '/', label: 'Home', Icon: Home },
    { to: '/categories', label: 'Categories', Icon: LayoutGrid },
    { to: '/wishlist', label: 'Wishlist', Icon: Heart },
    { to: '/cart', label: 'Cart', Icon: ShoppingCart, badge: count },
    { to: user ? '/account' : '/login', label: 'Account', Icon: User },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 md:hidden z-50"
      aria-label="Mobile navigation"
    >
      <div className="flex justify-around items-center h-16">
        {tabs.map(({ to, label, Icon, badge }) => {
          const active = isActive(to);
          return (
            <Link
              key={label}
              to={to}
              className="flex flex-col items-center justify-center w-1/5 relative"
              style={{ color: active ? '#9f2089' : '#66667a' }}
            >
              <span className="relative">
                <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
                {badge > 0 && (
                  <em
                    style={{
                      position: 'absolute',
                      top: -6,
                      right: -10,
                      minWidth: 16,
                      height: 16,
                      padding: '0 4px',
                      borderRadius: 9,
                      background: '#f43397',
                      color: '#fff',
                      fontSize: 10,
                      fontStyle: 'normal',
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {badge}
                  </em>
                )}
              </span>
              <span className="text-[11px] mt-1 font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
