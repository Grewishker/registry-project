import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api/axios';
import { useAuthenticatedImage } from '../hooks/useAuthenticatedImage';
import { Modal } from './Modal';
import { PrimaryButton } from './Buttons';
import type { Letterhead } from '../types';

interface ManageLetterheadModalProps {
  isOpen: boolean;
  onClose: () => void;
  departmentId: string;
  current: Letterhead | null;
  onSaved: (letterhead: Letterhead) => void;
}

export default function ManageLetterheadModal({ isOpen, onClose, departmentId, current, onSaved }: ManageLetterheadModalProps) {
  const [headerFile, setHeaderFile] = useState<File | null>(null);
  const [footerFile, setFooterFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const headerImage = useAuthenticatedImage(current?.header_image);
  const footerImage = useAuthenticatedImage(current?.footer_image);

  const handleSave = async () => {
    if (!headerFile && !footerFile) {
      toast.error('Choose at least one image to upload.');
      return;
    }
    setSaving(true);
    try {
      const form = new FormData();
      if (departmentId) form.append('department', departmentId);
      if (headerFile) form.append('header_image', headerFile);
      if (footerFile) form.append('footer_image', footerFile);
      const { data } = await api.post('/templates/letterheads/upload/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Letterhead saved.');
      onSaved(data);
      setHeaderFile(null);
      setFooterFile(null);
      onClose();
    } catch {
      toast.error('Could not save the letterhead images.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Manage Letterhead" size="sm" position="right">
      <p className="text-sm text-gray-500 mb-4">
        {departmentId
          ? 'Applies to this department only, overriding the shared default.'
          : "Applies to every department that hasn't uploaded its own."}
      </p>

      <div className="mb-5">
        <label className="block text-sm font-medium text-gray-700 mb-2">Header Banner</label>
        {current?.header_image && !headerFile && (
          headerImage && <img src={headerImage} alt="Current header" className="w-full border border-gray-200 rounded mb-2" />
        )}
        <input
          type="file"
          accept=".png,.jpg,.jpeg"
          onChange={(e) => setHeaderFile(e.target.files?.[0] || null)}
          className="text-sm"
        />
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">Footer Banner</label>
        {current?.footer_image && !footerFile && (
          footerImage && <img src={footerImage} alt="Current footer" className="w-full border border-gray-200 rounded mb-2" />
        )}
        <input
          type="file"
          accept=".png,.jpg,.jpeg"
          onChange={(e) => setFooterFile(e.target.files?.[0] || null)}
          className="text-sm"
        />
      </div>

      <PrimaryButton onClick={handleSave} loading={saving} className="w-full">Save Letterhead</PrimaryButton>
    </Modal>
  );
}
