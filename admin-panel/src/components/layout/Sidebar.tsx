'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getStoredUser } from '@/lib/auth-storage';
import { 
  LayoutDashboard, 
  Building2, 
  CheckSquare, 
  Calendar, 
  Heart, 
  Users, 
  Settings,
  Clock,
  Zap
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, roles: ['admin', 'trustee', 'operator'] },
  { name: 'Temples', href: '/temples', icon: Building2, roles: ['admin', 'trustee', 'operator'] },
  { name: 'Approvals', href: '/approvals', icon: CheckSquare, roles: ['admin', 'trustee', 'operator'] },
  { name: 'Bookings', href: '/bookings', icon: Calendar, roles: ['admin', 'trustee'] },
  { name: 'Donations', href: '/donations', icon: Heart, roles: ['admin', 'trustee'] },
  { name: 'Aarti', href: '/aarti', icon: Clock, roles: ['admin', 'trustee', 'operator'] },
  { name: 'Events', href: '/events', icon: Zap, roles: ['admin', 'trustee', 'operator'] },
  { name: 'Users', href: '/users', icon: Users, roles: ['admin'] },
  { name: 'Assignments', href: '/assignments', icon: Users, roles: ['admin'] },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['admin'] },
];

export function Sidebar() {
  const pathname = usePathname() || '';
  const [role, setRole] = useState<string | null>(null);
  const [isSessionRestored, setIsSessionRestored] = useState(false);

  useEffect(() => {
    const user = getStoredUser();
    setRole(typeof user?.role === 'string' ? user.role : null);
    setIsSessionRestored(true);
  }, []);

  const filteredItems = role ? navItems.filter(item => item.roles.includes(role)) : [];

  return (
    <div className="w-64 bg-white border-r min-h-screen flex flex-col hidden md:flex">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-orange-600">Tirtha Kshetra</h1>
        <p className="text-sm text-gray-500">Admin Portal</p>
      </div>
      <nav className="flex-1 px-4 space-y-2">
        {!isSessionRestored && (
          <div className="px-4 py-3 text-sm text-gray-400">Loading navigation...</div>
        )}
        {filteredItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive 
                  ? 'bg-orange-50 text-orange-600 font-medium' 
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <item.icon className={`w-5 h-5 ${isActive ? 'text-orange-600' : 'text-gray-400'}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
