import { createContext, useContext, useMemo, useState } from 'react';

import { clearAuth, getStoredAuth, storeAuth } from '../lib/auth';
import type { AuthResponse, AuthUser } from '../lib/types';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  initializing: boolean;
  setAuth: (data: AuthResponse) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuthState] = useState(() => getStoredAuth());

  const setAuth = (data: AuthResponse) => {
    storeAuth(data);
    setAuthState({ user: data.user, token: data.token });
  };

  const logout = () => {
    clearAuth();
    setAuthState({ user: null, token: null });
  };

  const initializing = false;

  const value = useMemo(
    () => ({
      user: auth.user,
      token: auth.token,
      initializing,
      setAuth,
      logout,
    }),
    [auth.user, auth.token, initializing],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
