import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useProfile } from '../../hooks/useProfile';
import { getGeolocation } from '../../utils/helpers';
import { authErrorMessage } from '../../services/authService';
import type { ProfileDetails, User } from '../../types';

interface SelectedPhoto {
  file: File;
  preview: string;
}

interface ProfileFormProps {
  initialUser: User;
  mode: 'setup' | 'edit';
  disabled?: boolean;
  onSaved: () => void;
  onCancel?: () => void;
  onSavingChange?: (saving: boolean) => void;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export default function ProfileForm({ initialUser, mode, disabled = false, onSaved, onCancel, onSavingChange }: ProfileFormProps) {
  const { profile, updateProfile, uploadProfilePicture } = useProfile();
  const [savedProfile, setSavedProfile] = useState(initialUser);
  const [details, setDetails] = useState<ProfileDetails>(() => ({
    full_name: initialUser.name,
    village_name: initialUser.village ?? '',
    bio: initialUser.bio ?? '',
  }));
  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [latitude, setLatitude] = useState(String(initialUser.latitude ?? ''));
  const [longitude, setLongitude] = useState(String(initialUser.longitude ?? ''));
  const [locating, setLocating] = useState(false);
  const editing = mode === 'edit';
  const busy = saving || disabled || locating;
  const values = {
    full_name: details.full_name.trim(),
    village_name: details.village_name.trim(),
    bio: details.bio.trim(),
    latitude: latitude === '' ? null : Number(latitude),
    longitude: longitude === '' ? null : Number(longitude),
  };
  const locationChanged = values.latitude !== (savedProfile.latitude ?? null) ||
    values.longitude !== (savedProfile.longitude ?? null);
  const textChanged = locationChanged || values.full_name !== savedProfile.name.trim() ||
    values.village_name !== (savedProfile.village ?? '').trim() ||
    values.bio !== (savedProfile.bio ?? '').trim();

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  function selectPhoto(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(jpe?g|png|webp|gif)$/i.test(file.name) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      setPhoto(null);
      event.target.value = '';
      setError('Choose a JPG, PNG, WebP or GIF image up to 5 MB.');
      return;
    }
    setPhoto({ file, preview: URL.createObjectURL(file) });
    setError('');
  }

  async function locate() {
    setLocating(true);
    setError('');
    try {
      const point = await getGeolocation();
      setLatitude(point.latitude.toFixed(3));
      setLongitude(point.longitude.toFixed(3));
    } catch {
      setError('Location unavailable. Enter coordinates manually or leave both fields blank.');
    } finally {
      setLocating(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || profile?.id !== initialUser.id) return;
    setError('');

    if (values.full_name.length < 2 || values.full_name.length > 255 || values.village_name.length < 2 || values.village_name.length > 255) {
      setError('Enter a name and village name between 2 and 255 characters.');
      return;
    }
    if (!values.bio || values.bio.length > 500) {
      setError('Add a short bio of up to 500 characters.');
      return;
    }
    if ((values.latitude === null) !== (values.longitude === null)) {
      setError('Enter both coordinates or clear both.');
      return;
    }
    if (!photo && !savedProfile.avatar) {
      setError('Choose a profile picture.');
      return;
    }
    setSaving(true);
    onSavingChange?.(true);
    let detailsSaved = false;
    try {
      let updated = savedProfile;
      if (textChanged) {
        const saved = await updateProfile(locationChanged ? values : {
          full_name: values.full_name, village_name: values.village_name, bio: values.bio,
        });
        if (!saved) return;
        updated = saved;
        setSavedProfile(updated);
        detailsSaved = true;
      }

      // Keep the saved details when the separate photo upload fails. A retry
      // can upload the picture without writing the same details again.
      if (photo) {
        const saved = await uploadProfilePicture(photo.file);
        if (!saved) return;
        updated = saved;
        setSavedProfile(updated);
        setPhoto(null);
      }
      if (updated.profileComplete) {
        onSaved();
      } else {
        setError('Your profile is still incomplete. Please check all fields.');
      }
    } catch (error) {
      const message = authErrorMessage(error, 'Could not save your profile. Please try again.');
      setError(detailsSaved && photo ? `Profile details saved. ${message}` : message);
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  const preview = photo?.preview ?? savedProfile.avatar;

  return (
    <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{editing ? 'Edit your profile' : 'Complete your profile'}</h1>
        <p className="text-sm text-gray-600 mt-2">{editing ? 'Keep your profile details and picture up to date.' : 'Add your details to start using Mandi.'}</p>
      </div>

      <form onSubmit={saveProfile}>
        <fieldset disabled={busy} className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start p-4 bg-gray-50 rounded-xl border border-gray-200">
            {preview ? (
              <img src={preview} alt="Profile picture preview" className="w-24 h-24 shrink-0 rounded-full object-cover border-2 border-primary/30" />
            ) : (
              <div className="w-24 h-24 shrink-0 rounded-full border-2 border-dashed border-gray-300 bg-white grid place-items-center text-gray-400 text-3xl" aria-hidden="true">📷</div>
            )}
            <div className="flex-1 min-w-0 w-full">
              <label htmlFor="profile-picture" className="form-label">Profile Picture / प्रोफ़ाइल फ़ोटो</label>
              <input id="profile-picture" type="file" accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif" onChange={selectPhoto} aria-describedby="photo-help" className="w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:bg-green-100 file:text-primary file:font-semibold file:cursor-pointer" />
              <p id="photo-help" className="text-xs text-gray-500 mt-2">JPG, PNG, WebP or GIF, up to 5 MB.</p>
            </div>
          </div>

          <div>
            <label htmlFor="full-name" className="form-label">Full Name / पूरा नाम</label>
            <input id="full-name" autoComplete="name" className="input-field" value={details.full_name} onChange={(event) => setDetails({ ...details, full_name: event.target.value })} minLength={2} maxLength={255} placeholder="Your full name" required />
          </div>

          <div>
            <label htmlFor="village-name" className="form-label">Village / गाँव का नाम</label>
            <input id="village-name" autoComplete="address-level3" className="input-field" value={details.village_name} onChange={(event) => setDetails({ ...details, village_name: event.target.value })} minLength={2} maxLength={255} placeholder="Your village name" required />
          </div>

          <div>
            <label htmlFor="profile-bio" className="form-label">Bio / अपने बारे में</label>
            <textarea id="profile-bio" className="input-field resize-y" rows={4} value={details.bio} onChange={(event) => setDetails({ ...details, bio: event.target.value })} maxLength={500} placeholder="Tell nearby buyers and sellers a little about yourself" required />
            <p className="text-xs text-gray-500 text-right">{details.bio.length}/500</p>
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold">Location (optional)</h2>
            <p className="text-xs text-gray-600">Use a village location for distance searches. Listings posted in this village include these coordinates publicly.</p>
            <div className="grid grid-cols-2 gap-3">
              <label>Latitude
                <input className="input-field" type="number" min="-90" max="90" step="any" value={latitude}
                  onChange={event => setLatitude(event.target.value)} />
              </label>
              <label>Longitude
                <input className="input-field" type="number" min="-180" max="180" step="any" value={longitude}
                  onChange={event => setLongitude(event.target.value)} />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary btn-small" onClick={locate}>
                {locating ? 'Locating…' : 'Use device location'}
              </button>
              <button type="button" className="btn-secondary btn-small" onClick={() => {
                setLatitude('');
                setLongitude('');
                setError('');
              }}>Clear location</button>
            </div>
          </div>
          {error && <p className="form-error rounded-md bg-red-50 p-3" role="alert">{error}</p>}
          <div className="flex flex-col-reverse sm:flex-row gap-3">
            {onCancel && <button type="button" className="btn-secondary flex-1" onClick={onCancel} disabled={busy}>Cancel / रद्द करें</button>}
            <button type="submit" disabled={busy || (editing && !textChanged && !photo)} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {saving ? <><span className="spinner w-4 h-4 border-2" />Saving profile...</> : editing ? 'Save Changes (बदलाव सहेजें)' : 'Complete Profile (प्रोफ़ाइल पूरी करें)'}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
