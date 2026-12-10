import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, TOKEN_KEYS } from "../api/axios";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  hasRole: (roleCode: string, departmentId?: number) => boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await api.get<User>("/auth/me/");
      setUser(data);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEYS.access);
    if (!token) {
      setIsLoading(false);
      return;
    }
    refreshMe().finally(() => setIsLoading(false));
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const { data } = await api.post("/auth/login/", { email, password });
    localStorage.setItem(TOKEN_KEYS.access, data.access);
    localStorage.setItem(TOKEN_KEYS.refresh, data.refresh);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEYS.access);
    localStorage.removeItem(TOKEN_KEYS.refresh);
    setUser(null);
    window.location.href = "/login";
  };

  const hasRole = (roleCode: string, departmentId?: number) => {
    if (!user) return false;
    if (user.is_super_admin) return true;
    return user.department_roles.some(
      (dr) => dr.role_code === roleCode && (departmentId === undefined || dr.department_id === departmentId)
    );
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, logout, refreshMe, hasRole, isSuperAdmin: !!user?.is_super_admin }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
