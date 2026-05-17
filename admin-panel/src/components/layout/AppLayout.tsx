'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { clearStoredSession, getStoredToken, getStoredUser } from '@/lib/auth-storage';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    try {
      const token = getStoredToken();
      const user = getStoredUser();
      const isPublicPage = pathname === '/login' || pathname.startsWith('/auth/');
      const markAuthChecked = () => {
        console.log('[AUTH] Sync complete. Token present:', !!token);
        setTimeout(() => setIsAuthChecked(true), 100); // Small delay for browser storage stability
      };

      if (!token && !isPublicPage) {
        console.log('[AUTH] No token found, redirecting to login');
        router.push('/login');
      } else if (token) {
        // Route protection logic
        const staffRoles = ['admin', 'trustee', 'operator'];
        const currentRole = typeof user?.role === 'string' ? user.role : null;

        if (!user || !currentRole || !staffRoles.includes(currentRole)) {
          console.log('[AUTH] Non-staff user detected, redirecting to app');
          clearStoredSession();
          if (user) {
            window.location.href = 'tirthakshetra://';
          } else {
            router.push('/login');
          }
          return;
        }

        // Role-based path restrictions
        const adminOnlyPaths = ['/users', '/trustee-applications', '/super-admin/dashboard'];
        const trusteeOnlyPaths = ['/operators', '/bookings', '/donations'];
        const operationalPaths = ['/temples', '/aarti', '/events', '/operators'];
        const roleDashboards: Record<string, string> = {
          admin: '/super-admin/dashboard',
          trustee: '/trustee/dashboard',
          operator: '/operator/dashboard',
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
        
        if (currentRole === 'admin' && operationalPaths.includes(pathname)) {
          router.push(roleDashboards.admin);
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
          router.push(roleDashboards[currentRole] || '/');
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
  }, [pathname, router]);

  if (!isAuthChecked && !pathname.startsWith('/auth/') && pathname !== '/login') {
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
