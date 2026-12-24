import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../types';
import { authService, authErrorMessage } from '../services/authService';
import { SESSION_EXPIRED_EVENT } from '../services/api';
import { disconnectSocket } from '../services/socket';
import { userService } from '../services/userService';
import { clearAuth, getToken, setToken, setUser } from '../utils/helpers';

interface Session {
  token: string;
  user: User;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string) => Promise<User>;
  updateUser: (user: User) => boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function tokenExpiry(token: string): number {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(payload)) as { exp?: number };
    return typeof claims.exp === 'number' ? claims.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(() => !!getToken());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let controller: AbortController | undefined;

    const restore = async () => {
      controller?.abort();
      const token = getToken();
      if (!token || tokenExpiry(token) <= Date.now()) {
        clearAuth();
        setSession(null);
        setLoading(false);
        disconnectSocket();
        return;
      }
      const request = new AbortController();
      controller = request;
      setLoading(true);
      try {
        const user = await authService.me(request.signal);
        if (!request.signal.aborted && getToken() === token) {
          setUser(user);
          setSession({ token, user });
          setError(null);
        }
      } catch (error) {
        if (!request.signal.aborted && getToken() === token) {
          clearAuth();
          setSession(null);
          setError(authErrorMessage(error, 'Could not restore your session. Please sign in again.'));
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    };

    const onSessionEnded = () => {
      controller?.abort();
      setSession(null);
      setLoading(false);
      setError('Your session has expired. Please sign in again.');
      disconnectSocket();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'token' || event.key === null) void restore();
      if (event.key === 'user' && event.newValue) {
        try {
          const stored = JSON.parse(event.newValue) as { id?: unknown };
          if (typeof stored.id === 'string') userService.invalidateUser(stored.id);
        } catch {
          // Ignore malformed storage notifications. Profile data comes from the API.
        }
      }
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionEnded);
    window.addEventListener('storage', onStorage);
    void restore();
    return () => {
      controller?.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionEnded);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      if (getToken() !== session.token) return;
      const remaining = tokenExpiry(session.token) - Date.now();
      if (remaining <= 0) {
        clearAuth();
        setSession(null);
        setError('Your session has expired. Please sign in again.');
        disconnectSocket();
      } else {
        timer = setTimeout(expire, Math.min(remaining, 2_147_483_647));
      }
    };
    expire();
    return () => clearTimeout(timer);
  }, [session]);

  async function authenticate(method: 'login' | 'register', email: string, password: string): Promise<User> {
    const next = await authService[method](email, password);
    setToken(next.token);
    setUser(next.user);
    setSession(next);
    setError(null);
    setLoading(false);
    return next.user;
  }

  const sessionToken = session?.token;
  const sessionUserId = session?.user.id;
  const updateUser = useCallback((user: User): boolean => {
    if (!sessionToken || sessionUserId !== user.id || getToken() !== sessionToken) return false;
    setUser(user);
    setSession((current) => current?.token === sessionToken ? { token: sessionToken, user } : current);
    return true;
  }, [sessionToken, sessionUserId]);

  async function logout(): Promise<void> {
    const token = getToken();
    try {
      if (token) await authService.logout();
      setError(null);
    } catch (error) {
      setError(authErrorMessage(error, 'Could not contact the server to revoke your session. You have been signed out on this device.'));
    } finally {
      if (getToken() === token || !getToken()) {
        clearAuth();
        setSession(null);
        disconnectSocket();
      }
    }
  }

  return createElement(AuthContext.Provider, {
    value: {
      user: session?.user ?? null,
      isAuthenticated: !!session,
      loading,
      error,
      login: (email, password) => authenticate('login', email, password),
      register: (email, password) => authenticate('register', email, password),
      updateUser,
      logout,
    },
  }, children);
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
