// src/components/Table.tsx
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaSearch, FaTimes, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { OutlineButton } from './Buttons';
import type { PaginationMeta } from '../hooks/usePaginatedFetch';
import notfound from '../assets/notfound.svg';

export interface Column<T> {
  key:       keyof T | string;
  label:     string;
  sortable?: boolean;
  render?:   (value: unknown, row: T) => React.ReactNode;
}

export interface ServerPaginationProps {
  meta:         PaginationMeta;
  onPageChange: (page: number) => void;
}

interface TableProps<T> {
  columns:            Column<T>[];
  data:               T[];
  emptyMessage?:      string;
  searchable?:        boolean;
  searchPlaceholder?: string;
  searchKeys?:        (keyof T)[];
  pagination?:        boolean;
  itemsPerPage?:      number;
  onRowClick?:        (row: T) => void;
  className?:         string;
  loading?:           boolean;
  serverPagination?:  ServerPaginationProps;
}

function getNestedValue(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  return path.split('.').reduce((acc: unknown, part) => {
    if (acc && typeof acc === 'object' && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

function buildPageList(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  if (current > 3) pages.push('…');
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) {
    pages.push(p);
  }
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

function SkeletonRows({ cols, rows = 5 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, ri) => (
        <tr key={ri} className="border-b border-gray-100">
          {Array.from({ length: cols }).map((_, ci) => (
            <td key={ci} className="px-6 py-4">
              <div
                className="h-4 rounded bg-gray-200 animate-pulse"
                style={{ width: `${55 + ((ri * 3 + ci * 7) % 35)}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function Table<T extends { id: string | number }>({
  columns,
  data,
  emptyMessage        = 'No data found',
  searchable          = true,
  searchPlaceholder   = 'Search…',
  searchKeys,
  pagination          = true,
  itemsPerPage        = 20,
  onRowClick,
  className           = '',
  loading             = false,
  serverPagination,
}: TableProps<T>) {
  const safeData = data ?? [];

  const [inputValue,  setInputValue]  = useState('');
  const [searchTerm,  setSearchTerm]  = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const isServerMode = !!serverPagination;
  const resolvedSearchKeys = searchKeys || columns.map(c => c.key as keyof T);

  const filteredData = useMemo(() => {
    if (isServerMode || !searchTerm) return safeData;
    const term = searchTerm.toLowerCase();
    return safeData.filter(item =>
      resolvedSearchKeys.some(key => {
        const value = getNestedValue(item, key as string);
        return value?.toString().toLowerCase().includes(term);
      }),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isServerMode, searchTerm, safeData, JSON.stringify(resolvedSearchKeys)]);

  const clientTotalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));
  const paginatedData = isServerMode
    ? safeData
    : pagination
      ? filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
      : filteredData;

  const triggerSearch = () => { setSearchTerm(inputValue.trim()); setCurrentPage(1); };
  const clearSearch   = () => { setInputValue(''); setSearchTerm(''); setCurrentPage(1); };
  const handleKey     = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') triggerSearch();
    if (e.key === 'Escape') clearSearch();
  };

  const activePage = isServerMode ? serverPagination!.meta.currentPage : currentPage;
  const totalPages = isServerMode ? serverPagination!.meta.totalPages  : clientTotalPages;
  const totalCount = isServerMode ? serverPagination!.meta.totalCount  : filteredData.length;
  const activeSize = isServerMode ? serverPagination!.meta.pageSize    : itemsPerPage;
  const showPagination = totalPages > 1;

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    if (isServerMode) {
      serverPagination!.onPageChange(page);
    } else {
      setCurrentPage(page);
    }
  };

  const pageList = buildPageList(activePage, totalPages);

  return (
    <div className={`bg-white rounded-sm shadow-sm border border-gray-200 overflow-hidden ${className}`}>
      {searchable && !isServerMode && (
        <div className="p-5 border-b border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={handleKey}
                className="w-full pl-9 pr-9 py-2 text-sm border border-gray-300 rounded-lg
                           focus:outline-none focus:ring-2 focus:ring-[#2B2B8F]/30 focus:border-[#2B2B8F]
                           transition-all"
              />
              {inputValue && (
                <button onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <FaTimes className="text-xs" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <OutlineButton onClick={triggerSearch} icon={FaSearch} className="text-sm">Search</OutlineButton>
              {searchTerm && <OutlineButton onClick={clearSearch} icon={FaTimes} className="text-sm">Clear</OutlineButton>}
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#2B2B8F] border-b border-bg-[#2B2B8F]/50">
              {columns.map(col => (
                <th key={col.key as string} className="px-6 py-3.5 text-left text-xs font-semibold text-slate-50 uppercase tracking-wider whitespace-nowrap">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <SkeletonRows cols={columns.length} />
            ) : (
              <AnimatePresence mode="wait">
                {paginatedData.map((row, idx) => (
                  <motion.tr
                    key={row.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: idx * 0.03, duration: 0.18 }}
                    onClick={() => onRowClick?.(row)}
                    className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-gray-50' : 'hover:bg-gray-50/60'}`}
                  >
                    {columns.map(col => {
                      const value = getNestedValue(row, col.key as string);
                      return (
                        <td key={col.key as string} className="px-6 py-3.5 text-gray-700">
                          {col.render ? col.render(value, row) : (value as React.ReactNode) ?? '—'}
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>

      {!loading && paginatedData.length === 0 && (
        <div className="text-center py-14">
          <img src={notfound} alt="No data" className="mx-auto w-24 mb-4 opacity-70" />
          <p className="text-gray-500 font-medium">{emptyMessage}</p>
          {!isServerMode && searchTerm && (
            <p className="text-gray-400 text-sm mt-1">
              No results for <span className="italic">"{searchTerm}"</span> — try a different term.
            </p>
          )}
        </div>
      )}

      {!loading && showPagination && (
        <div className="px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-gray-500 select-none">
            Showing{' '}
            <span className="font-semibold text-gray-700">{Math.min((activePage - 1) * activeSize + 1, totalCount)}</span>
            {' '}–{' '}
            <span className="font-semibold text-gray-700">{Math.min(activePage * activeSize, totalCount)}</span>
            {' '}of{' '}
            <span className="font-semibold text-gray-700">{totalCount}</span>
          </p>

          <div className="flex items-center gap-1">
            <button
              onClick={() => handlePageChange(activePage - 1)}
              disabled={activePage === 1}
              aria-label="Previous page"
              className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FaChevronLeft className="text-xs" />
            </button>

            {pageList.map((p, i) =>
              p === '…' ? (
                <span key={`ellipsis-${i}`} className="px-1.5 text-gray-400 select-none text-sm">…</span>
              ) : (
                <button
                  key={p}
                  onClick={() => handlePageChange(p)}
                  className={`min-w-[2rem] h-8 rounded-lg text-sm font-medium transition-colors ${
                    activePage === p ? 'bg-[#2B2B8F] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100 border border-transparent'
                  }`}
                >
                  {p}
                </button>
              ),
            )}

            <button
              onClick={() => handlePageChange(activePage + 1)}
              disabled={activePage === totalPages}
              aria-label="Next page"
              className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FaChevronRight className="text-xs" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
