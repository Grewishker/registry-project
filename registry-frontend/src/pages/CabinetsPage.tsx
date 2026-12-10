import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FaPlus,
  FaTrash,
  FaChevronDown,
  FaFolderOpen,
  FaLayerGroup,
  FaBuilding,
  FaTag,
  FaEllipsisH,
} from 'react-icons/fa';
import { api } from '../api/axios';
import { Modal } from '../components/Modal';
import { InputField } from '../components/InputField';
import { SelectField } from '../components/SelectField';
import { PrimaryButton, OutlineButton } from '../components/Buttons';
import { useAuth } from '../context/AuthContext';
import type { Cabinet, Category, Department } from '../types';

export default function CabinetsPage() {
  const { isSuperAdmin, hasRole } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [cabinets, setCabinets] = useState<Cabinet[]>([]);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);

  const [cabinetModalOpen, setCabinetModalOpen] = useState(false);
  const [categoryModalFor, setCategoryModalFor] = useState<Cabinet | null>(null);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);

  const canManage = (deptId: number) => isSuperAdmin || hasRole('DEPT_HEAD', deptId);

  const loadDepartments = async () => {
    const { data } = await api.get('/departments/departments/');
    const list: Department[] = data.results ?? data;
    setDepartments(list);
    if (list.length && departmentId === '') setDepartmentId(list[0].id);
  };

  const loadCabinets = async (deptId: number) => {
    setLoading(true);
    try {
      const { data } = await api.get('/departments/cabinets/', { params: { department: deptId } });
      setCabinets(data.results ?? data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDepartments(); }, []);
  useEffect(() => { if (departmentId !== '') loadCabinets(departmentId as number); }, [departmentId]);

  const toggle = (id: number) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const createCabinet = async () => {
    if (!newName.trim() || departmentId === '') return;
    setSaving(true);
    try {
      await api.post('/departments/cabinets/', {
        department: departmentId,
        name: newName,
        code: newCode || newName.toLowerCase().replace(/\s+/g, '-').slice(0, 30),
      });
      toast.success('Cabinet created.');
      setCabinetModalOpen(false);
      setNewName(''); setNewCode('');
      loadCabinets(departmentId as number);
    } catch {
      toast.error('Could not create cabinet.');
    } finally {
      setSaving(false);
    }
  };

  const createCategory = async () => {
    if (!newName.trim() || !categoryModalFor) return;
    setSaving(true);
    try {
      await api.post('/departments/categories/', {
        cabinet: categoryModalFor.id,
        name: newName,
        code: newCode || newName.toLowerCase().replace(/\s+/g, '-').slice(0, 30),
      });
      toast.success('Category created.');
      setCategoryModalFor(null);
      setNewName(''); setNewCode('');
      loadCabinets(departmentId as number);
    } catch {
      toast.error('Could not create category.');
    } finally {
      setSaving(false);
    }
  };

  const deleteCabinet = async (cabinet: Cabinet) => {
    if (!confirm(`Delete cabinet "${cabinet.name}"? This can't be undone from the UI.`)) return;
    try {
      await api.delete(`/departments/cabinets/${cabinet.id}/`);
      toast.success('Cabinet deleted.');
      loadCabinets(departmentId as number);
    } catch {
      toast.error('Could not delete cabinet.');
    }
  };

  const manage = departmentId !== '' && canManage(departmentId as number);

  return (
    <div className="space-y-6">
      {/* Header — responsive stack on mobile */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Cabinets &amp; Categories
          </h1>
          <p className="text-gray-500 text-sm mt-1.5">
            Organize how records are classified across each department.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-full sm:w-64">
            <SelectField
              label=""
              value={departmentId}
              onChange={(v) => setDepartmentId(v as number)}
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
            />
          </div>
          {manage && (
            <PrimaryButton
              icon={FaPlus}
              onClick={() => setCabinetModalOpen(true)}
              className="whitespace-nowrap"
            >
              <span className="hidden sm:inline">New Cabinet</span>
              <span className="sm:hidden">New</span>
            </PrimaryButton>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-52 rounded-2xl bg-gray-100/80 animate-pulse"
            />
          ))}
        </div>
      ) : cabinets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border border-dashed border-gray-300 bg-gray-50/50">
          <div className="w-14 h-14 rounded-2xl bg-white border border-gray-200 flex items-center justify-center mb-4 shadow-sm">
            <FaFolderOpen className="text-xl text-gray-400" />
          </div>
          <p className="text-gray-800 font-semibold">No cabinets yet</p>
          <p className="text-gray-500 text-sm mt-1 text-center max-w-xs">
            Create a cabinet to start grouping your records by category.
          </p>
          {manage && (
            <PrimaryButton
              icon={FaPlus}
              onClick={() => setCabinetModalOpen(true)}
              className="mt-5"
            >
              New Cabinet
            </PrimaryButton>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {cabinets.map((cabinet) => {
            const isOpen = !!expanded[cabinet.id];
            const location = [cabinet.room_location, cabinet.shelf_location].filter(Boolean).join(' · ');
            const categoryCount = cabinet.categories.length;

            return (
              <div
                key={cabinet.id}
                className={[
                  'group relative rounded-2xl bg-white border border-gray-200',
                  'transition-all duration-200 overflow-hidden',
                  'hover:border-gray-300 hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.12)]',
                  isOpen ? 'shadow-[0_8px_24px_-12px_rgba(0,0,0,0.12)] border-gray-300' : '',
                ].join(' ')}
              >
                {/* Top accent bar — brand identity strip */}
                <div className="h-1 bg-gradient-to-r from-[#2B2B8F] via-[#2B2B8F]/70 to-[#2B2B8F]/20" />

                {/* Card header */}
                <button
                  onClick={() => toggle(cabinet.id)}
                  className="w-full text-left px-5 pt-5 pb-4"
                >
                  <div className="flex items-start gap-4">
                    {/* Icon */}
                    <div className="shrink-0 w-11 h-11 rounded-xl bg-[#2B2B8F]/8 border border-[#2B2B8F]/15 flex items-center justify-center">
                      <FaLayerGroup className="text-[#2B2B8F] text-base" />
                    </div>

                    {/* Name + location */}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900 text-base leading-snug truncate">
                        {cabinet.name}
                      </h3>
                      {location ? (
                        <p className="text-xs text-gray-500 mt-1 truncate">
                          {location}
                        </p>
                      ) : (
                        <p className="text-xs text-gray-400 mt-1">No location set</p>
                      )}
                    </div>

                    {/* Chevron */}
                    <div className="shrink-0 mt-1">
                      <FaChevronDown
                        className={[
                          'text-gray-400 text-xs transition-transform duration-300',
                          isOpen ? 'rotate-180' : '',
                        ].join(' ')}
                      />
                    </div>
                  </div>
                </button>

                {/* Meta + actions strip */}
                <div className="px-5 pb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {/* Category count chip */}
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 text-gray-700 text-xs font-medium px-2.5 py-1">
                      <FaTag className="text-[9px] text-gray-500" />
                      {categoryCount} {categoryCount === 1 ? 'category' : 'categories'}
                    </span>
                  </div>

                  {manage && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setCategoryModalFor(cabinet)}
                        className="inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-[#2B2B8F] hover:bg-[#2B2B8F]/8 px-2.5 py-1.5 transition-colors"
                      >
                        <FaPlus className="text-[10px]" />
                        Add
                      </button>
                      <button
                        onClick={() => deleteCabinet(cabinet)}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        aria-label="Delete cabinet"
                      >
                        <FaTrash className="text-xs" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Categories drawer — expands */}
                <div
                  className={[
                    'overflow-hidden transition-[max-height,opacity] duration-300 ease-out',
                    isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0',
                  ].join(' ')}
                >
                  <div className="border-t border-gray-100 bg-gray-50/60 px-5 py-4">
                    {categoryCount === 0 ? (
                      <div className="flex items-center gap-3 py-2">
                        <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0">
                          <FaTag className="text-gray-300 text-xs" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-gray-500">No categories yet</p>
                          {manage && (
                            <button
                              onClick={() => setCategoryModalFor(cabinet)}
                              className="text-xs font-medium text-[#2B2B8F] hover:underline mt-0.5"
                            >
                              Add your first category
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <ul className="space-y-1.5">
                        {cabinet.categories.map((cat: Category) => (
                          <li
                            key={cat.id}
                            className="group/cat flex items-center gap-3 rounded-lg bg-white border border-gray-200/80 px-3 py-2.5 hover:border-gray-300 transition-colors"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2B2B8F]/60 shrink-0" />
                            <span className="text-sm font-medium text-gray-700 truncate flex-1">
                              {cat.name}
                            </span>
                            {cat.code && (
                              <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-gray-400 shrink-0">
                                {cat.code}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <Modal
        isOpen={cabinetModalOpen}
        onClose={() => setCabinetModalOpen(false)}
        title="New Cabinet"
        size="sm"
        position="right"
      >
        <InputField label="Cabinet Name" value={newName} onChange={setNewName} required />
        <InputField
          label="Short Code (optional)"
          value={newCode}
          onChange={setNewCode}
          placeholder="Auto-generated if left blank"
        />
        <PrimaryButton onClick={createCabinet} loading={saving} className="w-full">
          Create Cabinet
        </PrimaryButton>
      </Modal>

      <Modal
        isOpen={!!categoryModalFor}
        onClose={() => setCategoryModalFor(null)}
        position="right"
        title={`New Category in "${categoryModalFor?.name}"`}
        size="sm"
      >
        <InputField label="Category Name" value={newName} onChange={setNewName} required />
        <InputField
          label="Short Code (optional)"
          value={newCode}
          onChange={setNewCode}
          placeholder="Auto-generated if left blank"
        />
        <PrimaryButton onClick={createCategory} loading={saving} className="w-full">
          Create Category
        </PrimaryButton>
      </Modal>
    </div>
  );
}