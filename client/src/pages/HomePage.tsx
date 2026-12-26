import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FilterBar from '../components/Listings/FilterBar';
import ListingCard from '../components/Listings/ListingCard';
import { useListings, useListingDistance } from '../hooks/useListings';
import type { Village } from '../types';

interface HomePageProps {
  searchQuery?: string;
  activeVillage?: Village | null;
}

export default function HomePage({ searchQuery = '', activeVillage = null }: HomePageProps) {
  const [searchParams] = useSearchParams();
  const category = searchParams.get('category');
  const initialCategory = category === 'grains' ? 'produce' : category || 'all';

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedDistance, setSelectedDistance] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [localSearch, setLocalSearch] = useState('');

  const requestedPage = Number(searchParams.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = useListings(page);
  const distance = useListingDistance();
  const listings = (result?.data?.listings ?? []).map(item => ({ ...item, distance: distance(item) }));
  const totalPages = Math.ceil((result?.data?.total ?? 0) / (result?.data?.limit ?? 12));
  const hasDistance = listings.some(item => item.distance != null);
  const pageUrl = (target: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(target));
    return '/feed?' + params;
  };

  // Filter and sort listings
  const filteredListings = listings.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      // Distance filter
      if (selectedDistance !== 'all') {
        const maxDist = parseFloat(selectedDistance);
        if (item.distance == null || item.distance > maxDist) return false;
      }

      // Listing Type filter (sell / buy)
      if (selectedType !== 'all' && item.listing_type !== selectedType) {
        return false;
      }

      // Search keyword filter
      const q = (searchQuery || localSearch).trim().toLowerCase();
      if (q) {
        const matchTitle = item.title?.toLowerCase().includes(q);
        const matchDesc = item.description?.toLowerCase().includes(q);
        const matchVillage = item.village?.toLowerCase().includes(q);
        const matchCategory = item.category?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchVillage && !matchCategory) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'nearest') {
        return (a.distance ?? Infinity) - (b.distance ?? Infinity);
      }
      if (sortBy === 'price_asc') {
        return (a.price ?? Infinity) - (b.price ?? Infinity);
      }
      if (sortBy === 'price_desc') {
        return (b.price ?? -Infinity) - (a.price ?? -Infinity);
      }
      // 'recent' by default
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedDistance('all');
    setSelectedType('all');
    setSortBy('recent');
    setLocalSearch('');
  };

  return (
    <div className="pb-16">

      {/* Hero Banner with Image Background & Floating Cards */}
      <div className="relative overflow-hidden text-white py-10 sm:py-14 shadow-inner">
        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1600&auto=format&fit=crop&q=80')",
          }}
        ></div>
        {/* Dark Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-green-950/90 via-green-900/75 to-green-800/60"></div>
        {/* Decorative Dots Pattern */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]"></div>

        <div className="container-primary relative">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            {/* Left: Text Content */}
            <div className="max-w-xl animate-slide-in-bottom">
              <div className="flex items-center gap-2 mb-2 text-green-300 text-xs font-semibold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                <span>📍 Nearby Cluster</span>
                <span>•</span>
                <span>{activeVillage ? activeVillage.name : 'Rampur, Sonpur & Belur'}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Buy & Sell Direct in{' '}
                <span className="relative">
                  Your Village
                  <svg className="absolute -bottom-2 left-0 w-full" height="8" viewBox="0 0 200 8" fill="none">
                    <path d="M1 5.5C40 2 80 1 100 3.5C120 6 160 7 199 4" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round"/>
                  </svg>
                </span>
              </h1>
              <p className="text-sm sm:text-base text-green-100/90 mt-4 max-w-lg leading-relaxed">
                Fresh crops, desi cow milk & ghee, tractors for hire, seeds and fertilizers from trusted farmers near you.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-6">
                <Link
                  to="/create-listing"
                  className="bg-white text-primary hover:bg-green-50 font-bold px-6 py-3 rounded-full text-sm shadow-lg hover:shadow-xl transition-all flex items-center gap-2 animate-pulse-glow"
                >
                  <span className="text-lg leading-none">+</span>
                  <span>Post Free Listing (विज्ञापन डालें)</span>
                </Link>
                <Link
                  to="/feed"
                  className="border-2 border-white/40 hover:border-white text-white font-semibold px-6 py-3 rounded-full text-sm hover:bg-white/10 transition-all backdrop-blur-sm"
                >
                  Browse Market →
                </Link>
              </div>
              {/* Stats */}
              <div className="flex items-center gap-6 mt-8">
                <div>
                  <p className="text-2xl font-extrabold text-green-300">500+</p>
                  <p className="text-[11px] text-green-200/80 uppercase tracking-wider">Farmers</p>
                </div>
                <div className="w-px h-8 bg-white/20"></div>
                <div>
                  <p className="text-2xl font-extrabold text-green-300">{result?.data?.total ?? "?"} </p>
                  <p className="text-[11px] text-green-200/80 uppercase tracking-wider">Live Listings</p>
                </div>
                <div className="w-px h-8 bg-white/20"></div>
                <div>
                  <p className="text-2xl font-extrabold text-green-300">12</p>
                  <p className="text-[11px] text-green-200/80 uppercase tracking-wider">Villages</p>
                </div>
              </div>
            </div>

            {/* Right: Floating Image Cards */}
            <div className="relative hidden lg:block w-[380px] h-[340px] flex-shrink-0">
              {/* Main Farm Image */}
              <div className="absolute top-0 right-0 w-56 h-64 rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20 animate-float">
                <img
                  src="https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=400&auto=format&fit=crop&q=80"
                  alt="Fresh farm produce"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent p-3">
                  <p className="text-xs font-bold text-white">🥬 Fresh Vegetables</p>
                </div>
              </div>

              {/* Wheat Image */}
              <div className="absolute bottom-4 left-0 w-48 h-40 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/20 animate-float-slow">
                <img
                  src="https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=400&auto=format&fit=crop&q=80"
                  alt="Golden wheat field"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent p-3">
                  <p className="text-xs font-bold text-white">🌾 Wheat Harvest</p>
                </div>
              </div>

              {/* Small Floating Badge - Cow Milk */}
              <div className="absolute top-8 left-4 bg-white text-gray-900 rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2 animate-float-delay border border-green-100">
                <span className="text-2xl">🐄</span>
                <div>
                  <p className="text-xs font-extrabold text-primary">Desi Cow Milk</p>
                  <p className="text-[10px] text-gray-500">Fresh daily • ₹55/L</p>
                </div>
              </div>

              {/* Small Floating Badge - Tractor */}
              <div className="absolute bottom-16 right-8 bg-white text-gray-900 rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2 animate-float border border-green-100">
                <span className="text-2xl">🚜</span>
                <div>
                  <p className="text-xs font-extrabold text-primary">Tractor on Hire</p>
                  <p className="text-[10px] text-gray-500">Ploughing • ₹700/hr</p>
                </div>
              </div>

              {/* Decorative Green Circle */}
              <div className="absolute -top-4 -left-4 w-20 h-20 rounded-full bg-green-500/20 blur-2xl"></div>
              <div className="absolute -bottom-6 right-16 w-16 h-16 rounded-full bg-amber-500/20 blur-xl"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Filter Bar */}
      <FilterBar
        hasDistance={hasDistance}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        selectedDistance={selectedDistance}
        onSelectDistance={setSelectedDistance}
        selectedType={selectedType}
        onSelectType={setSelectedType}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      {/* Main Listings Grid Section */}
      <div className="container-primary pt-6 sm:pt-8">

        {/* Header Results Count & Active Filters */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              {selectedCategory !== 'all'
                ? `${selectedCategory.toUpperCase()} Produce`
                : 'All Fresh Listings'}
            </h2>
            <span className="text-xs font-semibold bg-green-100 text-primary px-2.5 py-0.5 rounded-full">
              {filteredListings.length} {filteredListings.length === 1 ? 'item' : 'items'} on this page
            </span>
          </div>

          {(selectedCategory !== 'all' || selectedDistance !== 'all' || selectedType !== 'all') && (
            <button
              onClick={resetFilters}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Reset Filters (फ़िल्टर साफ़ करें)
            </button>
          )}
        </div>

        {/* Listings Grid */}
        {!result ? <p role="status">Loading listings?</p> : !result.data ? (
          <p role="alert">Could not load listings. <button className="underline" onClick={() => window.location.reload()}>Retry</button></p>
        ) : filteredListings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {filteredListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
              🌾
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              No Listings Found in this Filter
            </h3>
            <p className="text-xs sm:text-sm text-gray-500 mb-6">
              Try expanding your village distance radius or exploring all categories.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={resetFilters}
                className="btn-primary text-xs sm:text-sm py-2 px-4 rounded-full"
              >
                Reset All Filters
              </button>
              <Link
                to="/create-listing"
                className="btn-secondary text-xs sm:text-sm py-2 px-4 rounded-full"
              >
                + Post This Item First
              </Link>
            </div>
          </div>
        )}
        {result?.data && (totalPages > 1 || page > 1) && (
          <nav aria-label="Listing pages" className="flex items-center justify-center gap-4 mt-6">
            {page > 1 && <Link className="btn-secondary btn-small" to={pageUrl(Math.min(page - 1, Math.max(1, totalPages)))}>Previous</Link>}
            <span>Page {page} of {Math.max(1, totalPages)}</span>
            {page < totalPages && <Link className="btn-secondary btn-small" to={pageUrl(page + 1)}>Next</Link>}
          </nav>
        )}

      </div>

    </div>
  );
}
