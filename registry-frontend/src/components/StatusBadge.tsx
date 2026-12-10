import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  OPEN: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  PENDING_ACTION: 'bg-amber-50 text-amber-700 border-amber-200',
  ACTIONED: 'bg-teal-50 text-teal-700 border-teal-200',
  FILED: 'bg-green-50 text-green-700 border-green-200',
  CLOSED: 'bg-gray-100 text-gray-600 border-gray-200',
  ARCHIVED: 'bg-gray-100 text-gray-500 border-gray-200',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_STYLES[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
    {status.replace(/_/g, ' ')}
  </span>
);

const PRIORITY_STYLES: Record<string, string> = {
  LOW: 'bg-gray-100 text-gray-600',
  NORMAL: 'bg-blue-50 text-blue-700',
  HIGH: 'bg-orange-50 text-orange-700',
  URGENT: 'bg-[#CC0000]/10 text-[#CC0000]',
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => (
  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${PRIORITY_STYLES[priority] || 'bg-gray-100 text-gray-600'}`}>
    {priority}
  </span>
);

export const OverdueBadge: React.FC = () => (
  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#CC0000] text-white">
    OVERDUE
  </span>
);
