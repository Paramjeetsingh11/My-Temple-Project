'use client';

import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import { getStoredUser } from '@/lib/auth-storage';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Dialog, 
  DialogContent, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { 
  Search, 
  Filter, 
  RefreshCw, 
  Plus, 
  History, 
  ExternalLink,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StatusBadge } from '@/components/workflow/StatusBadge';
import { ApprovalDetailsModal } from '@/components/workflow/ApprovalDetailsModal';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [temples, setTemples] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    temple_id: '',
    update_type: 'AARTI_UPDATE',
    description: ''
  });

  const loadData = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const currentUser = getStoredUser();
      setUser(currentUser);

      let templeData = [];
      if (currentUser?.role === 'operator') {
        const assignments = await api.getMyAssignments();
        templeData = assignments.map((a: any) => ({ id: a.temple_id, name: a.temple_name }));
      } else {
        templeData = await api.getTemples();
      }

      const [logsData] = await Promise.all([
        currentUser?.role === 'admin' ? api.getWorkflowAuditLog() : Promise.resolve([])
      ]);
      
      setTemples(templeData);
      setAuditLogs(logsData);

      let approvalData = [];
      if (currentUser?.role === 'operator') {
        approvalData = await api.getMyWorkflowRequests();
      } else if (currentUser?.role === 'trustee') {
        approvalData = await api.getWorkflowReviewQueue();
      } else if (currentUser?.role === 'admin') {
        approvalData = await api.getAllWorkflowRequests();
      }
      setApprovals(approvalData);

    } catch (err: any) {
      toast.error('Failed to sync workflow data');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => loadData(false), 30000); // Auto-refresh 30s
    return () => clearInterval(interval);
  }, [loadData]);

  const handleAction = async (action: 'verify' | 'approve' | 'publish' | 'reject', id: number) => {
    try {
      if (action === 'verify') {
        await api.trusteeApproveWorkflow(id, 'Verified via UI');
      } else if (action === 'approve') {
        await api.adminApproveWorkflow(id, 'Final approval via UI');
      } else if (action === 'publish') {
        await api.publishWorkflow(id);
      } else if (action === 'reject') {
        const reason = prompt('Please enter rejection reason:');
        if (!reason) return;
        
        if (user?.role === 'admin') {
          await api.adminRejectWorkflow(id, reason);
        } else {
          await api.trusteeRejectWorkflow(id, reason);
        }
      }
      toast.success(`${action.charAt(0).toUpperCase() + action.slice(1)} successful`);
      loadData(false);
      if (isDetailsModalOpen) setIsDetailsModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || `Action failed: ${action}`);
    }
  };

  const handleSubmit = async () => {
    if (!formData.temple_id || !formData.description) {
      toast.error('Please fill all fields');
      return;
    }
    try {
      await api.submitWorkflowRequest({
        request_type: formData.update_type,
        temple_id: parseInt(formData.temple_id),
        payload_json: { description: formData.description },
        remarks: 'Submitted via Enterprise UI'
      });
      toast.success('Workflow request submitted');
      setIsSubmitModalOpen(false);
      setFormData({ temple_id: '', update_type: 'AARTI_UPDATE', description: '' });
      loadData(false);
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  const filteredApprovals = approvals.filter(a => {
    const matchesSearch = (a.temple_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (a.request_type || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
    const matchesType = typeFilter === 'ALL' || a.request_type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Workflow Management</h1>
          <p className="text-gray-500 mt-1">Enterprise approval system for temple data modifications.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => loadData()} className="hidden md:flex gap-2">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {user?.role === 'operator' && (
            <Button onClick={() => setIsSubmitModalOpen(true)} className="bg-orange-600 hover:bg-orange-700 shadow-lg shadow-orange-200 gap-2">
              <Plus className="w-4 h-4" />
              New Request
            </Button>
          )}
        </div>
      </div>

      {/* Control Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-2xl border shadow-sm">
        <div className="relative col-span-1 md:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input 
            placeholder="Search by temple or type..." 
            className="pl-9 bg-gray-50 border-none focus-visible:ring-orange-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          className="bg-gray-50 border-none rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="TRUSTEE_APPROVED">Trustee Approved</option>
          <option value="SUPER_ADMIN_APPROVED">Admin Approved</option>
          <option value="PUBLISHED">Published</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select 
          className="bg-gray-50 border-none rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="ALL">All Types</option>
          <option value="AARTI_UPDATE">Aarti Update</option>
          <option value="EVENT_UPDATE">Event Update</option>
        </select>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-gray-100 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : filteredApprovals.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-20 text-center space-y-4">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-300">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-semibold text-gray-900">No requests found</p>
                <p className="text-gray-500">No workflow requests match your current filters.</p>
              </div>
              <Button variant="outline" onClick={() => { setStatusFilter('ALL'); setTypeFilter('ALL'); setSearchTerm(''); }}>
                Clear Filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          filteredApprovals.map((approval) => (
            <Card key={approval.id} className="hover:shadow-md transition-all duration-300 border-l-4 border-l-orange-500">
              <CardContent className="p-0">
                <div className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="font-bold text-xl text-gray-900">{approval.temple_name || 'General Request'}</h3>
                      <StatusBadge status={approval.status} />
                    </div>
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-500">
                      <span className="flex items-center gap-1.5 font-medium text-orange-600">
                        <Plus className="w-4 h-4" />
                        {approval.request_type}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <History className="w-4 h-4" />
                        {new Date(approval.created_at).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Plus className="w-4 h-4" />
                        ID: #{approval.id}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1 md:flex-none gap-2"
                      onClick={() => { setSelectedRequest(approval); setIsDetailsModalOpen(true); }}
                    >
                      <ExternalLink className="w-4 h-4" />
                      View Details
                    </Button>
                    
                    {/* Action Buttons Based on Role & Status */}
                    {user?.role === 'trustee' && (approval.status === 'PENDING' || approval.status === 'UNDER_REVIEW') && (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleAction('reject', approval.id)}>Reject</Button>
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => handleAction('verify', approval.id)}>Verify</Button>
                      </div>
                    )}

                    {user?.role === 'admin' && (approval.status === 'TRUSTEE_APPROVED' || approval.status === 'SUPER_ADMIN_APPROVED') && (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="text-rose-600" onClick={() => handleAction('reject', approval.id)}>Reject</Button>
                        {approval.status === 'TRUSTEE_APPROVED' && (
                          <Button size="sm" className="bg-purple-600 hover:bg-purple-700" onClick={() => handleAction('approve', approval.id)}>Approve</Button>
                        )}
                      </div>
                    )}

                    {user?.role === 'admin' && approval.status === 'SUPER_ADMIN_APPROVED' && (
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleAction('publish', approval.id)}>Publish Live</Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Details Modal */}
      <ApprovalDetailsModal 
        isOpen={isDetailsModalOpen} 
        onClose={() => setIsDetailsModalOpen(false)}
        request={selectedRequest}
        logs={auditLogs}
      />

      {/* Submit Modal (Operator Only) */}
      <Dialog open={isSubmitModalOpen} onOpenChange={setIsSubmitModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Workflow Request</DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="space-y-2">
              <Label>Select Temple</Label>
              <select 
                className="w-full h-11 px-3 bg-gray-50 border-none rounded-xl text-sm"
                value={formData.temple_id}
                onChange={(e) => setFormData({...formData, temple_id: e.target.value})}
              >
                <option value="">Select Temple...</option>
                {temples.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Change Type</Label>
              <select 
                className="w-full h-11 px-3 bg-gray-50 border-none rounded-xl text-sm"
                value={formData.update_type}
                onChange={(e) => setFormData({...formData, update_type: e.target.value})}
              >
                <option value="AARTI_UPDATE">Aarti Schedule Change</option>
                <option value="EVENT_UPDATE">Temple Event Update</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Description of Changes</Label>
              <textarea 
                className="w-full min-h-[120px] p-3 bg-gray-50 border-none rounded-xl text-sm"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Detail what exactly needs to be modified..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSubmitModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700" onClick={handleSubmit}>Submit for Approval</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
