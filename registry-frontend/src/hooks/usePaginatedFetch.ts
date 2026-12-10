import { useCallback, useEffect, useState } from "react";
import { api } from "../api/axios";

export interface PaginationMeta {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}

interface UsePaginatedFetchOptions {
  params?: Record<string, string | number | boolean | undefined>;
  pageSize?: number;
  enabled?: boolean;
}

/**
 * Wraps DRF's PageNumberPagination shape ({count, next, previous, results})
 * into the {data, meta, goToPage} contract Table.tsx expects for
 * server-driven pagination. Re-fetches whenever `params` changes (and
 * resets to page 1 when it does — e.g. a new search term or filter).
 */
export function usePaginatedFetch<T>(url: string, options: UsePaginatedFetchOptions = {}) {
  const { params = {}, pageSize = 20, enabled = true } = options;
  const [data, setData] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta>({ currentPage: 1, totalPages: 1, totalCount: 0, pageSize });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paramsKey = JSON.stringify(params);

  const fetchData = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(url, { params: { ...params, page, page_size: pageSize } });
      const results: T[] = res.data.results ?? res.data;
      const count: number = res.data.count ?? results.length;
      setData(results);
      setMeta({
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(count / pageSize)),
        totalCount: count,
        pageSize,
      });
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to load data.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, page, paramsKey, enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey]);

  return { data, meta, loading, error, goToPage: setPage, refetch: fetchData };
}
