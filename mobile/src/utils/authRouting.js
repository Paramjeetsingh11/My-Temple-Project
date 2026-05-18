import { Platform } from 'react-native';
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

export const redirectAfterAuth = (navigation, user) => {
  const path = user?.redirectPath || getRoleRedirectPath(user?.role);

  if (isDevoteeRole(user?.role)) {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
    return path;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.assign(`${getAdminPanelUrl()}${path}`);
    return path;
  }

  navigation.reset({
    index: 0,
    routes: [{ name: 'Login', params: { notice: 'Staff dashboards are available on web.' } }],
  });
  return path;
};
