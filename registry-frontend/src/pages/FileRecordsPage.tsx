import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaPlus, FaLock, FaFolder, FaFolderOpen, FaFileAlt, FaArchive } from 'react-icons/fa';
import { api } from '../api/axios';
import { usePaginatedFetch } from '../hooks/usePaginatedFetch';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import { PrimaryButton } from '../components/Buttons';
import { useAuth } from '../context/AuthContext';
import type { Cabinet, Department, FileRecord } from '../types';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'PENDING_ACTION', label: 'Pending Action' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const STATUS_TAB_COLORS: Record<string, string> = {
  OPEN: 'bg-emerald-600',
  IN_PROGRESS: 'bg-blue-500',
  PENDING_ACTION: 'bg-orange-500',
  CLOSED: 'bg-slate-500',
  ARCHIVED: 'bg-stone-400',
};

const STATUS_TAB_LABELS: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  PENDING_ACTION: 'Pending',
  CLOSED: 'Closed',
  ARCHIVED: 'Archived',
};

export default function FileRecordsPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, hasRole } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [openingId, setOpeningId] = useState<number | null>(null);

  const { data, meta, loading, goToPage, refetch } = usePaginatedFetch<FileRecord>('/filing/file-records/', {
    params: { status: statusFilter || undefined },
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [cabinets, setCabinets] = useState<Cabinet[]>([]);
  const [form, setForm] = useState({ title: '', department: '', cabinet: '', category: '', is_confidential: false });
  const [saving, setSaving] = useState(false);

  const canCreate = isSuperAdmin || hasRole('DEPT_HEAD') || hasRole('SECRETARY');

  useEffect(() => {
    if (modalOpen) {
      api.get('/departments/departments/').then((res) => setDepartments(res.data.results ?? res.data));
    }
  }, [modalOpen]);

  useEffect(() => {
    if (form.department) {
      api.get('/departments/cabinets/', { params: { department: form.department } })
        .then((res) => setCabinets(res.data.results ?? res.data));
    }
  }, [form.department]);

  const selectedCabinet = cabinets.find((c) => String(c.id) === form.cabinet);

  const handleCreate = async () => {
    if (!form.title || !form.department || !form.cabinet) {
      toast.error('Title, department, and cabinet are required.');
      return;
    }
    setSaving(true);
    try {
      const { data: created } = await api.post('/filing/file-records/', {
        title: form.title,
        department: form.department,
        cabinet: form.cabinet,
        category: form.category || null,
        is_confidential: form.is_confidential,
      });
      toast.success('File record created.');
      setModalOpen(false);
      setForm({ title: '', department: '', cabinet: '', category: '', is_confidential: false });
      refetch();
      navigate(`/files/${created.id}`);
    } catch {
      toast.error('Could not create the file record.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenFile = (row: FileRecord) => {
    setOpeningId(row.id);
    // Small delay so the "pull out" animation plays before navigation
    setTimeout(() => navigate(`/files/${row.id}`), 420);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">File Records</h1>
          <p className="text-gray-500 text-sm mt-1">Every folder in the registry, digital and physical.</p>
        </div>
        {canCreate && (
          <PrimaryButton icon={FaPlus} onClick={() => setModalOpen(true)}>New File</PrimaryButton>
        )}
      </div>

      {/* Cabinet / Drawer chrome */}
      <div className="relative">
        {/* Drawer label holder */}
        <div className="flex items-center gap-3 mb-3">
          <div className="flex items-center gap-2 rounded-md border border-blue-700/30 bg-gradient-to-b from-blue-50 to-blue-100 px-3 py-1.5 shadow-inner">
            <FaArchive className="text-blue-700 text-xs" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-blue-800">
             Filers and Folders
            </span>
          </div>
          <div className="flex-1 h-px bg-gradient-to-r from-blue-200 to-transparent" />
          <span className="text-xs text-gray-400">
            {meta.totalCount} {meta.totalCount === 1 ? 'folder' : 'folders'}
          </span>
        </div>

        {/* The drawer body */}
        <div className="p-4 bg-white rounded-md shadow-sm">
          {/* Status tabs acting as drawer dividers */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.value;
              return (
                <button
                  key={f.value || 'all'}
                  onClick={() => setStatusFilter(f.value)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-t-md border-b-2 transition-all',
                    active
                      ? 'bg-white text-gray-900 border-blue-500 shadow-sm'
                      : 'bg-stone-50/60 text-gray-500 border-transparent hover:bg-white/70 hover:text-gray-700',
                  ].join(' ')}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Folders grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 rounded-md bg-stone-200/70 animate-pulse"
                />
              ))}
            </div>
          ) : data.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FaFolderOpen className="text-5xl text-stone-300 mb-3" />
              <p className="text-stone-500 font-medium">This drawer is empty</p>
              <p className="text-stone-400 text-sm mt-1">No file records found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-5">
              {data.map((row) => {
                const isOpening = openingId === row.id;
                const tabColor = STATUS_TAB_COLORS[row.status] ?? 'bg-slate-500';
                return (
                  <button
                    key={row.id}
                    onClick={() => handleOpenFile(row)}
                    className={[
                      'group relative text-left focus:outline-none',
                      isOpening ? 'z-20' : 'z-10 hover:z-20',
                    ].join(' ')}
                    style={{ perspective: '800px' }}
                  >
                    {/* Folder tab */}
                    <div className="relative flex items-end">
                      <div
                        className={[
                          'relative h-6 w-28 rounded-t-md border border-b-0 border-stone-300',
                          'bg-gradient-to-b from-blue-100 to-blue-200',
                          'shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]',
                          'flex items-center px-2 gap-1.5',
                        ].join(' ')}
                      >
                        {/* Status dot on the tab */}
                        <span className={`w-1.5 h-1.5 rounded-full ${tabColor}`} />
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-800/80 truncate">
                          {STATUS_TAB_LABELS[row.status] ?? row.status}
                        </span>
                      </div>

                      {/* Confidential lock badge */}
                      {row.is_confidential && (
                        <div className="ml-2 mb-1 flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5">
                          <FaLock className="text-rose-500 text-[9px]" />
                          <span className="text-[9px] font-semibold uppercase tracking-wide text-rose-600">
                            Confidential
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Folder body */}
                    <div
                      className={[
                        'relative -mt-px rounded-b-md rounded-tr-md border border-stone-300',
                        'bg-gradient-to-b from-blue-50 to-blue-100',
                        'shadow-[0_2px_0_rgba(0,0,0,0.04),0_4px_10px_-2px_rgba(0,0,0,0.12)]',
                        'transition-all duration-300 ease-out origin-top',
                        'group-hover:-translate-y-1.5 group-hover:shadow-[0_10px_20px_-6px_rgba(0,0,0,0.25)]',
                        isOpening ? 'translate-y-2 rotate-x-6 opacity-0' : '',
                      ].join(' ')}
                      style={{
                        transformStyle: 'preserve-3d',
                      }}
                    >
                      {/* Paper peeking out */}
                      <div className="absolute inset-x-3 top-0 h-2 bg-white/80 rounded-b-sm border border-stone-200 border-t-0 -translate-y-1.5 group-hover:-translate-y-2.5 transition-transform duration-300" />

                      <div className="relative p-3.5 space-y-2.5">
                        {/* File number strip */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded bg-stone-800/90 px-1.5 py-0.5">
                            <FaFileAlt className="text-[8px] text-blue-200" />
                            <span className="text-[10px] font-mono font-semibold text-blue-100 tracking-wider">
                              {row.file_number}
                            </span>
                          </span>
                          <span className="text-[10px] text-stone-400">
                            {row.opened_date}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 className="text-sm font-semibold text-stone-800 leading-snug line-clamp-2 min-h-[2.5rem]">
                          {row.title}
                        </h3>

                        {/* Meta rows */}
                        <div className="space-y-1 pt-1 border-t border-dashed border-blue-300/60">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-stone-400">Cabinet</span>
                            <span className="font-medium text-stone-600 truncate max-w-[60%] text-right">
                              {row.cabinet_name}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-stone-400">Category</span>
                            <span className="font-medium text-stone-600 truncate max-w-[60%] text-right">
                              {row.category_name || '—'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-stone-400">Letters</span>
                            <span className="inline-flex items-center gap-1 font-medium text-stone-600">
                              <FaFileAlt className="text-[8px] text-stone-400" />
                              {row.correspondence_count}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom edge shading for depth */}
                      <div className="h-1.5 rounded-b-md bg-gradient-to-b from-blue-200/0 to-blue-300/50" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 px-1">
            <span className="text-xs text-gray-500">
              Page {meta.currentPage} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => goToPage(meta.currentPage - 1)}
                disabled={meta.currentPage <= 1}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>
              <button
                onClick={() => goToPage(meta.currentPage + 1)}
                disabled={meta.currentPage >= meta.totalPages}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create modal stays the same */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Open a New File Record" position="right" size="sm">
        <InputField label="Title" value={form.title} onChange={(v) => setForm((f) => ({ ...f, title: v }))} required />
        <SelectField
          label="Department" required
          value={form.department}
          onChange={(v) => setForm((f) => ({ ...f, department: String(v), cabinet: '', category: '' }))}
          options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
        />
        {form.department && (
          <SelectField
            label="Cabinet" required
            value={form.cabinet}
            onChange={(v) => setForm((f) => ({ ...f, cabinet: String(v), category: '' }))}
            options={cabinets.map((c) => ({ value: String(c.id), label: c.name }))}
          />
        )}
        {selectedCabinet && selectedCabinet.categories.length > 0 && (
          <SelectField
            label="Category (optional)"
            value={form.category}
            onChange={(v) => setForm((f) => ({ ...f, category: String(v) }))}
            options={[{ value: '', label: 'None' }, ...selectedCabinet.categories.map((c) => ({ value: String(c.id), label: c.name }))]}
          />
        )}
        <label className="flex items-center gap-2 text-sm text-gray-600 mb-4">
          <input
            type="checkbox"
            checked={form.is_confidential}
            onChange={(e) => setForm((f) => ({ ...f, is_confidential: e.target.checked }))}
          />
          Mark as confidential
        </label>
        <PrimaryButton onClick={handleCreate} loading={saving} className="w-full">Create File</PrimaryButton>
      </Modal>
    </div>
  );
}