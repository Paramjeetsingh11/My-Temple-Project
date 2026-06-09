'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getStoredUser, normalizeRole } from '@/lib/auth-storage';
import { 
  LayoutDashboard, 
  Building2, 
  CheckSquare, 
  Heart, 
  Users, 
  Settings,
  Clock,
  Zap,
  ShieldCheck,
  BarChart3,
  FileClock,
  Siren,
  Images,
  Send,
  Bell,
  ClipboardCheck,
  MapPinned
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/super-admin/dashboard', icon: LayoutDashboard, roles: ['super_admin'] },
  { name: 'Temple Registry', href: '/temples', icon: Building2, roles: ['super_admin'] },
  { name: 'Trustee Reviews', href: '/trustee-applications', icon: ShieldCheck, roles: ['super_admin'] },
  { name: 'Verification Officers', href: '/verification-officers', icon: Users, roles: ['super_admin'] },
  { name: 'Verification Requests', href: '/verification-requests', icon: ClipboardCheck, roles: ['super_admin'] },
  { name: 'Verification Review', href: '/verification-review', icon: MapPinned, roles: ['super_admin'] },
  { name: 'Trustees', href: '/users', icon: Users, roles: ['super_admin'] },
  { name: 'Platform Analytics', href: '/super-admin/dashboard', icon: BarChart3, roles: ['super_admin'] },
  { name: 'Media Gallery', href: '/media-gallery', icon: Images, roles: ['super_admin'] },
  { name: 'Audit Logs', href: '/approvals', icon: FileClock, roles: ['super_admin'] },
  { name: 'Notifications', href: '/notifications', icon: Bell, roles: ['super_admin'] },
  { name: 'Emergency Access', href: '/settings', icon: Siren, roles: ['super_admin'] },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['super_admin'] },

  { name: 'Dashboard', href: '/trustee/dashboard', icon: LayoutDashboard, roles: ['trustee'] },
  { name: 'My Temples', href: '/temples', icon: Building2, roles: ['trustee'] },
  { name: 'Operators', href: '/operators', icon: Users, roles: ['trustee'] },
  { name: 'Pending Approvals', href: '/approvals', icon: CheckSquare, roles: ['trustee'] },
  { name: 'Published Content', href: '/published-content', icon: FileClock, roles: ['trustee'] },
  { name: 'Aarti', href: '/aarti', icon: Clock, roles: ['trustee'] },
  { name: 'Events', href: '/events', icon: Zap, roles: ['trustee'] },
  { name: 'Donations', href: '/donations', icon: Heart, roles: ['trustee'] },
  { name: 'Temple Content', href: '/temples', icon: Building2, roles: ['trustee'] },
  { name: 'Media Gallery', href: '/media-gallery', icon: Images, roles: ['trustee'] },
  { name: 'Notifications', href: '/notifications', icon: Bell, roles: ['trustee'] },
  { name: 'Verification Status', href: '/trustee/verification-status', icon: ShieldCheck, roles: ['trustee'] },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['trustee'] },

  { name: 'My Assignments', href: '/verifier/assignments', icon: MapPinned, roles: ['field_verification_officer'] },
  { name: 'Notifications', href: '/notifications', icon: Bell, roles: ['field_verification_officer'] },

  { name: 'Dashboard', href: '/operator/dashboard', icon: LayoutDashboard, roles: ['operator'] },
  { name: 'My Assigned Temples', href: '/temples', icon: Building2, roles: ['operator'] },
  { name: 'Submit Temple Update', href: '/approvals', icon: Send, roles: ['operator'] },
  { name: 'Submit Aarti', href: '/aarti', icon: Clock, roles: ['operator'] },
  { name: 'Submit Event', href: '/events', icon: Zap, roles: ['operator'] },
  { name: 'Submit Media', href: '/media-gallery', icon: Images, roles: ['operator'] },
  { name: 'My Requests', href: '/approvals', icon: FileClock, roles: ['operator'] },
  { name: 'Notifications', href: '/notifications', icon: Bell, roles: ['operator'] },
];

export function Sidebar() {
  const pathname = usePathname() || '';
  const [role, setRole] = useState<string | null>(null);
  const [isSessionRestored, setIsSessionRestored] = useState(false);

  useEffect(() => {
    const user = getStoredUser();
    setRole(typeof user?.role === 'string' ? normalizeRole(user.role) : null);
    setIsSessionRestored(true);
  }, []);

  const filteredItems = role ? navItems.filter(item => item.roles.includes(role)) : [];

  return (
    <div className="w-64 bg-white border-r min-h-screen flex flex-col hidden md:flex">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-orange-600">Tirtha Kshetra</h1>
        <p className="text-sm text-gray-500">Temple Platform</p>
      </div>
      <nav className="flex-1 px-4 space-y-2">
        {!isSessionRestored && (
          <div className="px-4 py-3 text-sm text-gray-400">Loading navigation...</div>
        )}
        {filteredItems.map((item) => {
          const isActive = pathname === item.href || (item.href.includes('?') && item.href.startsWith(pathname));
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
