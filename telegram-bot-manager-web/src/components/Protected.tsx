import { Navigate, useLocation } from 'react-router-dom';

import { useAuth } from './AuthProvider';

export function Protected({ children }: { children: React.ReactNode }) {
  const { user, token, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <p className="px-4 py-8 text-sm text-muted-foreground">Checking session…</p>;
  }

  if (!user || !token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
