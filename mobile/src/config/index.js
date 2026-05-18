import { Platform } from 'react-native';
import Constants from 'expo-constants';

export const APP_SCHEME = 'tirthakshetra';
export const AUTH_SUCCESS_PATH = 'auth/success';
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
export const EXPO_AUTH_PROXY_URL = process.env.EXPO_PUBLIC_EXPO_AUTH_PROXY_URL;
export const EXPO_PROJECT_FULL_NAME =
  process.env.EXPO_PUBLIC_EXPO_PROJECT_FULL_NAME ||
  Constants.expoConfig?.extra?.authSessionProxyFullName ||
  Constants.expoConfig?.originalFullName ||
  (Constants.expoConfig?.owner && Constants.expoConfig?.slug
    ? `@${Constants.expoConfig.owner}/${Constants.expoConfig.slug}`
    : null);

const getExpoHost = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoClient?.hostUri ||
    Constants.linkingUri ||
    Constants.manifest?.debuggerHost;

  if (!hostUri) return null;

  return hostUri.replace(/^https?:\/\//, '').replace(/^exp:\/\//, '').split(':')[0];
};

const getDevServerHost = () => {
  const host = getExpoHost();
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  return host;
};

export const getApiUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  if (Platform.OS === 'web') return 'http://localhost:5000/api';

  const lanIp = getDevServerHost();
  if (lanIp) {
    return `http://${lanIp}:5000/api`;
  }

  if (__DEV__) {
    console.warn('Unable to infer LAN API host. Set EXPO_PUBLIC_API_URL to your backend API URL.');
  }

  return 'http://localhost:5000/api';
};

export const getAdminPanelUrl = () => {
  if (process.env.EXPO_PUBLIC_ADMIN_URL) return process.env.EXPO_PUBLIC_ADMIN_URL.replace(/\/$/, '');

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    if (port === '8081' || port === '19006') return `${protocol}//${hostname}:3000`;
    return `${protocol}//${window.location.host}`;
  }

  return 'http://localhost:3000';
};

export const getExpoAuthProxyUrl = (AuthSession, configuredProxyUrl) => {
  if (configuredProxyUrl) return configuredProxyUrl.replace(/\/$/, '');
  if (EXPO_AUTH_PROXY_URL) return EXPO_AUTH_PROXY_URL.replace(/\/$/, '');
  if (Constants.expoConfig?.extra?.authSessionProxyUrl) {
    return Constants.expoConfig.extra.authSessionProxyUrl.replace(/\/$/, '');
  }
  if (EXPO_PROJECT_FULL_NAME) {
    return `https://auth.expo.io/${EXPO_PROJECT_FULL_NAME}`;
  }

  try {
    return AuthSession.getRedirectUrl().replace(/\/$/, '');
  } catch (err) {
    console.warn('Expo AuthSession proxy URL unavailable:', err);
  }

  return null;
};

export const getNativeRedirectUri = (AuthSession) =>
  AuthSession.makeRedirectUri({
    scheme: APP_SCHEME,
    path: AUTH_SUCCESS_PATH,
    native: `${APP_SCHEME}://${AUTH_SUCCESS_PATH}`,
  });
