import React from 'react';
import type { IconType } from 'react-icons';
import { OutlineButton } from './Buttons';

export interface FilterOption {
  value: string;
  label: string;
  icon?: IconType;
  count?: number;
}

interface TableFiltersProps {
  filters: FilterOption[];
  activeFilter: string;
  onFilterChange: (filterValue: string) => void;
  className?: string;
  type?: 'buttons' | 'dropdown';
  placeholder?: string;
}

export const TableFilters: React.FC<TableFiltersProps> = ({
  filters,
  activeFilter,
  onFilterChange,
  className = '',
  type = 'buttons',
  placeholder = 'Filter by…',
}) => {
  if (type === 'dropdown') {
    return (
      <div className={`flex flex-col md:flex-row md:items-center gap-4 ${className}`}>
        <div className="relative">
          <select
            value={activeFilter}
            onChange={(e) => onFilterChange(e.target.value)}
            className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm
                       focus:outline-none focus:ring-2 focus:ring-[#2B2B8F]/30 focus:border-[#2B2B8F]
                       transition-colors cursor-pointer"
          >
            <option value="">{placeholder}</option>
            {filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}{f.count !== undefined ? ` (${f.count})` : ''}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-400">
            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {filters.map((filter) => {
        const Icon = filter.icon;
        const isActive = activeFilter === filter.value;
        return (
          <OutlineButton
            key={filter.value}
            onClick={() => onFilterChange(filter.value)}
            icon={Icon}
            className={`
              text-sm transition-all duration-150
              ${isActive
                ? 'bg-[#2B2B8F]/10 border-[#2B2B8F] text-[#2B2B8F] shadow-sm font-medium'
                : 'hover:bg-gray-50 text-gray-600'
              }
            `}
          >
            {filter.label}
            {filter.count !== undefined && (
              <span className={`ml-1.5 px-1.5 py-0.5 text-xs rounded-full leading-none ${isActive ? 'bg-[#2B2B8F] text-white' : 'bg-gray-100 text-gray-500'}`}>
                {filter.count}
              </span>
            )}
          </OutlineButton>
        );
      })}
    </div>
  );
};
