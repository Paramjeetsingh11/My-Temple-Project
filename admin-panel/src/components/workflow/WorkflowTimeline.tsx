'use client';

import React from 'react';
import { Check, Clock, X } from 'lucide-react';

interface TimelineStep {
  label: string;
  status: 'completed' | 'current' | 'pending' | 'failed';
  date?: string;
  user?: string;
}

interface WorkflowTimelineProps {
  steps: TimelineStep[];
}

export function WorkflowTimeline({ steps }: WorkflowTimelineProps) {
  return (
    <div className="relative">
      {/* Connector Line */}
      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-100 -translate-x-1/2 z-0" />
      
      <div className="space-y-8 relative z-10">
        {steps.map((step, idx) => {
          const isCompleted = step.status === 'completed';
          const isCurrent = step.status === 'current';
          const isFailed = step.status === 'failed';
          
          return (
            <div key={idx} className="flex items-start gap-4">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors duration-300 ${
                isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' :
                isCurrent ? 'bg-blue-500 border-blue-500 text-white' :
                isFailed ? 'bg-rose-500 border-rose-500 text-white' :
                'bg-white border-gray-200 text-gray-300'
              }`}>
                {isCompleted ? <Check className="w-5 h-5" /> : 
                 isFailed ? <X className="w-5 h-5" /> :
                 <Clock className="w-5 h-5" />}
              </div>
              
              <div className="flex-1 pt-1">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-1">
                  <h4 className={`font-semibold ${
                    isCompleted || isCurrent ? 'text-gray-900' : 'text-gray-400'
                  }`}>
                    {step.label}
                  </h4>
                  {step.date && (
                    <span className="text-xs text-gray-400">
                      {new Date(step.date).toLocaleString()}
                    </span>
                  )}
                </div>
                {step.user && (
                  <p className="text-sm text-gray-500 mt-0.5">
                    by <span className="font-medium text-gray-700">{step.user}</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
