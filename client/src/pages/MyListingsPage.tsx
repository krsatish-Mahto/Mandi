import { useState } from 'react';
import { Link } from 'react-router-dom';
import EditListingModal from '../components/Listings/EditListingModal';
import { useAuth } from '../hooks/useAuth';
import { useMyListings } from '../hooks/useListings';
import { authErrorMessage } from '../services/authService';
import { listingService } from '../services/listingService';
import type { ProfileListing } from '../types';
import { ProfileListingCard } from './ProfilePage';

export default function MyListingsPage() {
  const { user } = useAuth();
  const { snapshot, refresh } = useMyListings();
  const [editing, setEditing] = useState<string>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function manage(listing: ProfileListing, action: 'delete' | 'sold' | 'active') {
    if (!user || pending) return;
    if (action === 'delete' && !window.confirm('Delete ?' + listing.title + '? and its photos?')) return;
    if (action === 'sold' && !window.confirm('Mark ?' + listing.title + '? as sold? This cannot be undone.')) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      if (action === 'delete') await listingService.remove(user.id, listing.id);
      else await listingService.update(user.id, listing.id, { status: action });
      setNotice(action === 'delete' ? 'Listing deleted.' : action === 'sold' ? 'Listing marked as sold.' : 'Listing reposted.');
    } catch (error) {
      setError(authErrorMessage(error, 'Could not change the listing.'));
      refresh();
    } finally {
      setPending(false);
    }
  }

  if (!user) return null;
  return (
    <main className="container-primary py-8 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold">My Listings</h1>
        <Link className="btn-primary btn-small" to="/create-listing">Post New Listing</Link>
      </div>
      {notice && <p role="status" className="text-primary mb-4">{notice}</p>}
      {error && <p role="alert" className="form-error mb-4">{error}</p>}
      {snapshot.status === 'error' && <button className="btn-secondary" onClick={refresh}>Could not load listings. Retry</button>}
      {snapshot.status === 'loading' && <p role="status">Loading listings?</p>}
      {snapshot.status === 'ready' && <>
        {!snapshot.data.listings.length && <p>You have no listings yet.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {snapshot.data.listings.map(listing => (
            <article key={listing.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <ProfileListingCard listing={listing} />
              <div className="flex flex-wrap items-center gap-2 p-3">
                {(listing.status === 'active' || listing.status === 'inactive') && <>
                  <button className="btn-secondary btn-small" disabled={pending} onClick={() => {
                    setError('');
                    setNotice('');
                    setEditing(listing.id);
                  }}>Edit</button>
                  <button className="btn-secondary btn-small" disabled={pending} onClick={() => manage(listing, 'sold')}>Mark as Sold</button>
                </>}
                {listing.status === 'expired' && <button className="btn-secondary btn-small" disabled={pending} onClick={() => manage(listing, 'active')}>Repost</button>}
                <button className="btn-secondary btn-small text-error" disabled={pending} onClick={() => manage(listing, 'delete')}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      </>}
      {editing && <EditListingModal id={editing} ownerId={user.id} onClose={() => setEditing(undefined)}
        onSaved={() => {
          setEditing(undefined);
          setNotice('Listing updated.');
        }} />}
    </main>
  );
}
