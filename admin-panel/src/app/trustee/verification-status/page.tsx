'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function TrusteeVerificationStatusPage() {
  const [items, setItems] = useState<any[]>([]);
  const [responses, setResponses] = useState<Record<number, string>>({});

  const load = async () => {
    try {
      setItems(await api.getTrusteeVerificationStatus());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load verification status');
    }
  };

  useEffect(() => { load(); }, []);

  const respond = async (id: number) => {
    try {
      await api.respondToVerificationCorrection(id, responses[id]);
      toast.success('Correction response submitted');
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit correction response');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verification Status</h1>
        <p className="text-sm text-slate-500 mt-1">Track field verification for your temples and respond to corrections.</p>
      </div>

      {items.map((item) => (
        <div key={item.id} className="rounded-lg border bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="font-semibold">{item.temple_name}</h2>
              <p className="text-sm text-slate-500">{item.temple_location}</p>
            </div>
            <Badge variant="outline">{item.display_status}</Badge>
          </div>
          {item.verifier_comments && <p className="mt-3 text-sm text-slate-700">{item.verifier_comments}</p>}
          {item.status === 'NEEDS_CORRECTION' && (
            <div className="mt-4">
              <textarea
                className="min-h-24 w-full rounded-md border p-3 text-sm"
                placeholder="Correction response"
                value={responses[item.id] || ''}
                onChange={(e) => setResponses({ ...responses, [item.id]: e.target.value })}
              />
              <div className="mt-2 flex justify-end">
                <Button onClick={() => respond(item.id)}>Submit Response</Button>
              </div>
            </div>
          )}
        </div>
      ))}
      {items.length === 0 && <div className="rounded-lg border bg-white p-6 text-sm text-slate-500">No field verification records yet.</div>}
    </div>
  );
}
