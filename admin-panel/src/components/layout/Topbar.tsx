'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Search, User, LogOut } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getStoredUser, type StoredUser } from '@/lib/auth-storage';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export function Topbar() {
  const auth = useAuth();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadUnreadCount = async () => {
      try {
        const result = await api.getNotificationUnreadCount();
        const count = typeof result?.count === 'number' ? result.count : Number(result?.data?.count || 0);
        if (isMounted) setUnreadCount(count);
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('[NOTIFICATIONS] Unable to load unread count:', error);
        }
      }
    };

    loadUnreadCount();
    const interval = window.setInterval(loadUnreadCount, 60000);
    return () => {
      isMounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const handleLogout = () => {
    try {
      auth.logout();
      toast.success('Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      auth.logout();
    }
  };

  return (
    <header className="h-20 bg-white border-b px-8 flex items-center justify-between sticky top-0 z-10">
      <div className="flex items-center bg-gray-100 rounded-full px-4 py-2 w-96">
        <Search className="w-4 h-4 text-gray-400" />
        <input 
          type="text" 
          placeholder="Search..." 
          className="bg-transparent border-none focus:outline-none ml-2 text-sm w-full"
        />
      </div>

      <div className="flex items-center space-x-6">
        <Link href="/notifications" className="relative p-2 rounded-full hover:bg-gray-100 transition-colors" title="Notifications">
          <Bell className="w-5 h-5 text-gray-600" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-600 text-white text-[10px] leading-5 text-center rounded-full">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="flex items-center space-x-3 pl-4 border-l">
          <Link href="/profile" className="flex items-center space-x-3 cursor-pointer hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-orange-600" />
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-medium">{user?.name || 'Guest'}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role || 'Guest'}</p>
            </div>
          </Link>

          <button 
            onClick={handleLogout}
            className="p-2 ml-2 text-gray-400 hover:text-red-600 transition-colors"
            title="Log out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
