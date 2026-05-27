'use client';

import React, { useState } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { WorkflowTimeline } from './WorkflowTimeline';
import { StatusBadge } from './StatusBadge';
import { AuditLogViewer } from './AuditLogViewer';

interface ApprovalDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: any;
  logs: any[];
  history?: any;
  currentUser?: any;
  onAddComment?: (comment: string) => Promise<void>;
}

export function ApprovalDetailsModal({ isOpen, onClose, request, logs, history, currentUser, onAddComment }: ApprovalDetailsModalProps) {
  const [comment, setComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  if (!request) return null;

  const auditLogs = history?.auditLogs || logs.filter(l => l.request_id === request.id);
  const comments = history?.comments || [];
  const canComment = ['operator', 'trustee', 'super_admin', 'admin'].includes(currentUser?.role);
  const requestPayload = typeof request.payload_json === 'string'
    ? (() => {
        try { return JSON.parse(request.payload_json); } catch { return {}; }
      })()
    : request.payload_json || {};
  const isTempleContentRequest = request.request_type === 'TEMPLE_CONTENT_UPDATE';
  const oldContent = requestPayload.previous_content || {};
  const newContent = requestPayload.new_content || {};

  // Transform logs into timeline steps
  const timelineSteps = [
    {
      label: 'Request Submitted',
      status: 'completed' as const,
      date: request.created_at,
      user: request.submitted_by_name || 'Operator'
    },
    {
      label: 'Trustee Review',
      status: request.status === 'REJECTED' && !request.reviewed_by ? 'failed' as const :
              request.reviewed_by ? 'completed' as const : 
              request.status === 'PENDING' ? 'current' as const : 'pending' as const,
      date: request.reviewed_at, // Assuming we might have this or can extract from logs
      user: request.trustee_name || (request.reviewed_by ? 'Trustee' : undefined)
    },
    {
      label: 'Admin Final Approval',
      status: request.status === 'REJECTED' && request.reviewed_by && !request.approved_by ? 'failed' as const :
              request.approved_by ? 'completed' as const : 
              request.status === 'TRUSTEE_APPROVED' ? 'current' as const : 'pending' as const,
      date: request.approved_at,
      user: request.admin_name || (request.approved_by ? 'Super Admin' : undefined)
    },
    {
      label: 'Published to Live',
      status: request.status === 'PUBLISHED' ? 'completed' as const : 
              request.status === 'SUPER_ADMIN_APPROVED' ? 'current' as const :
              request.status === 'WITHDRAWN' || request.status === 'RESUBMITTED' ? 'failed' as const : 'pending' as const
    }
  ];

  const submitComment = async () => {
    if (!comment.trim() || !onAddComment) return;
    setSubmittingComment(true);
    try {
      await onAddComment(comment.trim());
      setComment('');
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center justify-between pr-8">
            <DialogTitle className="text-xl font-bold flex items-center gap-3">
              Request Details #{request.id}
              <StatusBadge status={request.status} />
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Left Column: Summary */}
            <div className="md:col-span-2 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 uppercase font-semibold">Temple</p>
                  <p className="font-medium">{request.temple_name}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 uppercase font-semibold">Type</p>
                  <p className="font-medium text-orange-600">{request.request_type}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-gray-900">Proposed Changes</h4>
                {isTempleContentRequest ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border bg-gray-50 p-4">
                      <p className="text-xs font-semibold uppercase text-gray-500 mb-3">Old Content</p>
                      <pre className="text-sm whitespace-pre-wrap break-words text-gray-700">{JSON.stringify(oldContent, null, 2)}</pre>
                    </div>
                    <div className="rounded-xl border bg-emerald-50 p-4">
                      <p className="text-xs font-semibold uppercase text-emerald-700 mb-3">New Content</p>
                      <pre className="text-sm whitespace-pre-wrap break-words text-emerald-900">{JSON.stringify(newContent, null, 2)}</pre>
                    </div>
                  </div>
                ) : (
                  <pre className="bg-gray-900 text-green-400 p-4 rounded-xl text-sm font-mono overflow-x-auto border border-gray-800 shadow-inner">
                    {JSON.stringify(requestPayload, null, 2)}
                  </pre>
                )}
              </div>

              {request.rejection_reason && (
                <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl">
                  <h4 className="text-rose-800 font-bold flex items-center gap-2 mb-1">
                    Rejection Reason
                  </h4>
                  <p className="text-rose-700">{request.rejection_reason}</p>
                </div>
              )}

              {request.remarks && (
                <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
                  <h4 className="text-blue-800 font-bold mb-1">Approval Notes</h4>
                  <p className="text-blue-700">{request.remarks}</p>
                </div>
              )}

              <div className="space-y-3">
                <h4 className="font-semibold text-gray-900 border-b pb-2">Workflow Comments</h4>
                {comments.length === 0 ? (
                  <p className="text-sm text-gray-500">No comments yet.</p>
                ) : (
                  <div className="space-y-3">
                    {comments.map((entry: any) => (
                      <div key={entry.id} className="rounded-xl border bg-gray-50 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-gray-900">{entry.comment_by_name || 'User'}</p>
                          <p className="text-xs text-gray-400">{new Date(entry.created_at).toLocaleString()}</p>
                        </div>
                        <p className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">{entry.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
                {canComment && (
                  <div className="space-y-2">
                    <textarea
                      className="w-full min-h-[88px] rounded-xl border bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      placeholder="Add a workflow comment..."
                    />
                    <Button size="sm" onClick={submitComment} disabled={!comment.trim() || submittingComment}>
                      {submittingComment ? 'Adding...' : 'Add Comment'}
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-gray-900 border-b pb-2">Audit History</h4>
                <AuditLogViewer logs={auditLogs} />
              </div>
            </div>

            {/* Right Column: Timeline */}
            <div className="space-y-6 border-l pl-8">
              <h4 className="font-semibold text-gray-900">Workflow Progress</h4>
              <WorkflowTimeline steps={timelineSteps} />
            </div>
          </div>
        </div>

        <DialogFooter className="border-t pt-4">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
