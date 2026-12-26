import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUser } from '../hooks/useUser';
import { getStoredListings, INITIAL_USERS } from '../data/mockData';
import { authErrorMessage } from '../services/authService';
import { formatPrice, getTimeAgo } from '../utils/helpers';
import type { ProfileListing, User } from '../types';

function localProfileListings(id: string): ProfileListing[] {
  return getStoredListings()
    .filter((listing) => listing.seller?.id === id)
    .map((listing) => ({
      id: listing.id,
      title: listing.title,
      listing_type: listing.listing_type,
      price: listing.price,
      price_unit: listing.price_unit,
      image: listing.images[0],
      status: listing.status,
      created_at: listing.created_at,
      detailPath: `/listings/${listing.id}`,
    }));
}

function recentFirst(a: ProfileListing, b: ProfileListing): number {
  return Date.parse(b.created_at) - Date.parse(a.created_at);
}

export function ProfileListingCard({ listing }: { listing: ProfileListing }) {
  const content = (
    <>
      <div className="aspect-16/10 bg-gray-100 overflow-hidden flex items-center justify-center">
        {listing.image ? (
          <img src={listing.image} alt={listing.title} loading="lazy" className="w-full h-full object-cover" />
        ) : <span className="text-sm text-gray-500">No image</span>}
      </div>
      <div className="p-4 space-y-2">
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <span className="text-primary font-semibold">{listing.listing_type === 'sell' ? 'For sale' : 'Wanted'}</span>
          <span className={`rounded-full px-2 py-0.5 capitalize ${listing.status === 'active' ? 'bg-green-100 text-primary' : 'bg-gray-100 text-gray-600'}`}>
            {listing.status}
          </span>
        </div>
        <h3 className="text-base font-semibold leading-tight text-gray-900 line-clamp-2">{listing.title}</h3>
        <div className="text-primary font-bold">
          {listing.price === null ? 'Price on request' : formatPrice(listing.price)}
          {listing.price !== null && listing.price_unit && <span className="text-xs text-gray-500 font-normal"> / {listing.price_unit}</span>}
        </div>
        <p className="text-xs text-gray-500">{getTimeAgo(listing.created_at)}</p>
      </div>
    </>
  );
  const style = 'block bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm';
  return listing.detailPath ? (
    <Link to={listing.detailPath} className={`${style} hover:border-primary/50 no-underline hover:no-underline`}>{content}</Link>
  ) : <article className={style}>{content}</article>;
}

function ProfileView({ profileId, viewer, logout }: { profileId: string; viewer: User; logout: () => Promise<void> }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isOwner = profileId === viewer.id;
  const profileSaved = isOwner && (location.state as { profileSaved?: boolean } | null)?.profileSaved === true;
  const mockProfile = INITIAL_USERS.find((profile) => profile.id === profileId);
  const [signingOut, setSigningOut] = useState(false);
  const { snapshot, refresh } = useUser(mockProfile ? undefined : profileId);

  async function handleLogout(): Promise<void> {
    setSigningOut(true);
    await logout();
    navigate('/auth');
  }

  if (snapshot.status === 'error') {
    return (
      <div className="container-primary py-12 text-center">
        <div className="max-w-md mx-auto bg-white rounded-xl border border-gray-200 p-6">
          <h1 className="text-xl font-bold mb-2">Unable to load profile</h1>
          <p className="text-sm text-gray-600 mb-5" role="alert">{authErrorMessage(snapshot.error, 'Could not load this profile. Please try again.')}</p>
          <button type="button" onClick={refresh} className="btn-primary btn-small mr-3">Retry</button>
          <Link to="/feed" className="text-sm font-medium">Browse marketplace</Link>
        </div>
      </div>
    );
  }

  const data = mockProfile ? { profile: mockProfile, listings: [] } : snapshot.status === 'ready' ? snapshot.data : undefined;
  if (!data) return <div className="py-16 text-center text-gray-600" role="status">Loading profile...</div>;
  const { profile } = data;
  // Locally created advertisements remain visible during the marketplace
  // migration and are read on every view, independently of the public cache.
  const remoteIds = new Set(data.listings.map((listing) => listing.id));
  const local = isOwner || mockProfile ? localProfileListings(profileId).filter((listing) => !remoteIds.has(listing.id)) : [];
  const listings = [...data.listings, ...local].sort(recentFirst);
  const activeCount = listings.filter((listing) => listing.status === 'active').length;
  const displayName = profile.name || 'Mandi member';
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

  return (
    <div className="bg-gray-50 py-8 sm:py-12 pb-24 sm:pb-16">
      <div className="container-primary max-w-5xl">
        {profileSaved && <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-primary">Profile updated successfully.</p>}
        <section className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            {profile.avatar ? (
              <img src={profile.avatar} alt={`${displayName}'s profile picture`} className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-4 border-green-50 shadow-sm" />
            ) : (
              <div aria-hidden="true" className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-green-50 border border-green-200 text-primary text-3xl font-bold grid place-items-center shrink-0">{initials}</div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">{displayName}</h1>
                {profile.verified && <span className="bg-green-100 text-primary text-xs font-semibold px-2.5 py-1 rounded-full">{mockProfile ? 'Verified member' : 'Email verified'}</span>}
              </div>
              <p className="text-sm text-gray-600 mt-1">{profile.village || 'Village details pending'}</p>
              {profile.memberSince && <p className="text-xs text-gray-500 mt-1">Member since {new Date(profile.memberSince).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>}
              {isOwner && viewer.email && <p className="text-sm text-gray-600 mt-1 break-all">{viewer.email}</p>}
              {isOwner && viewer.phone && <p className="text-sm text-gray-600 mt-1">{viewer.phone}</p>}
              <p className="text-sm leading-relaxed text-gray-700 mt-4 whitespace-pre-wrap break-words">{profile.bio || 'No bio added yet.'}</p>
              <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-4 text-sm">
                <div><strong className="text-gray-900">{listings.length}</strong> <span className="text-gray-600">Total listings</span></div>
                <div><strong className="text-primary">{activeCount}</strong> <span className="text-gray-600">Active listings</span></div>
                <div className="text-gray-600">{profile.rating !== undefined ? `★ ${profile.rating.toFixed(1)} (${profile.reviewsCount ?? 0} ratings)` : 'Ratings & reviews coming soon'}</div>
              </div>
              {isOwner && (
                <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2">
                  <Link to="/create-listing" className="btn-primary btn-small">+ Post New Listing</Link>
                  <Link to="/my-listings" className="btn-secondary btn-small">Manage Listings</Link>
                  <Link to="/profile/edit" className="btn-secondary btn-small">Edit Profile</Link>
                  <button type="button" disabled={signingOut} onClick={handleLogout} className="btn-secondary btn-small text-error border-error">Logout</button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="recent-listings-heading">
          <h2 id="recent-listings-heading" className="text-xl font-bold text-gray-900 mb-4">{isOwner ? 'My Listings' : 'Recent Listings'}</h2>
          {listings.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((listing) => <ProfileListingCard key={listing.id} listing={listing} />)}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <h3 className="text-base font-semibold text-gray-900 mb-1">{isOwner ? 'You have no listings yet' : 'No listings yet'}</h3>
              {isOwner && <Link to="/create-listing" className="btn-primary btn-small inline-block mt-4">Post a listing</Link>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { id } = useParams();
  const { user, logout } = useAuth();
  if (!user) return null;
  const profileId = id ?? user.id;
  return <ProfileView key={`${user.id}:${profileId}`} profileId={profileId} viewer={user} logout={logout} />;
}
