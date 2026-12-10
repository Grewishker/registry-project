import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  /** Restrict to Super Admin only. */
  requireSuperAdmin?: boolean;
  /** Allow if the user holds ANY of these role codes in ANY department
   *  (Super Admin always passes regardless). Leave undefined to just
   *  require being logged in. */
  allowedRoles?: Array<'DEPT_HEAD' | 'SECRETARY' | 'STAFF'>;
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  requireSuperAdmin = false,
  allowedRoles,
  children,
}) => {
  const { user, isLoading, isSuperAdmin } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#2B2B8F] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Verifying authentication...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (allowedRoles && !isSuperAdmin) {
    const userRoleCodes = user.department_roles.map((dr) => dr.role_code);
    const permitted = allowedRoles.some((role) => userRoleCodes.includes(role));
    if (!permitted) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
