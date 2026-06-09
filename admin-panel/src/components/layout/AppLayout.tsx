'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { clearStoredSession, getRoleRedirectPath, isStaffRole, normalizeRole, redirectToUnifiedLogin } from '@/lib/auth-storage';
import { useAuth } from '@/context/AuthContext';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const auth = useAuth();

  useEffect(() => {
    try {
      const isPublicPage = pathname === '/login' || pathname.startsWith('/auth/');
      const markAuthChecked = () => {
        console.log('[AUTH] Sync complete. Token present:', !!auth.token);
        setTimeout(() => setIsAuthChecked(true), 100); // Small delay for browser storage stability
      };

      if (auth.hydrating) return;

      if (!auth.token && !isPublicPage) {
        console.log('[AUTH] No token found, redirecting to login');
        redirectToUnifiedLogin(pathname);
      } else if (auth.token) {
        // Route protection logic
        const currentRole = normalizeRole(auth.user?.role);

        if (!auth.user || !currentRole || !isStaffRole(currentRole)) {
          console.log('[AUTH] Non-staff user detected, redirecting to app');
          clearStoredSession();
          redirectToUnifiedLogin(pathname);
          return;
        }

        // Role-based path restrictions
        const adminOnlyPaths = ['/users', '/trustee-applications', '/verification-officers', '/verification-requests', '/verification-review', '/super-admin/dashboard'];
        const trusteeOnlyPaths = ['/operators', '/bookings', '/donations', '/trustee/verification-status'];
        const verifierOnlyPaths = ['/verifier/assignments'];
        const operationalPaths = ['/temples', '/aarti', '/events', '/operators'];
        const roleDashboards: Record<string, string> = {
          super_admin: '/super-admin/dashboard',
          trustee: '/trustee/dashboard',
          operator: '/operator/dashboard',
          field_verification_officer: '/verifier/assignments',
        };

        if (pathname === '/') {
          router.push(roleDashboards[currentRole] || '/login');
          return;
        }

        const requestedRoleDashboard = Object.entries(roleDashboards).find(([, route]) => route === pathname);
        if (requestedRoleDashboard && requestedRoleDashboard[0] !== currentRole) {
          router.push(roleDashboards[currentRole] || '/login');
          return;
        }
        
        if (currentRole === 'super_admin' && operationalPaths.includes(pathname)) {
          router.push(roleDashboards.super_admin);
          return;
        }

        if (currentRole !== 'field_verification_officer' && verifierOnlyPaths.includes(pathname)) {
          router.push(roleDashboards[currentRole] || '/login');
          return;
        }

        if (currentRole === 'field_verification_officer' && ![...verifierOnlyPaths, '/notifications', '/settings'].includes(pathname)) {
          router.push(roleDashboards.field_verification_officer);
          return;
        }

        if (currentRole === 'operator' && (adminOnlyPaths.includes(pathname) || trusteeOnlyPaths.includes(pathname))) {
          console.warn('[AUTH] Operator attempted to access restricted path:', pathname);
          router.push(roleDashboards.operator);
          return;
        }

        if (currentRole === 'trustee' && adminOnlyPaths.includes(pathname)) {
          console.warn('[AUTH] Trustee attempted to access restricted path:', pathname);
          router.push(roleDashboards.trustee);
          return;
        }

        if (pathname === '/login') {
          console.log('[AUTH] Token found on login page, redirecting to home');
          router.push(getRoleRedirectPath(currentRole));
          markAuthChecked();
        } else {
          markAuthChecked();
        }
      } else {
        markAuthChecked();
      }
    } catch (error) {
      console.error('[AUTH] Layout error:', error);
      clearStoredSession();
      setIsAuthChecked(true);
    }
  }, [pathname, router, auth.hydrating, auth.token, auth.user]);

  if ((auth.hydrating || !isAuthChecked) && !pathname.startsWith('/auth/') && pathname !== '/login') {
    return <div className="h-screen w-screen flex items-center justify-center bg-gray-50">Loading...</div>;
  }

  if (pathname === '/login' || pathname.startsWith('/auth/')) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-gray-50/50 text-slate-900 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50/50 p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
