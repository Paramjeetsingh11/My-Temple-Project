'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, CheckCircle2, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ImageWithFallback from '@/components/ui/ImageWithFallback';

export default function VerificationReviewPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [details, setDetails] = useState<Record<number, any>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = async () => {
    try {
      const requestData = await api.getVerificationRequests();
      setRequests(requestData);

      const detailPairs = await Promise.all(
        requestData
          .filter((request: any) => ['REPORT_SUBMITTED', 'NEEDS_CORRECTION', 'VERIFIED', 'REJECTED'].includes(request.status))
          .map(async (request: any) => [request.id, await api.getVerificationDetails(request.id)])
      );
      setDetails(Object.fromEntries(detailPairs));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load verification reports');
    }
  };

  useEffect(() => { load(); }, []);

  const decide = async (id: number, action: 'approve' | 'reject' | 'correction') => {
    try {
      if (action === 'approve') await api.approveVerificationRequest(id, notes[id]);
      if (action === 'reject') await api.rejectVerificationRequest(id, notes[id]);
      if (action === 'correction') await api.requestVerificationCorrection(id, notes[id]);
      toast.success('Verification review updated');
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Review action failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verification Review</h1>
        <p className="text-sm text-slate-500 mt-1">Review reports, GPS coordinates, photos, and final platform validation.</p>
      </div>

      <div className="space-y-4">
        {requests.map((request) => (
          <div key={request.id} className="rounded-lg border bg-white p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">{request.temple_name}</h2>
                <p className="text-sm text-slate-500">{request.temple_location} | Trustee: {request.trustee_name || '-'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="outline">{request.status}</Badge>
                  {request.recommendation && <Badge>{request.recommendation}</Badge>}
                  {request.report_latitude && <Badge variant="secondary">GPS {request.report_latitude}, {request.report_longitude}</Badge>}
                </div>
              </div>
              <div className="text-sm text-slate-500">Officer: {request.officer_name || 'Unassigned'}</div>
            </div>

            <p className="mt-3 text-sm text-slate-700">{request.report_notes || 'No report submitted yet.'}</p>

            {details[request.id]?.report && (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {[
                  ['temple_exists', 'Temple exists'],
                  ['address_correct', 'Address correct'],
                  ['gps_location_correct', 'GPS verified'],
                  ['temple_photos_verified', 'Photos verified'],
                  ['trustee_information_matches', 'Trustee matches'],
                  ['temple_operational', 'Operational']
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center gap-2 rounded-md border bg-slate-50 px-3 py-2 text-sm">
                    <CheckCircle2 className={`h-4 w-4 ${details[request.id].report[key] ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            )}

            {details[request.id]?.photos?.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Camera className="h-4 w-4" />
                  Field Evidence
                </div>
                <div className="grid gap-3 md:grid-cols-4">
                  {details[request.id].photos.map((photo: any) => (
                    <a key={photo.id} href={photo.file_url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-md border bg-slate-50">
                      <ImageWithFallback
                        src={photo.file_url}
                        alt={photo.caption || 'Verification evidence'}
                        className="h-28 w-full object-cover"
                        width={240}
                        height={112}
                        fallbackType="general"
                      />
                      {(photo.latitude || photo.longitude) && (
                        <div className="flex items-center gap-1 px-2 py-1 text-xs text-slate-500">
                          <MapPin className="h-3 w-3" />
                          {photo.latitude}, {photo.longitude}
                        </div>
                      )}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <textarea
              className="mt-4 min-h-20 w-full rounded-md border p-3 text-sm"
              placeholder="Review notes for trustee/officer"
              value={notes[request.id] || ''}
              onChange={(e) => setNotes({ ...notes, [request.id]: e.target.value })}
            />
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => decide(request.id, 'correction')}>Send Correction</Button>
              <Button variant="outline" onClick={() => decide(request.id, 'reject')}>Reject</Button>
              <Button onClick={() => decide(request.id, 'approve')}>Accept Verification</Button>
            </div>
          </div>
        ))}
        {requests.length === 0 && <div className="rounded-lg border bg-white p-6 text-sm text-slate-500">No verification reports to review.</div>}
      </div>
    </div>
  );
}
