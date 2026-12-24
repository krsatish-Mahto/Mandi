import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { authErrorMessage } from '../../services/authService';

export default function EmailPasswordForm({ mode }: { mode: 'login' | 'register' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const registering = mode === 'register';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (registering) {
      if (Array.from(password).length < 8 || !password.trim()) {
        setError('Password must be at least 8 characters and cannot be blank.');
        return;
      }
      if (new TextEncoder().encode(password).length > 72) {
        setError('Password must be at most 72 UTF-8 bytes.');
        return;
      }
      if (password !== confirmation) {
        setError('Passwords do not match.');
        return;
      }
    }
    setSubmitting(true);
    try {
      await (registering ? register : login)(email, password);
    } catch (error) {
      setError(authErrorMessage(error, 'Unable to connect to the authentication server. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="auth-email" className="form-label">Email Address / ईमेल</label>
        <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="input-field" placeholder="farmer@example.com" required />
      </div>
      <div>
        <label htmlFor="auth-password" className="form-label">Password / पासवर्ड</label>
        <input id="auth-password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} className="input-field" placeholder={registering ? 'At least 8 characters' : '••••••••'} required />
      </div>
      {registering && (
        <div>
          <label htmlFor="auth-confirm-password" className="form-label">Confirm Password / पासवर्ड की पुष्टि करें</label>
          <input id="auth-confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="input-field" placeholder="Re-enter password" required />
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" disabled={submitting} className="w-full btn-primary flex items-center justify-center gap-2">
        {submitting ? <><span className="spinner w-4 h-4 border-2" />{registering ? 'Creating account...' : 'Signing in...'}</> : registering ? 'Create Account (पंजीकरण करें)' : 'Sign In (लॉग इन करें)'}
      </button>
    </form>
  );
}
