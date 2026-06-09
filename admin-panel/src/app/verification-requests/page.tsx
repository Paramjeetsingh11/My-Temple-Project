'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function VerificationRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [temples, setTemples] = useState<any[]>([]);
  const [officers, setOfficers] = useState<any[]>([]);
  const [selectedTemple, setSelectedTemple] = useState('');
  const [selectedOfficer, setSelectedOfficer] = useState<Record<number, string>>({});

  const activeOfficers = useMemo(() => officers.filter((officer) => officer.status === 'ACTIVE'), [officers]);

  const load = async () => {
    try {
      const [requestData, templeData, officerData] = await Promise.all([
        api.getVerificationRequests(),
        api.getUnverifiedTemples(),
        api.getVerificationOfficers()
      ]);
      setRequests(requestData);
      setTemples(templeData);
      setOfficers(officerData);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load verification queue');
    }
  };

  useEffect(() => { load(); }, []);

  const createRequest = async () => {
    if (!selectedTemple) return toast.error('Select a temple first');
    try {
      await api.createVerificationRequest(selectedTemple);
      toast.success('Verification request created');
      setSelectedTemple('');
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create request');
    }
  };

  const assign = async (requestId: number) => {
    const officerId = selectedOfficer[requestId];
    if (!officerId) return toast.error('Select an officer first');
    try {
      await api.assignVerificationRequest(requestId, officerId);
      toast.success('Request assigned');
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to assign request');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verification Requests</h1>
        <p className="text-sm text-slate-500 mt-1">Create field checks for unverified temples and assign officers.</p>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border bg-white p-4 md:flex-row">
        <select className="h-10 flex-1 rounded-md border px-3 text-sm" value={selectedTemple} onChange={(e) => setSelectedTemple(e.target.value)}>
          <option value="">Select unverified temple</option>
          {temples.map((temple) => <option key={temple.id} value={temple.id}>{temple.name} - {temple.location}</option>)}
        </select>
        <Button onClick={createRequest}>Create Request</Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="p-3">Temple</th>
              <th className="p-3">Trustee</th>
              <th className="p-3">Status</th>
              <th className="p-3">Officer</th>
              <th className="p-3 text-right">Assign</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id} className="border-t">
                <td className="p-3"><div className="font-medium">{request.temple_name}</div><div className="text-slate-500">{request.temple_location}</div></td>
                <td className="p-3">{request.trustee_name || '-'}</td>
                <td className="p-3"><Badge variant="outline">{request.status}</Badge></td>
                <td className="p-3">{request.officer_name || '-'}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-2">
                    <select className="h-9 rounded-md border px-2 text-sm" value={selectedOfficer[request.id] || ''} onChange={(e) => setSelectedOfficer({ ...selectedOfficer, [request.id]: e.target.value })}>
                      <option value="">Officer</option>
                      {activeOfficers.map((officer) => <option key={officer.user_id} value={officer.user_id}>{officer.name}</option>)}
                    </select>
                    <Button size="sm" onClick={() => assign(request.id)}>Assign</Button>
                  </div>
                </td>
              </tr>
            ))}
            {requests.length === 0 && <tr><td className="p-4 text-slate-500" colSpan={5}>No verification requests yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
