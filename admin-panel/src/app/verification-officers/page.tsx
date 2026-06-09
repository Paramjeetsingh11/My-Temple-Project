'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export default function VerificationOfficersPage() {
  const [officers, setOfficers] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', service_area: '' });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setOfficers(await api.getVerificationOfficers());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load officers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const createOfficer = async () => {
    try {
      const result = await api.createVerificationOfficer(form);
      toast.success(`Officer created. Temporary password: ${result.tempPassword || 'Temp@123'}`);
      setForm({ name: '', email: '', phone: '', service_area: '' });
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create officer');
    }
  };

  const setStatus = async (userId: number, status: string) => {
    try {
      await api.setVerificationOfficerStatus(userId, status);
      toast.success('Officer status updated');
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update officer');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verification Officers</h1>
        <p className="text-sm text-slate-500 mt-1">Create officers, manage activation, and review current workload.</p>
      </div>

      <div className="grid gap-3 rounded-lg border bg-white p-4 md:grid-cols-5">
        <Input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <Input placeholder="Service area" value={form.service_area} onChange={(e) => setForm({ ...form, service_area: e.target.value })} />
        <Button onClick={createOfficer}><UserPlus className="h-4 w-4 mr-2" />Create</Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="p-3">Officer</th>
              <th className="p-3">Service Area</th>
              <th className="p-3">Workload</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="p-4 text-slate-500" colSpan={5}>Loading officers...</td></tr>
            ) : officers.map((officer) => (
              <tr key={officer.id} className="border-t">
                <td className="p-3"><div className="font-medium">{officer.name}</div><div className="text-slate-500">{officer.email}</div></td>
                <td className="p-3">{officer.service_area || '-'}</td>
                <td className="p-3">{Number(officer.active_count || 0)} active / {Number(officer.assigned_count || 0)} total</td>
                <td className="p-3"><Badge variant={officer.status === 'ACTIVE' ? 'default' : 'secondary'}>{officer.status}</Badge></td>
                <td className="p-3 text-right">
                  <Button variant="outline" size="sm" onClick={() => setStatus(officer.user_id, officer.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}>
                    {officer.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
