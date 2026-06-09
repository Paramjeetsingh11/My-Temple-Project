'use client';

import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ScrollText,
  RefreshCw,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Clock,
} from 'lucide-react';

interface AuditLog {
  id: number;
  actor_id: number;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  action: string;
  action_type: string;
  entity_type: string;
  entity_id: number;
  metadata: string | null;
  created_at: string;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  TRUSTEE_APPROVED: <ShieldCheck className="h-5 w-5 text-emerald-600" />,
  TRUSTEE_REJECTED: <XCircle className="h-5 w-5 text-red-600" />,
  TRUSTEE_SUSPENDED: <ShieldAlert className="h-5 w-5 text-amber-600" />,
  TRUSTEE_REACTIVATED: <CheckCircle2 className="h-5 w-5 text-blue-600" />,
  OPERATOR_SUSPENDED: <AlertTriangle className="h-5 w-5 text-amber-500" />,
  OPERATOR_REACTIVATED: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
  OPERATOR_ASSIGNED: <UserCog className="h-5 w-5 text-orange-500" />,
  VERIFICATION_OFFICER_CREATED: <UserCog className="h-5 w-5 text-purple-600" />,
  VERIFICATION_REQUEST_CREATED: <ScrollText className="h-5 w-5 text-blue-600" />,
  VERIFICATION_ASSIGNED: <UserCog className="h-5 w-5 text-orange-600" />,
  VERIFICATION_STARTED: <Clock className="h-5 w-5 text-blue-600" />,
  VERIFICATION_PHOTOS_UPLOADED: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  VERIFICATION_GPS_SUBMITTED: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  VERIFICATION_REPORT_SUBMITTED: <ScrollText className="h-5 w-5 text-purple-600" />,
  VERIFICATION_APPROVED: <ShieldCheck className="h-5 w-5 text-emerald-600" />,
  VERIFICATION_REJECTED: <XCircle className="h-5 w-5 text-red-600" />,
  VERIFICATION_CORRECTION_REQUESTED: <AlertTriangle className="h-5 w-5 text-amber-600" />,
  VERIFICATION_CORRECTION_RESPONDED: <CheckCircle2 className="h-5 w-5 text-blue-600" />,
  VERIFICATION_OFFICER_ACTIVATED: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  VERIFICATION_OFFICER_DEACTIVATED: <AlertTriangle className="h-5 w-5 text-amber-600" />,
};

const ACTION_COLORS: Record<string, string> = {
  TRUSTEE_APPROVED: 'bg-emerald-50 border-emerald-200',
  TRUSTEE_REJECTED: 'bg-red-50 border-red-200',
  TRUSTEE_SUSPENDED: 'bg-amber-50 border-amber-200',
  TRUSTEE_REACTIVATED: 'bg-blue-50 border-blue-200',
  OPERATOR_SUSPENDED: 'bg-amber-50 border-amber-200',
  OPERATOR_REACTIVATED: 'bg-emerald-50 border-emerald-200',
  OPERATOR_ASSIGNED: 'bg-orange-50 border-orange-200',
  VERIFICATION_OFFICER_CREATED: 'bg-purple-50 border-purple-200',
  VERIFICATION_REQUEST_CREATED: 'bg-blue-50 border-blue-200',
  VERIFICATION_ASSIGNED: 'bg-orange-50 border-orange-200',
  VERIFICATION_STARTED: 'bg-blue-50 border-blue-200',
  VERIFICATION_PHOTOS_UPLOADED: 'bg-emerald-50 border-emerald-200',
  VERIFICATION_GPS_SUBMITTED: 'bg-emerald-50 border-emerald-200',
  VERIFICATION_REPORT_SUBMITTED: 'bg-purple-50 border-purple-200',
  VERIFICATION_APPROVED: 'bg-emerald-50 border-emerald-200',
  VERIFICATION_REJECTED: 'bg-red-50 border-red-200',
  VERIFICATION_CORRECTION_REQUESTED: 'bg-amber-50 border-amber-200',
  VERIFICATION_CORRECTION_RESPONDED: 'bg-blue-50 border-blue-200',
  VERIFICATION_OFFICER_ACTIVATED: 'bg-emerald-50 border-emerald-200',
  VERIFICATION_OFFICER_DEACTIVATED: 'bg-amber-50 border-amber-200',
};

const ROLE_BADGE: Record<string, string> = {
  SUPER_ADMIN: 'bg-purple-100 text-purple-800 border border-purple-200',
  TRUSTEE: 'bg-orange-100 text-orange-800 border border-orange-200',
  OPERATOR: 'bg-blue-100 text-blue-800 border border-blue-200',
  FIELD_VERIFICATION_OFFICER: 'bg-teal-100 text-teal-800 border border-teal-200',
  SYSTEM: 'bg-gray-100 text-gray-600 border border-gray-200',
};

function formatRelativeTime(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatMetadata(metaStr: string | null): string {
  if (!metaStr) return '';
  try {
    const obj = typeof metaStr === 'string' ? JSON.parse(metaStr) : metaStr;
    return Object.entries(obj)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ');
  } catch {
    return String(metaStr);
  }
}

const ACTION_TYPE_OPTIONS = [
  { label: 'All Actions', value: '' },
  { label: 'Trustee Approved', value: 'TRUSTEE_APPROVED' },
  { label: 'Trustee Rejected', value: 'TRUSTEE_REJECTED' },
  { label: 'Trustee Suspended', value: 'TRUSTEE_SUSPENDED' },
  { label: 'Trustee Reactivated', value: 'TRUSTEE_REACTIVATED' },
  { label: 'Operator Suspended', value: 'OPERATOR_SUSPENDED' },
  { label: 'Operator Reactivated', value: 'OPERATOR_REACTIVATED' },
  { label: 'Operator Assigned', value: 'OPERATOR_ASSIGNED' },
  { label: 'Verif Officer Created', value: 'VERIFICATION_OFFICER_CREATED' },
  { label: 'Verif Officer Activated', value: 'VERIFICATION_OFFICER_ACTIVATED' },
  { label: 'Verif Officer Deactivated', value: 'VERIFICATION_OFFICER_DEACTIVATED' },
  { label: 'Verif Request Created', value: 'VERIFICATION_REQUEST_CREATED' },
  { label: 'Verif Assigned', value: 'VERIFICATION_ASSIGNED' },
  { label: 'Verif Started', value: 'VERIFICATION_STARTED' },
  { label: 'Verif Photos Uploaded', value: 'VERIFICATION_PHOTOS_UPLOADED' },
  { label: 'Verif GPS Submitted', value: 'VERIFICATION_GPS_SUBMITTED' },
  { label: 'Verif Report Submitted', value: 'VERIFICATION_REPORT_SUBMITTED' },
  { label: 'Verif Approved', value: 'VERIFICATION_APPROVED' },
  { label: 'Verif Rejected', value: 'VERIFICATION_REJECTED' },
  { label: 'Verif Correction Requested', value: 'VERIFICATION_CORRECTION_REQUESTED' },
  { label: 'Verif Correction Responded', value: 'VERIFICATION_CORRECTION_RESPONDED' },
];

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, string> = { limit: '100' };
      if (actionFilter) params.actionType = actionFilter;
      if (entityFilter) params.entityType = entityFilter;
      const data = await api.getPlatformAuditLogs(params);
      setLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load audit logs');
    } finally {
      setIsLoading(false);
    }
  }, [actionFilter, entityFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter(log => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      log.actor_name?.toLowerCase().includes(s) ||
      log.actor_email?.toLowerCase().includes(s) ||
      log.action_type?.toLowerCase().includes(s) ||
      log.entity_type?.toLowerCase().includes(s)
    );
  });

  // Group by date for timeline rendering
  const groupedByDate: Record<string, AuditLog[]> = {};
  filtered.forEach(log => {
    const dateKey = new Date(log.created_at).toLocaleDateString('en-IN', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    });
    if (!groupedByDate[dateKey]) groupedByDate[dateKey] = [];
    groupedByDate[dateKey].push(log);
  });

  const totalActions = logs.length;
  const uniqueActors = new Set(logs.map(l => l.actor_id)).size;
  const lastActivity = logs[0]?.created_at;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ScrollText className="h-6 w-6 text-purple-600" />
            Platform Audit Console
          </h2>
          <p className="text-gray-500 mt-1">
            Immutable record of all privileged administrative actions across the platform.
          </p>
        </div>
        <button
          onClick={loadLogs}
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors self-start"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Total Events</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{totalActions}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Unique Actors</p>
            <p className="text-2xl font-bold text-blue-700 mt-1">{uniqueActors}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-orange-500 col-span-2 md:col-span-1">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Last Activity</p>
            <p className="text-lg font-bold text-orange-700 mt-1">
              {lastActivity ? formatRelativeTime(lastActivity) : '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <Input
            placeholder="Search actor, email, action..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            className="h-10 rounded-md border border-gray-200 bg-gray-50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
          >
            {ACTION_TYPE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-gray-200 bg-gray-50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            value={entityFilter}
            onChange={e => setEntityFilter(e.target.value)}
          >
            <option value="">All Entities</option>
            <option value="trustee">Trustee</option>
            <option value="operator">Operator</option>
            <option value="temple">Temple</option>
            <option value="field_verification">Field Verification</option>
            <option value="verification_request">Verification Request</option>
            <option value="verification_review">Verification Review</option>
            <option value="verification_assignment">Verification Assignment</option>
          </select>
        </CardContent>
      </Card>

      {/* Timeline */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-purple-500" />
            <p className="text-gray-500 text-sm">Loading audit logs...</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <ScrollText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No audit events match your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedByDate).map(([date, dateLogs]) => (
            <div key={date}>
              {/* Date Heading */}
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-gray-200" />
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest whitespace-nowrap px-2">
                  {date}
                </span>
                <div className="h-px flex-1 bg-gray-200" />
              </div>

              {/* Events for this date */}
              <div className="relative ml-4 border-l-2 border-gray-100 space-y-1">
                {dateLogs.map((log, idx) => {
                  const cardColor = ACTION_COLORS[log.action_type] || 'bg-gray-50 border-gray-200';
                  const icon = ACTION_ICONS[log.action_type] || <Clock className="h-5 w-5 text-gray-400" />;
                  const meta = formatMetadata(log.metadata);

                  return (
                    <div key={log.id} className="relative pl-8 pb-4">
                      {/* Timeline dot */}
                      <div className="absolute -left-[9px] top-3 h-4 w-4 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center shadow-sm">
                        <div className="h-2 w-2 rounded-full bg-gray-500" />
                      </div>

                      <Card className={`border ${cardColor} shadow-none hover:shadow-sm transition-shadow`}>
                        <CardContent className="p-4">
                          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 shrink-0">{icon}</div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-gray-900 text-sm">
                                    {log.action_type?.replace(/_/g, ' ')}
                                  </span>
                                  <Badge className={`text-xs ${ROLE_BADGE[log.actor_role] || 'bg-gray-100 text-gray-600 border border-gray-200'}`}>
                                    {log.actor_role}
                                  </Badge>
                                  {log.entity_id && (
                                    <span className="text-xs text-gray-400">
                                      #{log.entity_id}
                                    </span>
                                  )}
                                </div>

                                <p className="text-sm text-gray-600 mt-0.5">
                                  <span className="font-medium text-gray-800">
                                    {log.actor_name || 'Unknown'}
                                  </span>
                                  {' '}
                                  <span className="text-gray-400">({log.actor_email})</span>
                                </p>

                                {meta && (
                                  <p className="text-xs text-gray-400 mt-1 font-mono bg-white/60 rounded px-2 py-0.5 border border-gray-100 inline-block">
                                    {meta}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs text-gray-400 whitespace-nowrap">
                                {formatRelativeTime(log.created_at)}
                              </span>
                              <p className="text-xs text-gray-300 mt-0.5">
                                {new Date(log.created_at).toLocaleTimeString('en-IN', {
                                  hour: '2-digit', minute: '2-digit', second: '2-digit'
                                })}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
