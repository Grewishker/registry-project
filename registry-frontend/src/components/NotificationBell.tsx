import { useEffect, useRef, useState } from 'react';
import { FaBell } from 'react-icons/fa';
import { api } from '../api/axios';
import type { Notification } from '../types';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const loadUnread = async () => {
    try {
      const { data } = await api.get('/notifications/notifications/unread_count/');
      setUnread(data.unread_count);
    } catch {
      /* silent — notification bell is a nice-to-have, never block the UI */
    }
  };

  const loadList = async () => {
    try {
      const { data } = await api.get('/notifications/notifications/');
      setItems(data.results ?? data);
    } catch {
      /* noop */
    }
  };

  useEffect(() => {
    loadUnread();
    const interval = setInterval(loadUnread, 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const toggle = () => {
    setOpen((o) => !o);
    if (!open) loadList();
  };

  const markAllRead = async () => {
    await api.post('/notifications/notifications/mark_all_read/');
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-500" aria-label="Notifications">
        <FaBell />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-[#CC0000] text-white text-[10px] leading-none rounded-full w-4 h-4 flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-40 max-h-96 overflow-y-auto">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-700">Notifications</span>
            <button onClick={markAllRead} className="text-xs text-[#2B2B8F] hover:underline">Mark all read</button>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-gray-400 px-4 py-6 text-center">Nothing here yet.</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className={`px-4 py-3 border-b border-gray-50 text-sm ${n.is_read ? 'bg-white' : 'bg-[#2B2B8F]/5'}`}>
                <p className="font-medium text-gray-800">{n.title}</p>
                {n.message && <p className="text-gray-500 text-xs mt-0.5">{n.message}</p>}
                <p className="text-gray-400 text-[11px] mt-1">{new Date(n.created_at).toLocaleString()}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
