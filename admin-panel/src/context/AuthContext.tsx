'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredSession,
  getRoleRedirectPath,
  getStoredToken,
  getStoredUser,
  isStaffRole,
  normalizeRole,
  redirectToUnifiedLogin,
  storeSession,
  type StoredUser,
} from '@/lib/auth-storage';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

type AuthContextValue = {
  token: string | null;
  user: StoredUser | null;
  role: string | null;
  hydrating: boolean;
  hydrateSession: () => Promise<StoredUser | null>;
  setSession: (token: string, user: StoredUser) => StoredUser;
  logout: () => void;
  hasRole: (roles: string | string[]) => boolean;
  isStaff: boolean;
  getRedirectPath: () => string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [hydrating, setHydrating] = useState(true);

  const setSession = useCallback((nextToken: string, nextUser: StoredUser) => {
    const normalizedUser = { ...nextUser, role: normalizeRole(nextUser.role) || nextUser.role };
    storeSession(nextToken, normalizedUser);
    setToken(nextToken);
    setUser(normalizedUser);
    return normalizedUser;
  }, []);

  const hydrateSession = useCallback(async () => {
    setHydrating(true);
    try {
      const storedToken = getStoredToken();
      const storedUser = getStoredUser();

      if (!storedToken || !storedUser) {
        clearStoredSession();
        setToken(null);
        setUser(null);
        return null;
      }

      const response = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${storedToken}` },
      });

      if (!response.ok) {
        clearStoredSession();
        setToken(null);
        setUser(null);
        return null;
      }

      const data = await response.json().catch(() => ({}));
      const verifiedUser = data.user || data;
      setSession(storedToken, { ...storedUser, ...verifiedUser });
      return verifiedUser;
    } finally {
      setHydrating(false);
    }
  }, [setSession]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
    redirectToUnifiedLogin();
  }, []);

  const hasRole = useCallback(
    (roles: string | string[]) => {
      const allowed = Array.isArray(roles) ? roles : [roles];
      const currentRole = normalizeRole(user?.role);
      return allowed.map(normalizeRole).includes(currentRole);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(() => ({
    token,
    user,
    role: normalizeRole(user?.role),
    hydrating,
    hydrateSession,
    setSession,
    logout,
    hasRole,
    isStaff: isStaffRole(user?.role),
    getRedirectPath: () => getRoleRedirectPath(user?.role),
  }), [token, user, hydrating, hydrateSession, setSession, logout, hasRole]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
