import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';

export const Navbar: React.FC = () => {
  const { itemCount } = useCart();
  const { wishlistIds } = useWishlist();
  const { user, isAdmin, signOut } = useAuth();
  const { settings } = useStore();

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setMobileOpen(false);
    }
  };

  const primaryLinks = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'All Cakes' },
    { to: '/categories', label: 'Categories' },
    { to: '/custom-cake', label: 'Custom Cakes' },
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full">
      {!bannerDismissed && settings.announcement_text && (
        <div className="bg-[#4A2925] text-[#FFF9F2] text-xs h-8 px-4 flex items-center justify-center relative">
          <p className="truncate max-w-[90%] text-center font-medium">
            {settings.announcement_text}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#FFF9F2]/75 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <nav
        aria-label="Primary Navigation"
        className="bg-[#FFF9F2]/95 backdrop-blur-md border-b border-[#4A2925]/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
            <BrandLogo showTagline={false} />
          </Link>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <div className="hidden lg:flex items-center gap-6">
            {primaryLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `text-sm font-semibold whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                    isActive
                      ? 'text-[#4A2925] border-b-2 border-[#D6AD60]'
                      : 'text-[#4A2925]/75 hover:text-[#4A2925]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          {/* Zone 3: Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="Search cakes"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="p-2.5 rounded-full hover:bg-[#F8C8D8]/40 text-[#4A2925] transition-colors"
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <Link
              to="/account?tab=wishlist"
              aria-label="Wishlist"
              className="relative p-2.5 rounded-full hover:bg-[#F8C8D8]/40 text-[#4A2925] transition-colors"
            >
              <Heart className="w-4 h-4 sm:w-5 sm:h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#D6AD60] text-[#4A2925] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              aria-label="Shopping Cart"
              className="relative p-2.5 rounded-full hover:bg-[#F8C8D8]/40 text-[#4A2925] transition-colors"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
              {itemCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#4A2925] text-[#FFF9F2] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {itemCount}
                </span>
              )}
            </Link>

            <div className="relative">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountOpen((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#6B423D]"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline max-w-[90px] truncate">
                      {user.full_name.split(' ')[0] || 'Account'}
                    </span>
                  </button>

                  {accountOpen && (
                    <div
                      onMouseLeave={() => setAccountOpen(false)}
                      className="absolute right-0 mt-2 w-48 rounded-2xl bg-white shadow-lg border border-[#4A2925]/10 py-1.5 z-50"
                    >
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setAccountOpen(false)}
                          className="block px-4 py-2 text-xs font-bold text-[#B88D3E] hover:bg-[#FFF9F2]"
                        >
                          Admin Dashboard
                        </Link>
                      )}
                      <Link
                        to="/account"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#4A2925] hover:bg-[#FFF9F2]"
                      >
                        My Account
                      </Link>
                      <Link
                        to="/my-orders"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#4A2925] hover:bg-[#FFF9F2]"
                      >
                        My Orders
                      </Link>
                      <Link
                        to="/track-order"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#4A2925] hover:bg-[#FFF9F2]"
                      >
                        Track Order
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          signOut();
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 border-t border-[#4A2925]/10 mt-1"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#6B423D]"
                >
                  Login
                </Link>
              )}
            </div>

            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileOpen((p) => !p)}
              className="lg:hidden p-2 rounded-xl text-[#4A2925] hover:bg-[#F8C8D8]/40"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-[#4A2925]/10 bg-[#FFF9F2] px-4 py-3">
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Belgian chocolate, red velvet, birthday cakes..."
                className="flex-1 rounded-full border border-[#4A2925]/20 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D6AD60]"
                autoFocus
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#4A2925] text-[#FFF9F2] text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#4A2925]/10 bg-[#FFF9F2] px-4 py-3 space-y-1">
            {primaryLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive ? 'bg-[#F8C8D8]/50 text-[#4A2925]' : 'text-[#4A2925]/85 hover:bg-white'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/track-order"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-[#4A2925]/85 hover:bg-white"
            >
              Track Order
            </Link>
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-[#B88D3E] hover:bg-white"
            >
              Admin Dashboard
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
};
