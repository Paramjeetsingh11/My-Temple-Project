'use client';

import React from 'react';
import { 
  CheckCircle2, 
  Clock, 
  XCircle, 
  ShieldCheck, 
  Send 
} from 'lucide-react';

export type WorkflowStatus = 'PENDING' | 'TRUSTEE_APPROVED' | 'SUPER_ADMIN_APPROVED' | 'PUBLISHED' | 'REJECTED' | 'WITHDRAWN' | 'RESUBMITTED';

interface StatusBadgeProps {
  status: WorkflowStatus;
  className?: string;
}

const statusConfig = {
  PENDING: {
    label: 'Pending Review',
    color: 'bg-amber-100 text-amber-700 border-amber-200',
    icon: Clock
  },
  TRUSTEE_APPROVED: {
    label: 'Trustee Verified',
    color: 'bg-blue-100 text-blue-700 border-blue-200',
    icon: ShieldCheck
  },
  SUPER_ADMIN_APPROVED: {
    label: 'Admin Approved',
    color: 'bg-purple-100 text-purple-700 border-purple-200',
    icon: ShieldCheck
  },
  PUBLISHED: {
    label: 'Published',
    color: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    icon: CheckCircle2
  },
  REJECTED: {
    label: 'Rejected',
    color: 'bg-rose-100 text-rose-700 border-rose-200',
    icon: XCircle
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    color: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: XCircle
  },
  RESUBMITTED: {
    label: 'Resubmitted',
    color: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    icon: Send
  }
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = statusConfig[status] || {
    label: status,
    color: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: Send
  };

  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.color} ${className}`}>
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
}
