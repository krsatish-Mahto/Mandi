import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import ProfileForm from '../components/Profile/ProfileForm';

export default function ProfileSetupPage() {
  const { user, logout } = useAuth();
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [finished, setFinished] = useState(() => !!user?.profileComplete);

  if (!user) return null;
  if (finished && user.profileComplete) return <Navigate to="/feed" replace />;

  async function signOut(): Promise<void> {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 text-dark px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-2xl font-bold text-primary">
            <span aria-hidden="true">🌾</span><span>Mandi</span>
          </div>
          <button type="button" onClick={signOut} disabled={saving || signingOut} className="text-sm font-medium text-gray-600 hover:text-primary disabled:opacity-50">
            Sign out / लॉग आउट
          </button>
        </header>
        <ProfileForm initialUser={user} mode="setup" disabled={signingOut} onSavingChange={setSaving} onSaved={() => setFinished(true)} />
      </div>
    </div>
  );
}
