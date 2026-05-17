'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ShieldCheck, Search, UserCheck, XCircle, ClipboardCheck } from 'lucide-react';

type TrusteeApplication = {
  id: number;
  applicant_name: string;
  email: string;
  phone: string;
  temple_name: string;
  temple_location: string;
  registration_number?: string;
  message?: string;
  status: 'pending' | 'field_verification' | 'approved' | 'rejected';
  review_notes?: string;
  reviewed_by_name?: string;
  activated_user_id?: number;
  created_at: string;
};

const statusTone: Record<TrusteeApplication['status'], string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  field_verification: 'bg-blue-50 text-blue-700 border-blue-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

export default function TrusteeApplicationsPage() {
  const [applications, setApplications] = useState<TrusteeApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  const loadApplications = async () => {
    setLoading(true);
    try {
      const data = await api.getTrusteeApplications();
      setApplications(Array.isArray(data) ? data : []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load trustee applications';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const reviewApplication = async (id: number, status: TrusteeApplication['status']) => {
    setSubmittingId(id);
    try {
      const result = await api.reviewTrusteeApplication(id, {
        status,
        review_notes: reviewNotes[id] || ''
      });

      if (result?.temporary_password) {
        toast.success(`Trustee approved. Temporary password: ${result.temporary_password}`);
      } else {
        toast.success('Trustee application updated');
      }

      await loadApplications();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to update application';
      toast.error(message);
    } finally {
      setSubmittingId(null);
    }
  };

  const filteredApplications = applications.filter((application) => {
    const value = query.toLowerCase();
    return (
      application.applicant_name.toLowerCase().includes(value) ||
      application.email.toLowerCase().includes(value) ||
      application.temple_name.toLowerCase().includes(value) ||
      application.temple_location.toLowerCase().includes(value)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Trustee Verification</h2>
          <p className="text-gray-500 mt-1">Review enquiry forms, track field verification and activate trustee accounts.</p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search applications"
            className="pl-10"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {loading ? (
          [1, 2, 3, 4].map((item) => <div key={item} className="h-72 rounded-xl bg-gray-100 animate-pulse" />)
        ) : filteredApplications.length === 0 ? (
          <Card className="xl:col-span-2">
            <CardContent className="py-16 text-center text-gray-500">
              <ShieldCheck className="mx-auto h-10 w-10 text-gray-300 mb-3" />
              No trustee verification requests found.
            </CardContent>
          </Card>
        ) : (
          filteredApplications.map((application) => (
            <Card key={application.id} className="border-gray-200">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{application.temple_name}</CardTitle>
                    <p className="text-sm text-gray-500 mt-1">{application.temple_location}</p>
                  </div>
                  <Badge className={`capitalize border ${statusTone[application.status]}`}>
                    {application.status.replace('_', ' ')}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-400">Applicant</p>
                    <p className="font-medium text-gray-900">{application.applicant_name}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Contact</p>
                    <p className="font-medium text-gray-900">{application.email}</p>
                    <p className="text-gray-500">{application.phone}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Registration</p>
                    <p className="font-medium text-gray-900">{application.registration_number || 'Not provided'}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Submitted</p>
                    <p className="font-medium text-gray-900">{new Date(application.created_at).toLocaleDateString()}</p>
                  </div>
                </div>

                {application.message && (
                  <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                    {application.message}
                  </div>
                )}

                <Input
                  value={reviewNotes[application.id] || application.review_notes || ''}
                  onChange={(event) => setReviewNotes((current) => ({ ...current, [application.id]: event.target.value }))}
                  placeholder="Review notes or field verification remarks"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Button
                    variant="outline"
                    disabled={submittingId === application.id || application.status === 'approved'}
                    onClick={() => reviewApplication(application.id, 'field_verification')}
                  >
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    Verify
                  </Button>
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    disabled={submittingId === application.id || application.status === 'approved'}
                    onClick={() => reviewApplication(application.id, 'approved')}
                  >
                    <UserCheck className="h-4 w-4 mr-2" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    className="border-red-200 text-red-700 hover:bg-red-50"
                    disabled={submittingId === application.id || application.status === 'approved'}
                    onClick={() => reviewApplication(application.id, 'rejected')}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
