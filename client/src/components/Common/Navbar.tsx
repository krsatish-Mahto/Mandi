import NotificationBell from './NotificationBell';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useConversations } from '../../hooks/useConversations';
import { useAuth } from '../../hooks/useAuth';
export default function Navbar() {
  const { unread } = useConversations();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const onFeed = location.pathname === '/feed';
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate('/feed?q=' + encodeURIComponent(searchQuery.trim()));
    setSearchQuery('');
  };

  return (
    <header className="sticky top-0 z-40 bg-gray-900 border-b border-gray-800 shadow-xs">
      <div className="container-primary">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">

          {/* Logo & Brand */}
          <div className="flex items-center gap-4">
            <Link to="/feed" className="flex items-center gap-2 group">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-xl shadow-md group-hover:scale-105 transition-transform">
                🌾
              </div>
              <div className="flex flex-col">
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
                  Mandi
                </span>
                <span className="text-[10px] sm:text-xs text-gray-400 font-medium tracking-wide">
                  गाँव का बाज़ार • Hyperlocal
                </span>
              </div>
            </Link>

            {user && <Link to="/profile/edit" className="hidden md:block text-sm text-gray-200 truncate max-w-36">
              {user.village || 'Set location'}
            </Link>}
          </div>

          {/* Search Bar (Desktop / Tablet) */}
          {!onFeed && <div className="flex-1 max-w-lg hidden sm:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="search" maxLength={100} aria-label="Search marketplace"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wheat, potatoes, tractor, milk, seeds..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-gray-800 border border-gray-700 rounded-full text-gray-200 placeholder-gray-400 focus:bg-gray-700 focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 transition-all"
              />
              <span className="absolute left-3.5 top-2.5 text-gray-400 text-sm">🔍</span>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2 text-xs text-gray-400 hover:text-gray-600 bg-gray-200 rounded-full w-4 h-4 flex items-center justify-center"
                >
                  ✕
                </button>
              )}
            </form>
          </div>}

          {/* Action CTAs & Auth Menu */}
          <div className="flex items-center gap-2 sm:gap-3">

            {/* Create Listing Button */}
            <Link
              to="/create-listing"
              className="flex items-center gap-1.5 bg-primary hover:bg-green-800 text-white font-semibold text-xs sm:text-sm px-3 sm:px-4 py-2 rounded-full shadow-sm hover:shadow transition-all"
            >
              <span className="text-base leading-none font-bold">+</span>
              <span className="hidden xs:inline">Post Ad</span>
              <span className="xs:hidden">Post</span>
            </Link>

            {/* Chat Icon Link */}
            <Link
              to="/chat"
              title="Messages"
              className="p-2 text-gray-300 hover:text-green-400 hover:bg-gray-800 rounded-full relative transition-colors"
            >
              <span className="text-xl">💬</span>
              {unread > 0 && <span className="absolute top-0 right-0 bg-primary text-white px-1 rounded-full text-xs">{unread}</span>}
            </Link>

            {user && <NotificationBell key={location.key} />}

            {/* User Profile or Login */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 p-1 pl-2 rounded-full border border-gray-700 hover:border-green-400 transition-all bg-gray-800"
                >
                  <span className="text-xs font-semibold text-gray-200 hidden md:inline max-w-[100px] truncate">
                    {user.name || 'Farmer'}
                  </span>
                  <img
                    src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover border border-primary"
                  />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50 animate-slide-in-top">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs font-bold text-gray-900 truncate">{user.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{user.village || 'Village pending'} • {user.role || 'Member'}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-primary"
                    >
                      👤 My Profile & Listings
                    </Link>
                    <Link
                      to="/my-listings"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-primary"
                    >
                      My Listings
                    </Link>
                    <Link
                      to="/chat"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-primary"
                    >
                      💬 My Inquiries & Chat
                    </Link>
                    <div className="border-t border-gray-100 my-1"></div>
                    <button
                      onClick={async () => {
                        await logout();
                        setShowUserMenu(false);
                        navigate('/auth');
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-error hover:bg-red-50 font-medium"
                    >
                      🚪 Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/auth"
                className="btn-secondary text-green-400 border-green-400 hover:bg-gray-800 text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-4 rounded-full"
              >
                Login / Register
              </Link>
            )}
          </div>

        </div>

        {/* Mobile Search Bar Row */}
        {!onFeed && <div className="pb-3 sm:hidden">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="search" maxLength={100} aria-label="Search marketplace"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search produce, machinery, seeds..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-gray-800 border border-gray-700 rounded-full text-gray-200 placeholder-gray-400 focus:bg-gray-700 focus:outline-none focus:border-green-400"
            />
            <span className="absolute left-3 top-2 text-gray-400 text-xs">🔍</span>
          </form>
        </div>}
      </div>
    </header>
  );
}
