'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    const isPublicPage = pathname === '/login' || pathname.startsWith('/auth/');
    const markAuthChecked = () => setTimeout(() => setIsAuthChecked(true), 0);

    if (!token && !isPublicPage) {
      router.push('/login');
    } else if (token) {
      const user = userStr ? JSON.parse(userStr) : null;
      
      // If user role is just 'user', they shouldn't be in the admin panel
      if (user && user.role === 'user') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        
        window.location.href = 'tirthakshetra://';
        router.replace('/auth/success?redirect=user_app');
      } else if (pathname === '/login') {
        router.push('/');
      } else {
        markAuthChecked();
      }
    } else {
      markAuthChecked();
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
