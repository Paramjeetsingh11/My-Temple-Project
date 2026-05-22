'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle, XCircle, AlertCircle, RefreshCw, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function TrusteeReviewsPage() {
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const data = await api.getTrusteeApplications();
      setApplications(data || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch trustee applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleAction = async (id: number, action: 'approve' | 'reject' | 'suspend' | 'reactivate') => {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Please enter a reason for rejection:') || '';
      if (!reason) return;
    }

    try {
      setProcessingId(id);
      if (action === 'approve') {
        const res = await api.approveTrusteeApplication(id);
        toast.success(res.message || 'Trustee approved');
      } else if (action === 'reject') {
        const res = await api.rejectTrusteeApplication(id, reason);
        toast.success(res.message || 'Trustee rejected');
      } else if (action === 'suspend') {
        const res = await api.suspendTrusteeApplication(id);
        toast.success(res.message || 'Trustee suspended');
      } else if (action === 'reactivate') {
        const res = await api.reactivateTrusteeApplication(id);
        toast.success(res.message || 'Trustee reactivated');
      }
      
      await fetchApplications();
    } catch (err: any) {
      toast.error(err.message || `Failed to ${action} trustee`);
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'APPROVED': return 'bg-green-100 text-green-800';
      case 'REJECTED': return 'bg-red-100 text-red-800';
      case 'SUSPENDED': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Trustee Applications</h2>
          <p className="text-gray-500 mt-1">Review and manage trustee onboarding requests.</p>
        </div>
        <Button onClick={fetchApplications} variant="outline" size="sm" className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
        </div>
      ) : applications.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-gray-100 shadow-sm">
          <p className="text-gray-500">No applications found.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {applications.map((app) => (
            <Card key={app.id} className="overflow-hidden">
              <div className="bg-gray-50 px-6 py-3 border-b flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <span className="font-medium text-sm text-gray-500">ID: #{app.id}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(app.status)}`}>
                    {app.status}
                  </span>
                </div>
                <span className="text-sm text-gray-500">
                  {new Date(app.submittedAt).toLocaleDateString()}
                </span>
              </div>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">Applicant Details</h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex"><span className="w-32 text-gray-500">Name:</span><span className="font-medium">{app.fullName || app.applicant_name || 'N/A'}</span></div>
                      <div className="flex"><span className="w-32 text-gray-500">Email:</span><span className="font-medium">{app.email || 'N/A'}</span></div>
                      <div className="flex"><span className="w-32 text-gray-500">Phone:</span><span className="font-medium">{app.phone || 'N/A'}</span></div>
                      {app.governmentId && (
                        <div className="flex"><span className="w-32 text-gray-500">Gov ID:</span><span className="font-medium">{app.governmentId}</span></div>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">Temple Details</h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex"><span className="w-32 text-gray-500">Temple Name:</span><span className="font-medium">{app.templeName || app.temple_name || 'N/A'}</span></div>
                      <div className="flex"><span className="w-32 text-gray-500">Location:</span><span className="font-medium">{app.templeLocation || app.temple_location || 'N/A'}</span></div>
                      {app.trustName && (
                        <div className="flex"><span className="w-32 text-gray-500">Trust Name:</span><span className="font-medium">{app.trustName}</span></div>
                      )}
                    </div>
                  </div>
                </div>

                {(app.description || app.message) && (
                  <div className="mt-6 pt-6 border-t border-gray-100">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Additional Information</h4>
                    <p className="text-sm text-gray-600 bg-gray-50 p-4 rounded-lg">{app.description || app.message}</p>
                  </div>
                )}

                {(app.rejectionReason || app.review_notes) && (
                  <div className="mt-4 pt-4 border-t border-red-50">
                    <h4 className="text-sm font-semibold text-red-800 mb-2">Rejection Reason</h4>
                    <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{app.rejectionReason || app.review_notes}</p>
                  </div>
                )}

                <div className="mt-8 pt-6 border-t flex items-center justify-end gap-3">
                  {app.status === 'PENDING' && (
                    <>
                      <Button 
                        variant="outline" 
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        disabled={processingId === app.id}
                        onClick={() => handleAction(app.id, 'reject')}
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Reject
                      </Button>
                      <Button 
                        className="bg-green-600 hover:bg-green-700 text-white"
                        disabled={processingId === app.id}
                        onClick={() => handleAction(app.id, 'approve')}
                      >
                        <CheckCircle className="w-4 h-4 mr-2" />
                        {processingId === app.id ? 'Approving...' : 'Approve Application'}
                      </Button>
                    </>
                  )}

                  {app.status === 'APPROVED' && (
                    <Button 
                      variant="outline" 
                      className="text-gray-600 hover:bg-gray-100"
                      disabled={processingId === app.id}
                      onClick={() => handleAction(app.id, 'suspend')}
                    >
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Suspend Access
                    </Button>
                  )}

                  {app.status === 'SUSPENDED' && (
                    <Button 
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                      disabled={processingId === app.id}
                      onClick={() => handleAction(app.id, 'reactivate')}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Reactivate Access
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
