'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LocateFixed } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const emptyReport = {
  temple_exists: false,
  address_correct: false,
  gps_location_correct: false,
  temple_photos_verified: false,
  trustee_information_matches: false,
  temple_operational: false,
  latitude: '',
  longitude: '',
  notes: '',
  recommendation: 'VERIFIED'
};

export default function VerifierAssignmentsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [report, setReport] = useState<any>(emptyReport);
  const [files, setFiles] = useState<FileList | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const load = async () => {
    try {
      setAssignments(await api.getMyVerificationAssignments());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load assignments');
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!activeId) return;
    try {
      if (files?.length) {
        await api.uploadVerificationPhotos(activeId, files, {
          latitude: report.latitude,
          longitude: report.longitude,
          caption: 'Field verification evidence'
        });
      }
      await api.submitVerificationReport(activeId, report);
      toast.success('Verification report submitted');
      setActiveId(null);
      setReport({ ...emptyReport });
      setFiles(null);
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit report');
    }
  };

  const captureGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('GPS capture is not available in this browser');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setReport((current: any) => ({
          ...current,
          latitude: position.coords.latitude.toFixed(8),
          longitude: position.coords.longitude.toFixed(8),
          gps_location_correct: true
        }));
        setGpsLoading(false);
        toast.success('GPS location captured');
      },
      () => {
        setGpsLoading(false);
        toast.error('Unable to capture GPS location');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  };

  const checklist = [
    ['temple_exists', 'Temple exists'],
    ['address_correct', 'Address correct'],
    ['gps_location_correct', 'GPS location correct'],
    ['temple_photos_verified', 'Temple photos verified'],
    ['trustee_information_matches', 'Trustee information matches'],
    ['temple_operational', 'Temple operational']
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Assignments</h1>
        <p className="text-sm text-slate-500 mt-1">Capture visit evidence, GPS, photos, and your recommendation.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {assignments.map((assignment) => (
          <div key={assignment.id} className="rounded-lg border bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{assignment.temple_name}</h2>
                <p className="text-sm text-slate-500">{assignment.temple_location}</p>
                <p className="mt-1 text-xs text-slate-500">Submitted GPS: {assignment.temple_latitude || '-'}, {assignment.temple_longitude || '-'}</p>
              </div>
              <Badge variant="outline">{assignment.status}</Badge>
            </div>
            <Button className="mt-4" size="sm" onClick={() => setActiveId(assignment.id)}>Submit Verification</Button>
          </div>
        ))}
        {assignments.length === 0 && <div className="rounded-lg border bg-white p-6 text-sm text-slate-500">No assigned temples yet.</div>}
      </div>

      {activeId && (
        <div className="rounded-lg border bg-white p-4">
          <h2 className="font-semibold">Verification Form</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {checklist.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(report[key])} onChange={(e) => setReport({ ...report, [key]: e.target.checked })} />
                {label}
              </label>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <Input placeholder="Latitude" value={report.latitude} onChange={(e) => setReport({ ...report, latitude: e.target.value })} />
            <Input placeholder="Longitude" value={report.longitude} onChange={(e) => setReport({ ...report, longitude: e.target.value })} />
            <select className="h-10 rounded-md border px-3 text-sm" value={report.recommendation} onChange={(e) => setReport({ ...report, recommendation: e.target.value })}>
              <option value="VERIFIED">VERIFIED</option>
              <option value="NEEDS_CORRECTION">NEEDS_CORRECTION</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <div className="mt-3">
            <Button type="button" variant="outline" onClick={captureGps} disabled={gpsLoading}>
              <LocateFixed className="mr-2 h-4 w-4" />
              {gpsLoading ? 'Capturing GPS...' : 'Use Current GPS'}
            </Button>
          </div>
          <textarea className="mt-3 min-h-24 w-full rounded-md border p-3 text-sm" placeholder="Notes" value={report.notes} onChange={(e) => setReport({ ...report, notes: e.target.value })} />
          <Input className="mt-3" type="file" multiple onChange={(e) => setFiles(e.target.files)} />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveId(null)}>Cancel</Button>
            <Button onClick={submit}>Submit Report</Button>
          </div>
        </div>
      )}
    </div>
  );
}
