'use client';

import React from 'react';
import { StatusBadge, WorkflowStatus } from './StatusBadge';

interface AuditLogEntry {
  id: number;
  action: string;
  action_by_name: string;
  previous_status: WorkflowStatus | null;
  new_status: WorkflowStatus;
  remarks: string | null;
  created_at: string;
}

interface AuditLogViewerProps {
  logs: AuditLogEntry[];
}

export function AuditLogViewer({ logs }: AuditLogViewerProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-gray-50 text-gray-500 uppercase text-xs font-medium">
          <tr>
            <th className="px-4 py-3">Timestamp</th>
            <th className="px-4 py-3">User</th>
            <th className="px-4 py-3">Action</th>
            <th className="px-4 py-3">Transition</th>
            <th className="px-4 py-3">Remarks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {logs.map((log) => (
            <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
              <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                {new Date(log.created_at).toLocaleString()}
              </td>
              <td className="px-4 py-3 font-medium text-gray-900">
                {log.action_by_name}
              </td>
              <td className="px-4 py-3">
                <span className="px-2 py-1 rounded bg-gray-100 text-gray-600 text-xs font-medium">
                  {log.action}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {log.previous_status && (
                    <>
                      <StatusBadge status={log.previous_status} className="scale-75 origin-left" />
                      <span className="text-gray-300">→</span>
                    </>
                  )}
                  <StatusBadge status={log.new_status} className="scale-75 origin-left" />
                </div>
              </td>
              <td className="px-4 py-3 text-gray-600 max-w-xs truncate">
                {log.remarks || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
