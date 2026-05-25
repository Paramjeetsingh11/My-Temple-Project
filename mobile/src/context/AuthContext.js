import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { authService } from '../api/services';
import { getRoleRedirectPath, isDevoteeRole, normalizeRole } from '../utils/authRouting';

const AuthContext = createContext(null);

const parseStoredUser = (value) => {
  if (!value || value === 'undefined') return null;
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch (_err) {
    return null;
  }
};

const decodeJwtRole = (value) => {
  try {
    const payload = value?.split?.('.')[1];
    if (!payload || typeof atob !== 'function') return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(base64));
    return decoded.role || decoded.Role || decoded.userRole || decoded.user_type || decoded.accountType || null;
  } catch (_err) {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [hydrating, setHydrating] = useState(true);
  const [error, setError] = useState(null);

  const persistSession = useCallback(async (nextToken, nextUser) => {
    if (!nextToken || !nextUser) {
      throw new Error('Invalid authentication response from server');
    }

    const storedRole = normalizeRole(nextUser.role);
    console.log('AUTH ROLE:', nextUser.role);
    console.log('JWT ROLE:', decodeJwtRole(nextToken));
    console.log('STORED ROLE:', storedRole);

    await AsyncStorage.setItem('token', nextToken);
    await AsyncStorage.setItem('user', JSON.stringify(nextUser));
    await AsyncStorage.setItem('role', storedRole);
    apiClient.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
    setToken(nextToken);
    setUser(nextUser);
    setError(null);
    return nextUser;
  }, []);

  const clearSession = useCallback(async () => {
    await AsyncStorage.multiRemove(['token', 'user', 'role']);
    delete apiClient.defaults.headers.common.Authorization;
    setToken(null);
    setUser(null);
  }, []);

  const hydrateSession = useCallback(async () => {
    setHydrating(true);
    try {
      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = parseStoredUser(await AsyncStorage.getItem('user'));

      if (!storedToken) {
        await clearSession();
        return null;
      }

      apiClient.defaults.headers.common.Authorization = `Bearer ${storedToken}`;
      const freshUser = await authService.getMe();
      const nextUser = freshUser || storedUser;

      if (!nextUser) {
        await clearSession();
        return null;
      }

      await persistSession(storedToken, nextUser);
      return nextUser;
    } catch (err) {
      setError(err?.message || 'Session expired. Please login again.');
      await clearSession();
      return null;
    } finally {
      setHydrating(false);
    }
  }, [clearSession, persistSession]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(async (email, password) => {
    const authData = await authService.login(email, password);
    if (!authData?.token || !authData?.user) {
      return authData;
    }
    await persistSession(authData.token, authData.user);
    return authData;
  }, [persistSession]);

  const verifyOtp = useCallback(async (email, otp) => {
    const authData = await authService.verifyOtp(email, otp);
    await persistSession(authData.token, authData.user);
    return authData;
  }, [persistSession]);

  const logout = useCallback(async (navigation) => {
    await clearSession();
    if (navigation) {
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    }
  }, [clearSession]);

  const hasRole = useCallback(
    (roles) => {
      const allowed = Array.isArray(roles) ? roles : [roles];
      return allowed.map(normalizeRole).includes(normalizeRole(user?.role));
    },
    [user]
  );

  const value = useMemo(() => ({
    token,
    user,
    role: normalizeRole(user?.role),
    hydrating,
    error,
    login,
    verifyOtp,
    logout,
    hydrateSession,
    persistSession,
    clearSession,
    hasRole,
    isDevotee: isDevoteeRole(user?.role),
    getRedirectPath: () => getRoleRedirectPath(user?.role),
  }), [token, user, hydrating, error, login, verifyOtp, logout, hydrateSession, persistSession, clearSession, hasRole]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
