import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FaLock,
  FaExchangeAlt,
  FaPlus,
  FaFolderOpen,
  FaStickyNote,
  FaPaperclip,
  FaBuilding,
  FaMapMarkerAlt,
  FaUser,
  FaCalendarAlt,
  FaArrowRight,
} from 'react-icons/fa';
import { api } from '../api/axios';
import { StatusBadge, PriorityBadge, OverdueBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import { OutlineButton, PrimaryButton } from '../components/Buttons';
import type { Correspondence, FileMovement, FileRecord, User } from '../types';

const STATUS_STAMP_COLORS: Record<string, string> = {
  OPEN: 'border-emerald-500 text-emerald-600',
  IN_PROGRESS: 'border-blue-500 text-blue-600',
  PENDING_ACTION: 'border-orange-500 text-orange-600',
  CLOSED: 'border-slate-500 text-slate-600',
  ARCHIVED: 'border-stone-400 text-stone-500',
};

const STATUS_STAMP_LABELS: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  PENDING_ACTION: 'Pending Action',
  CLOSED: 'Closed',
  ARCHIVED: 'Archived',
};

export default function FileDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<FileRecord | null>(null);
  const [correspondence, setCorrespondence] = useState<Correspondence[]>([]);
  const [movements, setMovements] = useState<FileMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [movementForm, setMovementForm] = useState({ to_user: '', reason: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [fileRes, corrRes, moveRes] = await Promise.all([
        api.get(`/filing/file-records/${id}/`),
        api.get('/correspondence/correspondence/', { params: { file_record: id } }),
        api.get('/filing/file-movements/', { params: { file_record: id } }),
      ]);
      setFile(fileRes.data);
      setCorrespondence(corrRes.data.results ?? corrRes.data);
      setMovements(moveRes.data.results ?? moveRes.data);
    } catch {
      toast.error('Could not load this file record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  useEffect(() => {
    if (movementModalOpen) {
      api.get('/auth/users/').then((res) => setUsers(res.data.results ?? res.data));
    }
  }, [movementModalOpen]);

  const logMovement = async () => {
    if (!movementForm.to_user || !movementForm.reason) {
      toast.error('Recipient and reason are required.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/filing/file-movements/', {
        file_record: id,
        to_user: movementForm.to_user,
        reason: movementForm.reason,
      });
      toast.success('Movement logged.');
      setMovementModalOpen(false);
      setMovementForm({ to_user: '', reason: '' });
      load();
    } catch {
      toast.error('Could not log the movement.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !file) {
    return (
      <div className="space-y-6">
        <div className="h-32 bg-stone-100 border border-stone-200 rounded-xl animate-pulse" />
        <div className="h-64 bg-stone-100 border border-stone-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  const stampColor = STATUS_STAMP_COLORS[file.status] ?? 'border-slate-500 text-slate-600';
  const stampLabel = STATUS_STAMP_LABELS[file.status] ?? file.status;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <button
        onClick={() => navigate('/files')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-800 transition"
      >
        ← Back to drawer
      </button>

      {/* The opened folder */}
      <div className="relative">
        {/* Folder tab on top */}
        <div className="relative flex items-end">
          <div className="relative h-7 w-44 rounded-t-lg border border-b-0 border-stone-300 bg-gradient-to-b from-blue-100 to-blue-200 flex items-center gap-2 px-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
            <FaFolderOpen className="text-blue-700 text-xs" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-blue-800/80">
              File Record
            </span>
          </div>
          {file.is_confidential && (
            <div className="ml-3 mb-1.5 flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5">
              <FaLock className="text-rose-500 text-[9px]" />
              <span className="text-[9px] font-semibold uppercase tracking-wide text-rose-600">
                Confidential
              </span>
            </div>
          )}
        </div>

        {/* Folder body */}
        <div className="relative -mt-px rounded-b-xl rounded-tr-xl border border-stone-300 bg-gradient-to-b from-blue-50 to-blue-100/70 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.15)] overflow-hidden">
          {/* Faint ruled-paper texture */}
          <div
            className="absolute inset-0 opacity-[0.35] pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent, transparent 27px, rgba(180,140,80,0.15) 27px, rgba(180,140,80,0.15) 28px)',
            }}
          />

          {/* Header band — like a printed label on the folder */}
          <div className="relative border-b border-dashed border-blue-300/70 bg-white/50 px-6 py-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 rounded bg-stone-800/90 px-2 py-0.5">
                    <span className="text-[10px] font-mono font-semibold text-blue-100 tracking-widest">
                      {file.file_number}
                    </span>
                  </span>
                  <span className="text-xs text-stone-400">
                    {file.cabinet_name}
                    {file.category_name ? ` / ${file.category_name}` : ''}
                  </span>
                </div>
                <h1 className="text-2xl font-bold text-stone-800 leading-tight truncate">
                  {file.title}
                </h1>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {/* Rubber stamp for status */}
                <div
                  className={[
                    'px-3 py-1.5 rounded border-2 border-dashed font-black uppercase tracking-wider text-xs rotate-[-4deg]',
                    stampColor,
                  ].join(' ')}
                  style={{ letterSpacing: '0.15em' }}
                >
                  {stampLabel}
                </div>
                <OutlineButton icon={FaExchangeAlt} onClick={() => setMovementModalOpen(true)}>
                  Move File
                </OutlineButton>
              </div>
            </div>

            {/* Meta strip — like fields printed on a folder */}
            <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3">
              <div className="flex items-start gap-2">
                <FaBuilding className="text-blue-600/70 text-xs mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Department</p>
                  <p className="text-sm font-medium text-stone-700 truncate">{file.department_name}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <FaMapMarkerAlt className="text-blue-600/70 text-xs mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Drawer Location</p>
                  <p className="text-sm font-medium text-stone-700 truncate">{file.drawer_location || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <FaUser className="text-blue-600/70 text-xs mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Opened By</p>
                  <p className="text-sm font-medium text-stone-700 truncate">{file.opened_by_name || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <FaCalendarAlt className="text-blue-600/70 text-xs mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Opened Date</p>
                  <p className="text-sm font-medium text-stone-700 truncate">{file.opened_date}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Papers inside the folder */}
          <div className="relative px-6 py-6 space-y-6">
            {/* Section: Correspondence — as stacked papers */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FaStickyNote className="text-blue-700 text-sm" />
                  <h2 className="font-semibold text-stone-800">Correspondence in this File</h2>
                  <span className="text-xs text-stone-400">
                    ({correspondence.length})
                  </span>
                </div>
                <Link to={`/incoming/new?file_record=${file.id}`}>
                  <OutlineButton icon={FaPlus} size="sm">Log Letter Into This File</OutlineButton>
                </Link>
              </div>

              {correspondence.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 rounded-lg border-2 border-dashed border-blue-300/60 bg-white/40">
                  <FaPaperclip className="text-3xl text-blue-400/70 mb-2" />
                  <p className="text-sm font-medium text-stone-500">No papers clipped inside yet</p>
                  <p className="text-xs text-stone-400 mt-0.5">Log a letter to start filling this file.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {correspondence.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => navigate(`/correspondence/${c.id}`)}
                      className={[
                        'group relative w-full text-left',
                        'rounded-md border border-stone-200 bg-white',
                        'shadow-[0_1px_0_rgba(0,0,0,0.03),0_2px_6px_-2px_rgba(0,0,0,0.08)]',
                        'hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(0,0,0,0.15)]',
                        'transition-all duration-200',
                        'px-4 py-3',
                      ].join(' ')}
                    >
                      {/* Red margin line — like a sheet of paper */}
                      <div className="absolute left-8 top-0 bottom-0 w-px bg-rose-200/70" />

                      <div className="relative flex items-start justify-between gap-4 pl-6">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-mono font-semibold text-stone-500 tracking-wider">
                              {c.reference_number}
                            </span>
                            <span
                              className={[
                                'text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded',
                                c.direction === 'INCOMING'
                                  ? 'bg-sky-50 text-sky-600'
                                  : 'bg-violet-50 text-violet-600',
                              ].join(' ')}
                            >
                              {c.direction}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-stone-800 truncate">
                            {c.subject}
                          </p>
                          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-stone-400">
                            <span>
                              Assigned:{' '}
                              <span className="text-stone-600 font-medium">
                                {c.assigned_to_name || '—'}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <PriorityBadge priority={c.priority as string} />
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={c.status as string} />
                            {c.is_overdue && <OverdueBadge />}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Section: Movement history — routing slip */}
            {movements.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <FaExchangeAlt className="text-blue-700 text-sm" />
                  <h2 className="font-semibold text-stone-800">Routing Slip</h2>
                  <span className="text-xs text-stone-400">({movements.length})</span>
                </div>

                <div className="rounded-md border border-stone-200 bg-white shadow-[0_1px_0_rgba(0,0,0,0.03),0_2px_6px_-2px_rgba(0,0,0,0.08)] overflow-hidden">
                  <div className="px-4 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                      Movement History
                    </span>
                    <span className="text-[10px] font-mono text-stone-400">
                      {file.file_number}
                    </span>
                  </div>
                  <ol className="divide-y divide-stone-100">
                    {movements.map((m, idx) => (
                      <li key={m.id} className="relative px-4 py-3 flex items-start gap-3">
                        {/* Timeline dot */}
                        <div className="relative flex flex-col items-center pt-1">
                          <span className="w-2 h-2 rounded-full bg-blue-500 ring-2 ring-blue-100" />
                          {idx < movements.length - 1 && (
                            <span className="absolute top-3 w-px h-8 bg-stone-200" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-sm flex-wrap">
                            <span className="font-medium text-stone-700">
                              {m.from_user_name || 'Registry'}
                            </span>
                            <FaArrowRight className="text-[8px] text-stone-400" />
                            <span className="font-medium text-stone-700">
                              {m.to_user_name}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">{m.reason}</p>
                        </div>
                        <span className="text-[11px] text-stone-400 shrink-0 whitespace-nowrap">
                          {new Date(m.moved_at).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            )}
          </div>

          {/* Bottom edge shading */}
          <div className="h-1.5 bg-gradient-to-b from-blue-200/0 to-blue-300/50" />
        </div>
      </div>

      {/* Movement modal — restyled slightly to match the folder aesthetic */}
      <Modal isOpen={movementModalOpen} onClose={() => setMovementModalOpen(false)} title="Log File Movement" size="sm" position="right">
        <SelectField
          label="Send To" required
          value={movementForm.to_user}
          onChange={(v) => setMovementForm((f) => ({ ...f, to_user: String(v) }))}
          options={users.map((u) => ({ value: u.id, label: u.full_name }))}
          searchable
        />
        <InputField label="Reason" value={movementForm.reason} onChange={(v) => setMovementForm((f) => ({ ...f, reason: v }))} required />
        <PrimaryButton onClick={logMovement} loading={saving} className="w-full">Log Movement</PrimaryButton>
      </Modal>
    </div>
  );
}