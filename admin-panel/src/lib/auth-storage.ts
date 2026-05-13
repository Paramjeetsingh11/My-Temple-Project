'use client';

export type StoredUser = {
  id?: number | string;
  name?: string;
  email?: string;
  role?: string;
  [key: string]: unknown;
};

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;

  try {
    const storedUser = localStorage.getItem('user');

    if (!storedUser || storedUser === 'undefined') {
      return null;
    }

    return JSON.parse(storedUser);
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

export function clearStoredSession() {
  if (typeof window === 'undefined') return;

  localStorage.removeItem('token');
  localStorage.removeItem('user');
}
