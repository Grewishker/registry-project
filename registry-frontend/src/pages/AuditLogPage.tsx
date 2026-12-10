import { usePaginatedFetch } from '../hooks/usePaginatedFetch';
import { Table, type Column } from '../components/Table';
import type { AuditLog } from '../types';

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-50 text-green-700',
  UPDATE: 'bg-blue-50 text-blue-700',
  DELETE: 'bg-[#CC0000]/10 text-[#CC0000]',
};

export default function AuditLogPage() {
  const { data, meta, loading, goToPage } = usePaginatedFetch<AuditLog>('/audit/audit-logs/');

  const columns: Column<AuditLog>[] = [
    { key: 'created_at', label: 'When', render: (v) => new Date(v as string).toLocaleString() },
    { key: 'actor_name', label: 'Who' },
    { key: 'action', label: 'Action', render: (v) => (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${ACTION_COLORS[v as string] || 'bg-gray-100 text-gray-600'}`}>{v as string}</span>
    ) },
    { key: 'model_name', label: 'Model' },
    { key: 'object_repr', label: 'Record' },
    { key: 'ip_address', label: 'IP', render: (v) => (v as string | null) || '—' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
        <p className="text-gray-500 text-sm mt-1">Who touched what, and when — nothing here can be edited or deleted.</p>
      </div>

      <Table<AuditLog>
        columns={columns}
        data={data}
        loading={loading}
        searchable={false}
        serverPagination={{ meta, onPageChange: goToPage }}
        emptyMessage="No activity recorded yet."
      />
    </div>
  );
}
