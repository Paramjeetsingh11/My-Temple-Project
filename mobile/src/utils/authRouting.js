import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAdminPanelUrl } from '../config';

export const ROLE_REDIRECTS = {
  user: '/app/home',
  devotee: '/app/home',
  trustee: '/trustee/dashboard',
  operator: '/operator/dashboard',
  admin: '/super-admin/dashboard',
  super_admin: '/super-admin/dashboard',
};

export const normalizeRole = (role) => {
  if (!role) return 'user';
  return String(role).toLowerCase().replace(/-/g, '_');
};

export const getRoleRedirectPath = (role) => ROLE_REDIRECTS[normalizeRole(role)] || '/app/home';

export const isDevoteeRole = (role) => {
  const normalized = normalizeRole(role);
  return normalized === 'user' || normalized === 'devotee';
};

export const redirectAfterAuth = async (navigation, user) => {
  const normalizedRole = normalizeRole(user?.role);
  const path = getRoleRedirectPath(normalizedRole);

  console.log('AUTH ROLE:', user?.role);
  console.log('STORED ROLE:', normalizedRole);
  console.log('REDIRECT TARGET:', path);

  if (isDevoteeRole(normalizedRole)) {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
    return path;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const token = await AsyncStorage.getItem('token');
    const authSuccessUrl = new URL('/auth/success', getAdminPanelUrl());
    if (token) authSuccessUrl.searchParams.set('token', token);
    authSuccessUrl.searchParams.set('user', encodeURIComponent(JSON.stringify(user)));
    authSuccessUrl.searchParams.set('redirect', path);
    window.location.assign(authSuccessUrl.toString());
    return path;
  }

  navigation.reset({
    index: 0,
    routes: [{ name: 'Login', params: { notice: 'Staff dashboards are available on web.' } }],
  });
  return path;
};
