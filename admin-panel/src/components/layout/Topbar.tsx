'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Search, User, LogOut } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { clearStoredSession, getStoredUser, type StoredUser } from '@/lib/auth-storage';

export function Topbar() {
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  const handleLogout = () => {
    try {
      clearStoredSession();
      localStorage.clear();
      sessionStorage.clear();
      toast.success('Logged out successfully');
      // Use window.location for a full reload to clear all states
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout error:', error);
      window.location.href = '/login';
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
        <button className="relative p-2 rounded-full hover:bg-gray-100 transition-colors">
          <Bell className="w-5 h-5 text-gray-600" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>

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
