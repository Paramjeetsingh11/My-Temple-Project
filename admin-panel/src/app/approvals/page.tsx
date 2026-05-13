'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { getStoredUser } from '@/lib/auth-storage';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [temples, setTemples] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    temple_id: '',
    update_type: 'Aarti Change',
    description: ''
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [approvalData, templeData] = await Promise.all([
        api.getApprovals(),
        api.getTemples()
      ]);
      setApprovals(approvalData);
      setUser(getStoredUser());
      setTemples(templeData);
    } catch (err: any) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprove = async (id: number) => {
    try {
      await api.approveUpdate(id);
      toast.success('Request updated');
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve');
    }
  };

  const handleReject = async (id: number) => {
    try {
      await api.rejectUpdate(id);
      toast.success('Request rejected');
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject');
    }
  };

  const handleSubmit = async () => {
    if (!formData.temple_id || !formData.description) {
      toast.error('Please fill all fields');
      return;
    }
    try {
      await api.createApproval(formData);
      toast.success('Request submitted for approval');
      setIsSubmitModalOpen(false);
      setFormData({ temple_id: '', update_type: 'Aarti Change', description: '' });
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  const canApprove = (approval: any) => {
    if (approval.status === 'admin_approved' || approval.status === 'rejected') return false;
    if (user?.role === 'admin') return true;
    if (user?.role === 'trustee' && approval.status === 'pending') return true;
    return false;
  };

  const getBadgeColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-700';
      case 'trustee_approved': return 'bg-blue-100 text-blue-700';
      case 'admin_approved': return 'bg-green-100 text-green-700';
      case 'rejected': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const filteredApprovals = approvals.filter(a => 
    a.temple_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Approval Workflow</h2>
          <p className="text-gray-500 mt-1">Review and manage temple update requests.</p>
        </div>
        <div className="flex gap-2">
          {user?.role === 'operator' && (
            <Button onClick={() => setIsSubmitModalOpen(true)} className="bg-orange-600 hover:bg-orange-700">
              Submit Request
            </Button>
          )}
          <Button variant="outline" onClick={() => loadData()}>Refresh</Button>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-lg border">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input 
            placeholder="Search approvals..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {loading ? (
          <p>Loading...</p>
        ) : filteredApprovals.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-gray-500">No requests found.</CardContent></Card>
        ) : (
          filteredApprovals.map((approval) => (
            <Card key={approval.id}>
              <CardContent className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{approval.temple_name}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getBadgeColor(approval.status)}`}>
                      {approval.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-orange-600">Type: {approval.update_type}</p>
                  <p className="text-sm text-gray-600">{approval.description}</p>
                  <p className="text-xs text-gray-400">
                    Requested by {approval.submitted_by_name} • {new Date(approval.created_at).toLocaleString()}
                  </p>
                </div>
                
                {canApprove(approval) && (
                  <div className="flex gap-3">
                    <Button variant="outline" size="sm" className="text-red-600" onClick={() => handleReject(approval.id)}>Reject</Button>
                    <Button size="sm" className="bg-green-600" onClick={() => handleApprove(approval.id)}>
                      {user?.role === 'trustee' ? 'Verify' : 'Final Approve'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={isSubmitModalOpen} onOpenChange={setIsSubmitModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Submit Update Request</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Temple</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={formData.temple_id}
                onChange={(e) => setFormData({...formData, temple_id: e.target.value})}
              >
                <option value="">Select Temple...</option>
                {temples.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>Update Type</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={formData.update_type}
                onChange={(e) => setFormData({...formData, update_type: e.target.value})}
              >
                <option value="Aarti Change">Aarti Change</option>
                <option value="Event Update">Event Update</option>
                <option value="Notice">Temple Notice</option>
                <option value="Media">Media Upload</option>
              </select>
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <textarea 
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Details of the change..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSubmitModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 text-white" onClick={handleSubmit}>Submit Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
