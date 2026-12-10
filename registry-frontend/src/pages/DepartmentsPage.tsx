import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaPlus, FaEdit } from 'react-icons/fa';
import { api } from '../api/axios';
import { Table, type Column } from '../components/Table';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import { PrimaryButton } from '../components/Buttons';
import { useAuth } from '../context/AuthContext';
import type { Department } from '../types';

export default function DepartmentsPage() {
  const { isSuperAdmin, hasRole } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({ name: '', code: '', parent_department: '', is_active: true });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/departments/departments/').then((res) => setDepartments(res.data.results ?? res.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const canEdit = (dept: Department) => isSuperAdmin || hasRole('DEPT_HEAD', dept.id);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', code: '', parent_department: '', is_active: true });
    setModalOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      parent_department: dept.parent_department ? String(dept.parent_department) : '',
      is_active: dept.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.code) {
      toast.error('Name and code are required.');
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name,
      code: form.code,
      parent_department: form.parent_department || null,
      is_active: form.is_active,
    };
    try {
      if (editing) {
        await api.patch(`/departments/departments/${editing.id}/`, payload);
      } else {
        await api.post('/departments/departments/', payload);
      }
      toast.success(editing ? 'Department updated.' : 'Department created — add cabinets/categories for it next.');
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.code?.[0] || 'Could not save the department — check the code is unique.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Department>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    {
      key: 'parent_department', label: 'Parent Unit',
      render: (v) => (v ? departments.find((d) => d.id === v)?.name || '—' : '—'),
    },
    { key: 'cabinet_count', label: 'Cabinets' },
    {
      key: 'is_active', label: 'Status',
      render: (v) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${v ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
          {v ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'id', label: '',
      render: (_v, row) => canEdit(row) ? (
        <button onClick={(e) => { e.stopPropagation(); openEdit(row); }} className="text-gray-400 hover:text-[#2B2B8F]">
          <FaEdit />
        </button>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Departments & Units</h1>
          <p className="text-gray-500 text-sm mt-1">Every unit using the registry — add a new one, or update an existing one.</p>
        </div>
        {isSuperAdmin && <PrimaryButton icon={FaPlus} onClick={openNew}>New Department</PrimaryButton>}
      </div>

      <Table<Department> columns={columns} data={departments} loading={loading} searchable searchPlaceholder="Search departments…" emptyMessage="No departments yet." />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'New Department'} size="sm" position="right">
        <InputField label="Name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required placeholder='e.g. "Finance Directorate"' />
        <InputField
          label="Short Code" value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v.toUpperCase() }))} required
          placeholder='e.g. "FIN" — used in file/reference numbers'
          disabled={!!editing}
        />
        <SelectField
          label="Parent Unit (optional)"
          value={form.parent_department}
          onChange={(v) => setForm((f) => ({ ...f, parent_department: String(v) }))}
          options={[{ value: '', label: 'None — top-level unit' }, ...departments.filter((d) => d.id !== editing?.id).map((d) => ({ value: String(d.id), label: d.name }))]}
        />
        {editing && (
          <label className="flex items-center gap-2 text-sm text-gray-600 mb-4">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
            Active
          </label>
        )}
        <PrimaryButton onClick={handleSave} loading={saving} className="w-full">{editing ? 'Save Changes' : 'Create Department'}</PrimaryButton>
      </Modal>
    </div>
  );
}
