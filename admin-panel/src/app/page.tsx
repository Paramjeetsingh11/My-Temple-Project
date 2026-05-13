'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { getStoredToken, getStoredUser } from '@/lib/auth-storage';
import { StatCard } from '@/components/ui/StatCard';
import { ChartCard } from '@/components/ui/ChartCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, Calendar, CheckSquare, Clock, Heart, Users, Zap, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  const loadStats = async (retryCount = 0) => {
    setLoading(true);
    setError(null);
    try {
      const storedUser = getStoredUser();
      setUser(storedUser);

      const token = getStoredToken();
      if (!token) {
        if (retryCount < 2) {
          setTimeout(() => loadStats(retryCount + 1), 500);
          return;
        }
        setError("No authentication token found. Please log in again.");
        setLoading(false);
        return;
      }

      const data = await api.getStats();
      setStats(data);
    } catch (err: any) {
      console.error('[DASHBOARD] Fetch error:', err.message);
      setError(err.message === 'Unauthorized' ? 'Session expired' : err.message || "Failed to load dashboard stats");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const isAdmin = user?.role === 'admin';
  const isTrustee = user?.role === 'trustee';
  const isOperator = user?.role === 'operator';

  if (loading && !stats) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-10 bg-gray-200 rounded-md w-1/4"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-gray-200 rounded-xl"></div>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-gray-200 rounded-xl"></div>
          <div className="h-64 bg-gray-200 rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-red-100 p-8 text-center">
        <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
        <h3 className="text-xl font-bold text-gray-900">Dashboard Unavailable</h3>
        <p className="text-gray-500 mt-2 max-w-md">{error}</p>
        <Button 
          variant="outline" 
          className="mt-6 flex items-center gap-2"
          onClick={() => loadStats()}
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Welcome, {user?.name}</h2>
          <p className="text-gray-500 mt-1">
            {isAdmin ? "Platform Overview" : isTrustee ? "Temple Management Overview" : "Operational Dashboard"}
          </p>
        </div>
        <div className="text-sm font-semibold px-4 py-2 bg-orange-100 text-orange-700 rounded-full flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
          {isAdmin ? 'SUPER_ADMIN' : isTrustee ? 'TRUSTEE' : isOperator ? 'OPERATOR' : user?.role}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {isAdmin && <StatCard title="Total Users" value={stats?.users || 0} icon={Users} trend="+12%" description="from last month" />}
        
        <StatCard 
          title={isAdmin ? "Total Temples" : "Assigned Temples"} 
          value={stats?.temples || 0} 
          icon={Building2} 
          trend={isAdmin ? "+4%" : undefined} 
          description={isAdmin ? "from last month" : "currently managing"} 
        />
        
        {(isAdmin || isTrustee) && (
          <StatCard 
            title="Pending Approvals" 
            value={stats?.approvals || 0} 
            icon={CheckSquare} 
            trend={stats?.approvals > 5 ? "High" : "Normal"} 
            description="requires attention" 
          />
        )}

        {isOperator && (
          <>
            <StatCard title="Aarti Today" value="3" icon={Clock} description="scheduled rituals" />
            <StatCard title="Upcoming Events" value="1" icon={Zap} description="temple festivities" />
          </>
        )}

        {(isAdmin || isTrustee) && (
          <StatCard title="Total Donations" value={`₹${stats?.donations || 0}`} icon={Heart} trend="+8%" description="this month" />
        )}
        
        {isAdmin && <StatCard title="Total Bookings" value={stats?.bookings || 0} icon={Calendar} trend="+2%" description="platform-wide" />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title={isAdmin ? "Platform Growth" : "Activity Trends"} data={stats?.chartData || []} />
        
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-medium">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                <p className="text-sm">
                  {isAdmin ? "New user Rahul registered." : "Operator submitted a timing change."}
                </p>
                <span className="text-xs text-gray-400 ml-auto">2h ago</span>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <p className="text-sm">Donation of <span className="font-medium">₹500</span> received.</p>
                <span className="text-xs text-gray-400 ml-auto">4h ago</span>
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <p className="text-sm">Update for <span className="font-medium">Kedarnath</span> pending approval.</p>
                <span className="text-xs text-gray-400 ml-auto">1d ago</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
