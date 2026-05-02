'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, X } from 'lucide-react';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadApprovals = async () => {
    try {
      const data = await api.getApprovals();
      setApprovals(data);
    } catch (err) {
      console.error('Failed to load approvals', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const handleApprove = async (id: number) => {
    try {
      await api.approveUpdate(id);
      loadApprovals(); // refresh
    } catch (err) {
      console.error('Failed to approve', err);
    }
  };

  const handleReject = async (id: number) => {
    try {
      await api.rejectUpdate(id);
      loadApprovals(); // refresh
    } catch (err) {
      console.error('Failed to reject', err);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Approval System</h2>
        <p className="text-gray-500 mt-1">Review pending updates submitted by Operators.</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {loading ? (
          <p>Loading approvals...</p>
        ) : approvals.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No pending approvals.
            </CardContent>
          </Card>
        ) : (
          approvals.map((approval) => (
            <Card key={approval.id} className={approval.status !== 'pending' ? 'opacity-60' : ''}>
              <CardContent className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{approval.temple_name}</h3>
                    <Badge variant={approval.status === 'pending' ? 'default' : approval.status === 'approved' ? 'secondary' : 'destructive'}>
                      {approval.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-orange-600">Update Type: {approval.update_type}</p>
                  <p className="text-sm text-gray-600">{approval.description}</p>
                  <p className="text-xs text-gray-400">Submitted by {approval.submitted_by_name} on {new Date(approval.created_at).toLocaleDateString()}</p>
                </div>
                
                {approval.status === 'pending' && (
                  <div className="flex gap-3">
                    <Button 
                      variant="outline" 
                      className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                      onClick={() => handleReject(approval.id)}
                    >
                      <X className="w-4 h-4 mr-2" /> Reject
                    </Button>
                    <Button 
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => handleApprove(approval.id)}
                    >
                      <Check className="w-4 h-4 mr-2" /> Approve
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
