'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Users, Trash2 } from 'lucide-react';

export default function TrusteeOperatorsPage() {
  const [operators, setOperators] = useState<any[]>([]);
  const [temples, setTemples] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [operatorId, setOperatorId] = useState('');
  const [templeId, setTempleId] = useState('');
  const [search, setSearch] = useState('');

  const loadData = async () => {
    try {
      const [operatorData, templeData, userData] = await Promise.all([
        api.getTrusteeOperators(),
        api.getTrusteeTemples(),
        api.getAvailableOperators(),
      ]);
      setOperators(Array.isArray(operatorData) ? operatorData : []);
      setTemples(Array.isArray(templeData) ? templeData : []);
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

  const filteredOperators = operators.filter((operator) => {
    const value = search.toLowerCase();
    return (
      operator.operator_name?.toLowerCase().includes(value) ||
      operator.operator_email?.toLowerCase().includes(value) ||
      operator.temple_name?.toLowerCase().includes(value)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Operator Management</h2>
        <p className="text-gray-500 mt-1">Assign operators only within your trustee-owned temple ecosystem.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5 text-orange-600" />
            Assign Operator
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto]">
          <select className="h-11 rounded-md bg-gray-50 px-3 text-sm" value={operatorId} onChange={(event) => setOperatorId(event.target.value)}>
            <option value="">Select operator</option>
            {users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
          </select>
          <select className="h-11 rounded-md bg-gray-50 px-3 text-sm" value={templeId} onChange={(event) => setTempleId(event.target.value)}>
            <option value="">Select temple</option>
            {temples.map((temple) => <option key={temple.id} value={temple.id}>{temple.name}</option>)}
          </select>
          <Button onClick={assignOperator} className="bg-orange-600 hover:bg-orange-700 text-white">Assign</Button>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-gray-500" />
          <span className="font-semibold">{operators.length} Active Assignments</span>
        </div>
        <Input className="max-w-sm" placeholder="Search operators or temples" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>

      <div className="grid gap-4">
        {filteredOperators.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">No operators assigned yet.</CardContent>
          </Card>
        ) : filteredOperators.map((operator) => (
          <Card key={operator.id}>
            <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold text-gray-900">{operator.operator_name}</p>
                <p className="text-sm text-gray-500">{operator.operator_email}</p>
                <p className="text-sm text-orange-700 mt-1">{operator.temple_name}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">{operator.status}</Badge>
                <Button variant="outline" className="text-red-700 border-red-200 hover:bg-red-50" onClick={() => removeOperator(operator.id)}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remove
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
