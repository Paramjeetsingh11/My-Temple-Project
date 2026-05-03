'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, Search, User } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function Topbar() {
  const [role, setRole] = useState('admin');

  // We could sync this role with context and call api.login() mock
  const handleRoleChange = (value: string) => {
    setRole(value);
    // In a real app we would update context and re-fetch data based on role here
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
        <Select value={role} onValueChange={handleRoleChange}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">Super Admin</SelectItem>
            <SelectItem value="trustee">Trustee Admin</SelectItem>
            <SelectItem value="operator">Operator</SelectItem>
          </SelectContent>
        </Select>

        <button className="relative p-2 rounded-full hover:bg-gray-100 transition-colors">
          <Bell className="w-5 h-5 text-gray-600" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>

        <Link href="/profile" className="flex items-center space-x-3 pl-4 border-l cursor-pointer hover:opacity-80 transition-opacity">
          <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
            <User className="w-5 h-5 text-orange-600" />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-medium">Admin User</p>
            <p className="text-xs text-gray-500 capitalize">{role}</p>
          </div>
        </Link>
      </div>
    </header>
  );
}
