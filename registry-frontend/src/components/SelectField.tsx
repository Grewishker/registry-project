import { useState, useMemo, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';

interface SelectOption<T> {
  value: T;
  label: string;
}

interface SelectFieldProps<T> {
  label: ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  disabled?: boolean;
  className?: string;
  required?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  pageSize?: number;
}

export function SelectField<T extends string | number>({
  label,
  value,
  onChange,
  options,
  disabled = false,
  className = '',
  required = false,
  searchable = false,
  searchPlaceholder = 'Type to search...',
  pageSize = 20,
}: SelectFieldProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
        setCurrentPage(1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen, searchable]);

  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options;
    const term = searchTerm.toLowerCase();
    return options.filter((opt) => opt.label.toLowerCase().includes(term));
  }, [options, searchTerm]);

  const totalPages = Math.ceil(filteredOptions.length / pageSize);
  const paginatedOptions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOptions.slice(start, start + pageSize);
  }, [filteredOptions, currentPage, pageSize]);

  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [searchTerm, currentPage]);

  const selectedOption = options.find((opt) => opt.value === value);

  const convertValue = (val: string): T => {
    if (typeof value === 'number') {
      return Number(val) as T;
    }
    return val as T;
  };

  if (!searchable && options.length <= pageSize) {
    const hasMatch = options.some((opt) => String(opt.value) === String(value));
    return (
      <div className={className}>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {label}
          {required && <span className="text-[#CC0000] ml-1">*</span>}
        </label>
        <select
          value={String(value)}
          onChange={(e) => onChange(convertValue(e.target.value))}
          disabled={disabled}
          required={required}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2B2B8F]/40 focus:border-[#2B2B8F] disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          {/* Without this, a browser <select> whose value matches no
              option silently displays the FIRST real option instead of
              a blank state — the user never touches it, onChange never
              fires, and the field's actual state stays empty even
              though it visually looks selected. This placeholder makes
              "nothing chosen yet" an explicit, real, selected option. */}
          {!hasMatch && (
            <option value="" disabled hidden>
              Select...
            </option>
          )}
          {options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label}
        {required && <span className="text-[#CC0000] ml-1">*</span>}
      </label>

      {required && (
        <select
          value={String(value)}
          onChange={() => {}}
          required={required}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        >
          <option value="">Select...</option>
          {options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className="w-full px-4 py-3 border border-gray-300 rounded-lg text-left flex items-center justify-between focus:ring-2 focus:ring-[#2B2B8F]/40 focus:border-[#2B2B8F] disabled:bg-gray-100 disabled:cursor-not-allowed bg-white"
      >
        <span className={`truncate ${selectedOption ? 'text-gray-900' : 'text-gray-400'}`}>
          {selectedOption ? selectedOption.label : 'Select...'}
        </span>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform flex-shrink-0 ml-2 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-80 flex flex-col"
             style={{ minWidth: '100%' }}>
          {searchable && (
            <div className="p-2 border-b border-gray-200">
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-[#2B2B8F]/40 focus:border-[#2B2B8F]"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}

          <div className="overflow-y-auto flex-1">
            {paginatedOptions.length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-500 text-center">
                No options found
              </div>
            ) : (
              paginatedOptions.map((option) => (
                <button
                  key={String(option.value)}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                    setSearchTerm('');
                    setCurrentPage(1);
                  }}
                  className={`w-full text-left px-4 py-2.5 text-sm hover:bg-[#2B2B8F]/5 transition-colors ${
                    option.value === value
                      ? 'bg-[#2B2B8F]/10 text-[#2B2B8F] font-medium'
                      : 'text-gray-700'
                  }`}
                >
                  {option.label}
                </button>
              ))
            )}
          </div>

          {totalPages > 1 && (
            <div className="border-t border-gray-200 px-3 py-2 flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2 py-1 text-gray-600 hover:text-gray-900 disabled:text-gray-300 disabled:cursor-not-allowed"
              >
                ← Prev
              </button>
              <span className="text-gray-500">
                {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2 py-1 text-gray-600 hover:text-gray-900 disabled:text-gray-300 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}