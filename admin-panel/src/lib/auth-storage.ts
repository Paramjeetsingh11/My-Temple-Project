'use client';

export type StoredUser = {
  id?: number | string;
  name?: string;
  email?: string;
  role?: string;
  internalRole?: string;
  [key: string]: unknown;
};

export const PUBLIC_APP_URL = process.env.NEXT_PUBLIC_PUBLIC_APP_URL || 'http://localhost:8081';

export function normalizeRole(role?: string | null): string | null {
  if (!role) return null;
  const normalized = String(role).toLowerCase().replace(/-/g, '_');
  if (normalized === 'admin') return 'super_admin';
  if (normalized === 'user') return 'devotee';
  if (normalized === 'verification_officer') return 'field_verification_officer';
  return normalized;
}

export function getRoleRedirectPath(role?: string | null): string {
  switch (normalizeRole(role)) {
    case 'super_admin':
      return '/super-admin/dashboard';
    case 'trustee':
      return '/trustee/dashboard';
    case 'operator':
      return '/operator/dashboard';
    case 'field_verification_officer':
      return '/verifier/assignments';
    default:
      return `${PUBLIC_APP_URL}/login`;
  }
}

export function isStaffRole(role?: string | null): boolean {
  return ['super_admin', 'trustee', 'operator', 'field_verification_officer'].includes(normalizeRole(role) || '');
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;

  try {
    const storedUser = localStorage.getItem('user');

    if (!storedUser || storedUser === 'undefined') {
      return null;
    }

    const parsed = JSON.parse(storedUser);
    return { ...parsed, role: normalizeRole(parsed.role) || parsed.role };
  } catch (error) {
    console.error('Error parsing stored user:', error);
    localStorage.removeItem('user');
    return null;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export function storeSession(token: string, user: StoredUser) {
  if (typeof window === 'undefined') return;
  const normalizedUser = { ...user, role: normalizeRole(user.role) || user.role };
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(normalizedUser));
  if (normalizedUser.role) {
    localStorage.setItem('role', String(normalizedUser.role));
  }
}

export function clearStoredSession() {
  if (typeof window === 'undefined') return;

  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('role');
}

export function redirectToUnifiedLogin(nextPath?: string) {
  if (typeof window === 'undefined') return;
  const next = nextPath || window.location.pathname;
  const loginUrl = new URL('/login', PUBLIC_APP_URL);
  if (next && next !== '/login') {
    loginUrl.searchParams.set('next', next);
  }
  window.location.href = loginUrl.toString();
}

export function redirectToPublicLogin() {
  if (typeof window === 'undefined') return;
  window.location.href = `${PUBLIC_APP_URL}/login`;
}
