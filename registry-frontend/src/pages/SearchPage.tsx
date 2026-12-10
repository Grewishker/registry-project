import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaSearch } from 'react-icons/fa';
import { usePaginatedFetch } from '../hooks/usePaginatedFetch';
import { Table, type Column } from '../components/Table';
import { TableFilters } from '../components/TableFilters';
import { StatusBadge, PriorityBadge, OverdueBadge } from '../components/StatusBadge';
import type { Correspondence, FileRecord } from '../types';

export default function SearchPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'correspondence' | 'files'>('correspondence');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const corr = usePaginatedFetch<Correspondence>('/correspondence/correspondence/', {
    params: { search: query || undefined, status: statusFilter || undefined },
    enabled: tab === 'correspondence',
  });
  const files = usePaginatedFetch<FileRecord>('/filing/file-records/', {
    params: { search: query || undefined, status: statusFilter || undefined },
    enabled: tab === 'files',
  });

  const corrColumns: Column<Correspondence>[] = [
    { key: 'reference_number', label: 'Reference' },
    { key: 'subject', label: 'Subject' },
    { key: 'sender_name', label: 'Sender / Recipient', render: (_v, row) => row.sender_name || row.recipient_name || '—' },
    { key: 'priority', label: 'Priority', render: (v) => <PriorityBadge priority={v as string} /> },
    { key: 'status', label: 'Status', render: (v, row) => <div className="flex gap-2"><StatusBadge status={v as string} />{row.is_overdue && <OverdueBadge />}</div> },
  ];

  const fileColumns: Column<FileRecord>[] = [
    { key: 'file_number', label: 'File Number' },
    { key: 'title', label: 'Title' },
    { key: 'cabinet_name', label: 'Cabinet' },
    { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v as string} /> },
  ];

  const statusFilters = tab === 'correspondence'
    ? [{ value: '', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'IN_PROGRESS', label: 'In Progress' }, { value: 'ACTIONED', label: 'Actioned' }, { value: 'FILED', label: 'Filed' }, { value: 'ARCHIVED', label: 'Archived' }]
    : [{ value: '', label: 'All' }, { value: 'OPEN', label: 'Open' }, { value: 'IN_PROGRESS', label: 'In Progress' }, { value: 'PENDING_ACTION', label: 'Pending Action' }, { value: 'CLOSED', label: 'Closed' }, { value: 'ARCHIVED', label: 'Archived' }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Search the Registry</h1>
        <p className="text-gray-500 text-sm mt-1">By name, sender, subject, reference, or category.</p>
      </div>

      <div className="flex gap-2">
        <OutlineTab active={tab === 'correspondence'} onClick={() => setTab('correspondence')}>Correspondence</OutlineTab>
        <OutlineTab active={tab === 'files'} onClick={() => setTab('files')}>File Records</OutlineTab>
      </div>

      <div className="relative max-w-md">
        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search..."
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2B2B8F]/30 focus:border-[#2B2B8F]"
        />
      </div>

      <TableFilters filters={statusFilters} activeFilter={statusFilter} onFilterChange={setStatusFilter} />

      {tab === 'correspondence' ? (
        <Table<Correspondence>
          columns={corrColumns}
          data={corr.data}
          loading={corr.loading}
          searchable={false}
          serverPagination={{ meta: corr.meta, onPageChange: corr.goToPage }}
          onRowClick={(row) => navigate(`/correspondence/${row.id}`)}
          emptyMessage="No correspondence matches your search."
        />
      ) : (
        <Table<FileRecord>
          columns={fileColumns}
          data={files.data}
          loading={files.loading}
          searchable={false}
          serverPagination={{ meta: files.meta, onPageChange: files.goToPage }}
          onRowClick={(row) => navigate(`/files/${row.id}`)}
          emptyMessage="No file records match your search."
        />
      )}
    </div>
  );
}

function OutlineTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'bg-[#2B2B8F] text-white' : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
      }`}
    >
      {children}
    </button>
  );
}
