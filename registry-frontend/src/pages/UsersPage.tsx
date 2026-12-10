import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaPlus, FaDownload, FaUserShield, FaKey, FaEdit, FaTrash, FaStar } from 'react-icons/fa';
import { api } from '../api/axios';
import { Table, type Column } from '../components/Table';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import { PrimaryButton, OutlineButton } from '../components/Buttons';
import { useAuth } from '../context/AuthContext';
import type { Department, Permission, Role, User, UserDepartmentRole } from '../types';

export default function UsersPage() {
  const { isSuperAdmin } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [assignments, setAssignments] = useState<UserDepartmentRole[]>([]);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [roleForm, setRoleForm] = useState({ name: '', code: '', description: '', permission_ids: [] as number[] });

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ full_name: '', email: '', phone: '', staff_id: '', password: '' });

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ user: '', department: '', role: '' });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/auth/users/').then((res) => setUsers(res.data.results ?? res.data)).finally(() => setLoading(false));
    api.get('/rbac/assignments/').then((res) => setAssignments(res.data.results ?? res.data));
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    api.get('/departments/departments/').then((res) => setDepartments(res.data.results ?? res.data));
    api.get('/rbac/roles/').then((res) => setRoles(res.data.results ?? res.data));
    api.get('/rbac/permissions/').then((res) => setPermissions(res.data.results ?? res.data));
  }, []);

  const createUser = async () => {
    if (!newUser.full_name || !newUser.email || !newUser.password) {
      toast.error('Name, email, and password are required.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/users/', newUser);
      toast.success('User created.');
      setCreateModalOpen(false);
      setNewUser({ full_name: '', email: '', phone: '', staff_id: '', password: '' });
      load();
    } catch {
      toast.error('Could not create user — check the email is unique and the password is at least 8 characters.');
    } finally {
      setSaving(false);
    }
  };

  const assignRole = async () => {
    if (!assignForm.user || !assignForm.department || !assignForm.role) {
      toast.error('User, department, and role are all required.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/rbac/assignments/', assignForm);
      toast.success('Role assigned.');
      setAssignModalOpen(false);
      setAssignForm({ user: '', department: '', role: '' });
      load();
    } catch {
      toast.error('Could not assign the role.');
    } finally {
      setSaving(false);
    }
  };

  const openRoleModal = (role?: Role) => {
    setEditingRole(role ?? null);
    setRoleForm({
      name: role?.name ?? '',
      code: role?.code ?? '',
      description: role?.description ?? '',
      permission_ids: role ? permissions.filter((permission) => role.permissions.includes(permission.code)).map((permission) => permission.id) : [],
    });
    setRoleModalOpen(true);
  };

  const saveRole = async () => {
    if (!roleForm.name || !roleForm.code) {
      toast.error('Role name and code are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...roleForm, code: roleForm.code.toUpperCase().replace(/\s+/g, '_') };
      if (editingRole) await api.patch(`/rbac/roles/${editingRole.id}/`, payload);
      else await api.post('/rbac/roles/', payload);
      toast.success(editingRole ? 'Role updated.' : 'Role created.');
      setRoleModalOpen(false);
      api.get('/rbac/roles/').then((res) => setRoles(res.data.results ?? res.data));
    } catch {
      toast.error('Could not save the role. Check that the role code is unique.');
    } finally {
      setSaving(false);
    }
  };

  const deleteRole = async (role: Role) => {
    if (role.is_system || !window.confirm(`Delete the ${role.name} role?`)) return;
    try {
      await api.delete(`/rbac/roles/${role.id}/`);
      setRoles((current) => current.filter((item) => item.id !== role.id));
      toast.success('Role deleted.');
    } catch {
      toast.error('Could not delete a role that is still assigned.');
    }
  };

  const updateAssignment = async (assignment: UserDepartmentRole, isPrimary: boolean) => {
    try {
      await api.patch(`/rbac/assignments/${assignment.id}/`, { is_primary: isPrimary });
      load();
      toast.success(isPrimary ? 'Primary department updated.' : 'Assignment updated.');
    } catch {
      toast.error('Could not update the assignment.');
    }
  };

  const removeAssignment = async (assignment: UserDepartmentRole) => {
    if (!window.confirm(`Revoke ${assignment.role_name} from ${assignment.user_name}?`)) return;
    try {
      await api.delete(`/rbac/assignments/${assignment.id}/`);
      setAssignments((current) => current.filter((item) => item.id !== assignment.id));
      toast.success('Assignment revoked.');
      load();
    } catch {
      toast.error('Could not revoke the assignment.');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Name', 'Email', 'Staff ID', 'Roles'],
      ...users.map((u) => [
        u.full_name,
        u.email,
        u.staff_id,
        u.is_super_admin ? 'Super Admin' : u.department_roles.map((r) => `${r.role_name} @ ${r.department_name}`).join('; '),
      ]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'registry_users.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<User>[] = [
    { key: 'full_name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'staff_id', label: 'Staff ID', render: (v) => String(v ?? '') || '—' },
    {
      key: 'department_roles', label: 'Roles',
      render: (_v, row) => (
        <div className="flex flex-wrap gap-1">
          {row.is_super_admin && <RoleTag label="Super Admin" />}
          {row.department_roles.map((dr) => (
            <RoleTag key={`${dr.department_id}-${dr.role_code}`} label={`${dr.role_name} · ${dr.department_name}`} />
          ))}
          {!row.is_super_admin && row.department_roles.length === 0 && <span className="text-gray-400 text-xs">No roles assigned</span>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users & Roles</h1>
          <p className="text-gray-500 text-sm mt-1">Manage accounts and department-scoped role assignments.</p>
        </div>
        <div className="flex gap-2">
          <OutlineButton icon={FaDownload} onClick={exportCsv}>Export CSV</OutlineButton>
          <OutlineButton icon={FaUserShield} onClick={() => setAssignModalOpen(true)}>Assign Role</OutlineButton>
          {isSuperAdmin && <PrimaryButton icon={FaPlus} onClick={() => setCreateModalOpen(true)}>New User</PrimaryButton>}
        </div>
      </div>

      <Table<User> columns={columns} data={users} loading={loading} searchable searchPlaceholder="Search by name or email…" emptyMessage="No users found." />

      <section className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-900">Role assignments</h2>
            <p className="text-sm text-gray-500 mt-1">Review department scope, primary departments, and revoke access.</p>
          </div>
          <OutlineButton icon={FaUserShield} onClick={() => setAssignModalOpen(true)}>Assign role</OutlineButton>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <th className="px-5 py-3">User</th><th className="px-5 py-3">Department</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Primary</th><th className="px-5 py-3 text-right">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {assignments.map((assignment) => <tr key={assignment.id}>
                <td className="px-5 py-3"><p className="font-medium text-gray-800">{assignment.user_name}</p><p className="text-xs text-gray-400">{assignment.user_email}</p></td>
                <td className="px-5 py-3 text-gray-600">{assignment.department_name}</td>
                <td className="px-5 py-3"><span className="font-medium text-[#2B2B8F]">{assignment.role_name}</span><span className="block text-xs text-gray-400">{assignment.role_code}</span></td>
                <td className="px-5 py-3">{assignment.is_primary ? <span className="text-amber-600 text-xs font-medium">Primary</span> : <button title="Set as primary" onClick={() => updateAssignment(assignment, true)} className="text-gray-400 hover:text-amber-600"><FaStar /></button>}</td>
                <td className="px-5 py-3 text-right"><button title="Revoke assignment" onClick={() => removeAssignment(assignment)} className="text-gray-400 hover:text-red-600"><FaTrash /></button></td>
              </tr>)}
              {!assignments.length && <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400">No role assignments found.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {isSuperAdmin && <section className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div><h2 className="font-semibold text-gray-900">Roles & permissions</h2><p className="text-sm text-gray-500 mt-1">Define reusable roles from the system permission catalog.</p></div>
          <PrimaryButton icon={FaPlus} onClick={() => openRoleModal()}>New role</PrimaryButton>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => <article key={role.id} className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-gray-900">{role.name}</h3><p className="text-xs text-gray-400 font-mono mt-1">{role.code}</p></div><div className="flex gap-3"><button title="Edit role permissions" onClick={() => openRoleModal(role)} className="text-gray-400 hover:text-[#2B2B8F]"><FaEdit /></button>{!role.is_system && <button title="Delete role" onClick={() => deleteRole(role)} className="text-gray-400 hover:text-red-600"><FaTrash /></button>}</div></div>
            <p className="text-sm text-gray-500 mt-3 min-h-10">{role.description || 'No description provided.'}</p>
            <p className="text-xs text-gray-500 mt-3 flex items-center gap-2"><FaKey className="text-[#2B2B8F]" /> {role.permissions.length} permissions</p>
          </article>)}
        </div>
      </section>}

          <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Create User"  position="right" size="sm">
        <InputField label="Full Name" value={newUser.full_name} onChange={(v) => setNewUser((f) => ({ ...f, full_name: v }))} required />
        <InputField label="Email" type="email" value={newUser.email} onChange={(v) => setNewUser((f) => ({ ...f, email: v }))} required />
        <InputField label="Phone" value={newUser.phone} onChange={(v) => setNewUser((f) => ({ ...f, phone: v }))} />
        <InputField label="Staff ID" value={newUser.staff_id} onChange={(v) => setNewUser((f) => ({ ...f, staff_id: v }))} />
        <InputField label="Temporary Password" type="password" value={newUser.password} onChange={(v) => setNewUser((f) => ({ ...f, password: v }))} required />
        <PrimaryButton onClick={createUser} loading={saving} className="w-full">Create User</PrimaryButton>
      </Modal>

          <Modal isOpen={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Assign a Department Role"  position="right" size="sm">
        <SelectField label="User" required value={assignForm.user} onChange={(v) => setAssignForm((f) => ({ ...f, user: String(v) }))} options={users.map((u) => ({ value: u.id, label: `${u.full_name} (${u.email})` }))} searchable />
        <SelectField label="Department" required value={assignForm.department} onChange={(v) => setAssignForm((f) => ({ ...f, department: String(v) }))} options={departments.map((d) => ({ value: String(d.id), label: d.name }))} />
        <SelectField label="Role" required value={assignForm.role} onChange={(v) => setAssignForm((f) => ({ ...f, role: String(v) }))} options={roles.map((r) => ({ value: String(r.id), label: r.name }))} />
        <PrimaryButton onClick={assignRole} loading={saving} className="w-full">Assign Role</PrimaryButton>
      </Modal>

      <Modal isOpen={roleModalOpen} onClose={() => setRoleModalOpen(false)} title={editingRole ? 'Edit Role & Permissions' : 'Create Role'} size="lg" position="right">
        <div className="grid gap-4 md:grid-cols-2">
          <InputField label="Role Name" value={roleForm.name} onChange={(v) => setRoleForm((form) => ({ ...form, name: v }))} required />
          <InputField label="Role Code" value={roleForm.code} onChange={(v) => setRoleForm((form) => ({ ...form, code: v }))} required disabled={!!editingRole} />
        </div>
        <InputField label="Description" value={roleForm.description} onChange={(v) => setRoleForm((form) => ({ ...form, description: v }))} />
        <div className="border border-gray-200 rounded-lg overflow-hidden mb-6">
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-200"><h3 className="font-medium text-gray-800">Permission catalog</h3><p className="text-xs text-gray-500 mt-1">Select the capabilities this role grants.</p></div>
          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {permissions.map((permission) => <label key={permission.id} className="flex gap-3 items-start p-2 rounded hover:bg-gray-50"><input type="checkbox" checked={roleForm.permission_ids.includes(permission.id)} onChange={(event) => setRoleForm((form) => ({ ...form, permission_ids: event.target.checked ? [...form.permission_ids, permission.id] : form.permission_ids.filter((id) => id !== permission.id) }))} className="mt-1 accent-[#2B2B8F]" /><span><span className="block text-sm font-medium text-gray-700">{permission.code}</span><span className="block text-xs text-gray-400">{permission.description}</span></span></label>)}
          </div>
        </div>
        <PrimaryButton onClick={saveRole} loading={saving} className="w-full">{editingRole ? 'Save role changes' : 'Create role'}</PrimaryButton>
      </Modal>
    </div>
  );
}

function RoleTag({ label }: { label: string }) {
  return <span className="text-xs bg-[#2B2B8F]/10 text-[#2B2B8F] px-2 py-0.5 rounded-full">{label}</span>;
}
