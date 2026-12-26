import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useListing } from '../../hooks/useListings';
import { authErrorMessage } from '../../services/authService';
import { listingService, type ListingChanges } from '../../services/listingService';

interface Props {
  id: string;
  ownerId: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function EditListingModal({ id, ownerId, onClose, onSaved }: Props) {
  const result = useListing(id);
  const listing = result?.listing;
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !listing) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title')).trim();
    if (!title) {
      setError('Enter a title.');
      return;
    }
    const changes: ListingChanges = {
      title,
      description: String(form.get('description')).trim(),
      quantity: String(form.get('quantity')).trim() || null,
      price: form.get('price') ? Number(form.get('price')) : null,
      price_negotiable: form.has('price_negotiable'),
      status: form.get('status') === 'inactive' ? 'inactive' : 'active',
    };
    setError('');
    setSaving(true);
    try {
      await listingService.update(ownerId, id, changes);
      onSaved();
    } catch (error) {
      setError(authErrorMessage(error, 'Could not update this listing.'));
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="edit-heading" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }} className="m-auto w-[92vw] max-w-lg max-h-[90dvh] rounded-2xl p-5 backdrop:bg-black/50">
      <h2 id="edit-heading" className="text-xl font-bold mb-4">Edit Listing</h2>
      {!result && <p role="status">Loading listing?</p>}
      {result?.error != null && <p role="alert">Could not load this listing.</p>}
      {listing && <form onSubmit={submit} className="space-y-4">
        <label className="block">Title
          <input name="title" className="input-field" required maxLength={255} defaultValue={listing.title} />
        </label>
        <label className="block">Description
          <textarea name="description" className="input-field" rows={3} defaultValue={listing.description} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>Quantity {listing.unit}
            <input name="quantity" className="input-field" maxLength={100} defaultValue={listing.quantity ?? ''} />
          </label>
          <label>Price ? {listing.price_unit}
            <input name="price" type="number" className="input-field" min="0.01" step="0.01" defaultValue={listing.price ?? ''} />
          </label>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="price_negotiable" defaultChecked={listing.price_negotiable} /> Negotiable
        </label>
        <label className="block">Status
          <select name="status" className="input-field" defaultValue={listing.status}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        {listing.images.length > 0 && <div>
          <p className="text-sm text-gray-600">Photos (read-only)</p>
          <div className="grid grid-cols-5 gap-2">
            {listing.images.map((url, index) => <img key={index} src={url} alt={'Photo ' + (index + 1)} className="aspect-square object-cover rounded-lg" />)}
          </div>
        </div>}
        {error && <p role="alert" className="form-error">{error}</p>}
        <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Updating?' : 'Update'}</button>
      </form>}
      <button type="button" disabled={saving} onClick={onClose} className="btn-secondary mt-3">Cancel</button>
    </dialog>
  );
}
