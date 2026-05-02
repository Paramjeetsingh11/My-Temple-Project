'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { StatCard } from '@/components/ui/StatCard';
import { ChartCard } from '@/components/ui/ChartCard';
import { Building2, Users, Calendar, Heart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const data = await api.getStats();
        setStats(data);
      } catch (err) {
        console.error('Failed to load stats', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading) return <div className="p-8">Loading dashboard...</div>;
  
  if (!stats) return <div className="p-8">Failed to load stats. Please check backend.</div>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard Overview</h2>
        <p className="text-gray-500 mt-1">Here's what's happening on your platform today.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Temples" value={stats.temples} icon={Building2} trend="+4%" description="from last month" />
        <StatCard title="Total Users" value={stats.users} icon={Users} trend="+12%" description="from last month" />
        <StatCard title="Total Bookings" value={stats.bookings} icon={Calendar} trend="+2%" description="from last month" />
        <StatCard title="Total Donations" value={`₹${stats.donations}`} icon={Heart} trend="+8%" description="from last month" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Platform Growth (Users/Donations)" data={stats.chartData} />
        
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-medium">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                <p className="text-sm">New user <span className="font-medium">Rahul</span> registered.</p>
                <span className="text-xs text-gray-400 ml-auto">2h ago</span>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <p className="text-sm">Donation of <span className="font-medium">₹500</span> received for <span className="font-medium">Kedarnath</span>.</p>
                <span className="text-xs text-gray-400 ml-auto">4h ago</span>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <p className="text-sm">Update for <span className="font-medium">Badrinath</span> pending approval.</p>
                <span className="text-xs text-gray-400 ml-auto">1d ago</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
