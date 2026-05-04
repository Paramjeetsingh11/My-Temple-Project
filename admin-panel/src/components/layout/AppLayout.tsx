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
    const isLoginPage = pathname === '/login';

    if (!token && !isLoginPage) {
      router.push('/login');
    } else if (token) {
      const user = userStr ? JSON.parse(userStr) : null;
      
      // If user role is just 'user', they shouldn't be in the admin panel
      if (user && user.role === 'user') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login?error=unauthorized');
      } else if (isLoginPage) {
        router.push('/');
      } else {
        setIsAuthChecked(true);
      }
    } else {
      setIsAuthChecked(true);
    }
  }, [pathname, router]);


  if (!isAuthChecked && pathname !== '/login') {
    return <div className="h-screen w-screen flex items-center justify-center bg-gray-50">Loading...</div>;
  }

  if (pathname === '/login') {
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

