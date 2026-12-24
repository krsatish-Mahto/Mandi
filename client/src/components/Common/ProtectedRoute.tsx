import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function ProtectedRoute({ children, requireProfile = true }: { children: ReactNode; requireProfile?: boolean }) {
  const location = useLocation();
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) return <div className="py-16 text-center" role="status">Checking your session...</div>;

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: location }} />;
  }

  if (requireProfile && !user?.profileComplete) {
    return <Navigate to="/profile/setup" replace />;
  }

  return <>{children}</>;
}
