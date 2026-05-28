'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Users, Trash2, PauseCircle, PlayCircle, Shield } from 'lucide-react';

function getStatusBadge(status: string) {
  switch (status?.toLowerCase()) {
    case 'active':
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
          Active
        </Badge>
      );
    case 'inactive':
      return (
        <Badge className="bg-amber-50 text-amber-700 border border-amber-200 capitalize">
          Suspended
        </Badge>
      );
    case 'removed':
      return (
        <Badge className="bg-red-50 text-red-700 border border-red-200 capitalize">
          Removed
        </Badge>
      );
    default:
      return (
        <Badge className="bg-gray-50 text-gray-600 border border-gray-200 capitalize">
          {status || 'Unknown'}
        </Badge>
      );
  }
}

export default function TrusteeOperatorsPage() {
  const [operators, setOperators] = useState<any[]>([]);
  const [temples, setTemples] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [operatorId, setOperatorId] = useState('');
  const [templeId, setTempleId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState<Record<number, boolean>>({});

  const loadData = async () => {
    try {
      const [operatorData, templeData, userData] = await Promise.all([
        api.getTrusteeOperators(),
        api.getTrusteeTemples(),
        api.getAvailableOperators(),
      ]);
      setOperators(Array.isArray(operatorData) ? operatorData : []);
      
      // Deduplicate by ID — guard against duplicate temple entries
      const uniqueTemples: any[] = [];
      const templeIds = new Set<number>();
      (Array.isArray(templeData) ? templeData : []).forEach((t: any) => {
        if (t && t.id && !templeIds.has(t.id)) {
          templeIds.add(t.id);
          uniqueTemples.push(t);
        }
      });
      setTemples(uniqueTemples);
      
      setUsers(Array.isArray(userData) ? userData : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load trustee operators');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignOperator = async () => {
    if (!operatorId || !templeId) {
      toast.error('Select an operator and one of your temples');
      return;
    }
    try {
      await api.assignTrusteeOperator({ operator_id: Number(operatorId), temple_id: Number(templeId) });
      toast.success('Operator assigned to your temple');
      setOperatorId('');
      setTempleId('');
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to assign operator');
    }
  };

  const removeOperator = async (id: number) => {
    try {
      await api.removeTrusteeOperator(id);
      toast.success('Operator assignment removed');
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to remove operator');
    }
  };

  const suspendOperator = async (operatorUserId: number) => {
    setLoading(prev => ({ ...prev, [operatorUserId]: true }));
    try {
      await api.suspendTrusteeOperator(operatorUserId);
      toast.success('Operator suspended. Their session is immediately blocked.');
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to suspend operator');
    } finally {
      setLoading(prev => ({ ...prev, [operatorUserId]: false }));
    }
  };

  const reactivateOperator = async (operatorUserId: number) => {
    setLoading(prev => ({ ...prev, [operatorUserId]: true }));
    try {
      await api.reactivateTrusteeOperator(operatorUserId);
      toast.success('Operator reactivated. They can now access their assigned temples.');
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reactivate operator');
    } finally {
      setLoading(prev => ({ ...prev, [operatorUserId]: false }));
    }
  };

  const filteredOperators = operators.filter((operator) => {
    const value = search.toLowerCase();
    return (
      operator.operator_name?.toLowerCase().includes(value) ||
      operator.operator_email?.toLowerCase().includes(value) ||
      operator.temple_name?.toLowerCase().includes(value)
    );
  });

  const activeCount = operators.filter(o => o.status?.toLowerCase() === 'active').length;
  const suspendedCount = operators.filter(o => o.status?.toLowerCase() === 'inactive').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Operator Management</h2>
        <p className="text-gray-500 mt-1">
          Assign, suspend, or reactivate operators within your trustee-owned temple ecosystem.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Total Assignments</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{operators.length}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Active Operators</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Suspended</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{suspendedCount}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">My Temples</p>
            <p className="text-2xl font-bold text-blue-700 mt-1">{temples.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Assign Operator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5 text-orange-600" />
            Assign Operator to Temple
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto]">
          <select
            className="h-11 rounded-md border border-gray-200 bg-gray-50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            value={operatorId}
            onChange={(event) => setOperatorId(event.target.value)}
          >
            <option value="">Select operator</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
          <select
            className="h-11 rounded-md border border-gray-200 bg-gray-50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            value={templeId}
            onChange={(event) => setTempleId(event.target.value)}
          >
            <option value="">Select your temple</option>
            {temples.map((temple) => (
              <option key={temple.id} value={temple.id}>
                {temple.name}
              </option>
            ))}
          </select>
          <Button onClick={assignOperator} className="bg-orange-600 hover:bg-orange-700 text-white">
            Assign
          </Button>
        </CardContent>
      </Card>

      {/* Operators List */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-gray-500" />
          <span className="font-semibold text-gray-700">
            {activeCount} Active · {suspendedCount} Suspended
          </span>
        </div>
        <Input
          className="max-w-sm"
          placeholder="Search operators or temples..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {filteredOperators.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No operators assigned yet. Use the form above to assign operators.
            </CardContent>
          </Card>
        ) : (
          filteredOperators.map((operator) => {
            const isSuspended = operator.status?.toLowerCase() === 'inactive';
            const isLoading = loading[operator.operator_id];

            return (
              <Card
                key={operator.id}
                className={`transition-all duration-200 ${isSuspended ? 'opacity-75 border-amber-200 bg-amber-50/30' : 'hover:shadow-md'}`}
              >
                <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold ${isSuspended ? 'bg-amber-100 text-amber-700' : 'bg-orange-100 text-orange-700'}`}>
                      {operator.operator_name?.charAt(0)?.toUpperCase() || 'O'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-gray-900">{operator.operator_name}</p>
                        {isSuspended && (
                          <span className="text-xs text-amber-600 font-medium">(Session Blocked)</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500">{operator.operator_email}</p>
                      <p className="text-sm text-orange-700 font-medium mt-0.5">
                        <Shield className="h-3 w-3 inline mr-1" />
                        {operator.temple_name}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {getStatusBadge(operator.status)}

                    {isSuspended ? (
                      <Button
                        variant="outline"
                        className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        onClick={() => reactivateOperator(operator.operator_id)}
                        disabled={isLoading}
                      >
                        <PlayCircle className="h-4 w-4 mr-2" />
                        {isLoading ? 'Reactivating...' : 'Reactivate'}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        className="text-amber-700 border-amber-200 hover:bg-amber-50"
                        onClick={() => suspendOperator(operator.operator_id)}
                        disabled={isLoading}
                      >
                        <PauseCircle className="h-4 w-4 mr-2" />
                        {isLoading ? 'Suspending...' : 'Suspend'}
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      className="text-red-700 border-red-200 hover:bg-red-50"
                      onClick={() => removeOperator(operator.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Remove
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
