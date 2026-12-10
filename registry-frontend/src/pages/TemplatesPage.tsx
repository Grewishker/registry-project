import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaPlus, FaEdit } from 'react-icons/fa';
import { api } from '../api/axios';
import { Table, type Column } from '../components/Table';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import TextAreaField from '../components/TextAreaField';
import { PrimaryButton } from '../components/Buttons';
import { useAuth } from '../context/AuthContext';
import type { LetterTemplate } from '../types';

const CATEGORY_OPTIONS = [
  { value: 'MEMO', label: 'Memo' },
  { value: 'CIRCULAR', label: 'Circular' },
  { value: 'QUERY', label: 'Query Letter' },
  { value: 'INTRODUCTION', label: 'Introduction Letter' },
  { value: 'APPOINTMENT', label: 'Appointment Letter' },
  { value: 'INVITATION', label: 'Invitation Letter' },
  { value: 'TRANSFER', label: 'Transfer Letter' },
  { value: 'OTHER', label: 'Other' },
];

export default function TemplatesPage() {
  const { isSuperAdmin, hasRole } = useAuth();
  const canManage = isSuperAdmin || hasRole('DEPT_HEAD');

  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LetterTemplate | null>(null);
  const [form, setForm] = useState({ name: '', category: 'OTHER', body_html: '' });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/templates/letter-templates/').then((res) => setTemplates(res.data.results ?? res.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ name: '', category: 'OTHER', body_html: '' }); setModalOpen(true); };
  const openEdit = (t: LetterTemplate) => { setEditing(t); setForm({ name: t.name, category: t.category, body_html: t.body_html }); setModalOpen(true); };

  const handleSave = async () => {
    if (!form.name || !form.body_html) {
      toast.error('Name and body are required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/templates/letter-templates/${editing.id}/`, form);
      } else {
        await api.post('/templates/letter-templates/', form);
      }
      toast.success('Template saved.');
      setModalOpen(false);
      load();
    } catch {
      toast.error('Could not save the template.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<LetterTemplate>[] = [
    { key: 'name', label: 'Name', render: (v, row) => (
      <span className="flex items-center gap-2 font-medium text-gray-800">
        {v as string}
        {row.is_demo && <span className="text-xs bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">demo</span>}
      </span>
    ) },
    { key: 'category', label: 'Category' },
    { key: 'department_name', label: 'Scope', render: (v) => (v as string | null) || 'All departments' },
    { key: 'placeholders', label: 'Placeholders', render: (v) => (v as string[]).length ? (v as string[]).join(', ') : '—' },
    ...(canManage ? [{
      key: 'id', label: '', render: (_v: unknown, row: LetterTemplate) => (
        <button onClick={(e) => { e.stopPropagation(); openEdit(row); }} className="text-gray-400 hover:text-[#2B2B8F]">
          <FaEdit />
        </button>
      ),
    } as Column<LetterTemplate>] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Letter Templates</h1>
          <p className="text-gray-500 text-sm mt-1">Reusable formats for outgoing letters. Demo ones are placeholders — replace anytime.</p>
        </div>
        {canManage && <PrimaryButton icon={FaPlus} onClick={openNew}>New Template</PrimaryButton>}
      </div>

      <Table<LetterTemplate> columns={columns} data={templates} loading={loading} searchable pagination itemsPerPage={10} emptyMessage="No templates yet." />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Template' : 'New Template'} size="lg" position="right">
        <InputField label="Template Name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <SelectField label="Category" value={form.category} onChange={(v) => setForm((f) => ({ ...f, category: String(v) }))} options={CATEGORY_OPTIONS} />
        <TextAreaField
          label="Body"
          value={form.body_html}
          onChange={(v) => setForm((f) => ({ ...f, body_html: v }))}
          rows={12}
          helpText="Use {{placeholder}} for merge fields, e.g. {{recipient_name}}, {{date}}, {{subject}}."
        />
        <PrimaryButton onClick={handleSave} loading={saving} className="w-full">Save Template</PrimaryButton>
      </Modal>
    </div>
  );
}
