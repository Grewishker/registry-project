import { useEffect, useState } from 'react';
import { FaFolderOpen, FaInbox, FaExclamationTriangle, FaClock } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { api } from '../api/axios';
import StatCard from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import type { DashboardSummary } from '../types';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<DashboardSummary>('/correspondence/dashboard/summary/')
      .then((res) => setSummary(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.full_name?.split(' ')[0]}</h1>
        <p className="text-gray-500 text-sm mt-1">Here's what needs your attention today.</p>
      </div>

      {loading || !summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-white border border-gray-100 rounded-md animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard title="Total Files" value={summary.total_files} icon={FaFolderOpen} color="uewPrimary" />
            <StatCard title="Pending Letters" value={summary.pending_count} icon={FaInbox} color="amber" />
            <StatCard title="Overdue" value={summary.overdue_count} icon={FaExclamationTriangle} color="uewAccent" />
            <StatCard title="Due Today" value={summary.due_today_count} icon={FaClock} color="orange" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-800 mb-4">Correspondence by Status</h2>
              <div className="space-y-2">
                {Object.entries(summary.correspondence_by_status).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="font-semibold text-gray-700">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-800 mb-4">Assigned to Me</h2>
              {summary.recently_assigned_to_me.length === 0 ? (
                <p className="text-sm text-gray-400">Nothing assigned to you right now.</p>
              ) : (
                <div className="space-y-3">
                  {summary.recently_assigned_to_me.map((c) => (
                    <Link
                      key={c.id}
                      to={`/correspondence/${c.id}`}
                      className="flex items-center justify-between text-sm py-2 border-b border-gray-50 last:border-0 hover:text-[#2B2B8F]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-gray-800 truncate">{c.subject}</p>
                        <p className="text-xs text-gray-400">{c.reference_number}</p>
                      </div>
                      <StatusBadge status={c.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
