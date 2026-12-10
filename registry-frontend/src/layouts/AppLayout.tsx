import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  FaTachometerAlt, FaFolderOpen, FaInbox, FaPaperPlane, FaSearch,
  FaFileAlt, FaUsersCog, FaHistory, FaSignOutAlt, FaArchive, FaBuilding,
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/NotificationBell';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
}

const AppLayout: React.FC = () => {
  const { user, logout, isSuperAdmin, hasRole } = useAuth();

  const canManage = isSuperAdmin || hasRole('DEPT_HEAD') || hasRole('SECRETARY');
  const canAdminister = isSuperAdmin || hasRole('DEPT_HEAD');

  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Dashboard', icon: FaTachometerAlt, show: true },
    { to: '/departments', label: 'Departments & Units', icon: FaBuilding, show: canAdminister },
    { to: '/cabinets', label: 'Cabinets & Categories', icon: FaArchive, show: true },
    { to: '/files', label: 'File Records', icon: FaFolderOpen, show: true },
    { to: '/incoming/new', label: 'Log Incoming Letter', icon: FaInbox, show: canManage },
    { to: '/outgoing/new', label: 'Compose Outgoing Letter', icon: FaPaperPlane, show: canManage },
    { to: '/search', label: 'Search', icon: FaSearch, show: true },
    { to: '/templates', label: 'Letter Templates', icon: FaFileAlt, show: true },
    { to: '/users', label: 'Users & Roles', icon: FaUsersCog, show: canAdminister },
    { to: '/audit-log', label: 'Audit Log', icon: FaHistory, show: canAdminister },
  ];

  return (
    <div className="h-screen overflow-hidden flex bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 w-64 bg-[#2B2B8F] text-white flex flex-col shadow-xl shadow-[#171750]/20">
        <div className="px-6 py-5 border-b border-white/10 shrink-0">
          <h1 className="text-lg font-bold tracking-wide">Registry</h1>
          <p className="text-xs text-white/60 mt-0.5">Office File & Letter System</p>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.filter((item) => item.show).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive ? 'bg-white/15 font-medium' : 'text-white/80 hover:bg-white/10'
                }`
              }
            >
              <item.icon className="text-base shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-white/10">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/80 hover:bg-white/10 transition-colors"
          >
            <FaSignOutAlt />
            Log out
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="ml-64 flex-1 flex flex-col min-w-0">
        <header className="fixed top-0 right-0 left-64 z-30 h-16 bg-white/95 backdrop-blur border-b border-gray-200 flex items-center justify-between px-6 shadow-sm shadow-gray-200/40">
          <div />
          <div className="flex items-center gap-4">
            <NotificationBell />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#2B2B8F]/10 text-[#2B2B8F] flex items-center justify-center text-sm font-semibold">
                {user?.full_name?.charAt(0) ?? '?'}
              </div>
              <div className="text-sm leading-tight">
                <p className="font-medium text-gray-800">{user?.full_name}</p>
                <p className="text-xs text-gray-400">
                  {isSuperAdmin ? 'Super Admin' : user?.department_roles.find((r) => r.is_primary)?.role_name ?? 'Staff'}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="mt-16 h-[calc(100vh-4rem)] overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
