import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ProfileForm from '../components/Profile/ProfileForm';
import { useProfile } from '../hooks/useProfile';
import { authErrorMessage } from '../services/authService';
import type { User } from '../types';

type EditState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; user: User };

export default function EditProfilePage() {
  const { profile, refreshProfile } = useProfile();
  const userId = profile?.id;
  const navigate = useNavigate();
  const [state, setState] = useState<EditState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void refreshProfile(controller.signal).then((profile) => {
      if (!controller.signal.aborted && profile) {
        setState({ status: 'ready', user: profile });
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setState({ status: 'error', message: authErrorMessage(error, 'Could not load your profile. Please try again.') });
      }
    });
    return () => controller.abort();
  }, [userId, refreshProfile, attempt]);

  if (state.status === 'loading' || (state.status === 'ready' && state.user.id !== userId)) {
    return <div className="py-16 text-center text-gray-600" role="status">Loading your profile...</div>;
  }

  return (
    <div className="bg-gray-50 px-4 py-6 sm:py-10 pb-24 sm:pb-16">
      <div className="mx-auto max-w-xl">
        {state.status === 'error' ? (
          <section className="bg-white p-6 rounded-2xl border border-gray-200 text-center">
            <h1 className="text-xl font-bold mb-2">Unable to load your profile</h1>
            <p className="form-error mb-5" role="alert">{state.message}</p>
            <button type="button" className="btn-primary btn-small mr-3" onClick={() => { setState({ status: 'loading' }); setAttempt((value) => value + 1); }}>Retry</button>
            <Link to="/profile" className="text-sm font-medium">Back to profile</Link>
          </section>
        ) : (
          <ProfileForm key={state.user.id} initialUser={state.user} mode="edit"
            onCancel={() => navigate('/profile')}
            onSaved={() => navigate('/profile', { replace: true, state: { profileSaved: true } })} />
        )}
      </div>
    </div>
  );
}
