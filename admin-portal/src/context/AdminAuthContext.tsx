import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  adminRequest,
  getAdminToken,
  getStoredAdminUser,
  setAdminToken,
  setStoredAdminUser,
} from "../api/client";

export interface AdminUser {
  id: number;
  username?: string;
  full_name: string;
  email: string;
  role: string;
}

interface AdminAuthContextValue {
  admin: AdminUser | null;
  loading: boolean;
  refreshAdmin: () => Promise<void>;
  loginAdmin: (token: string, user: AdminUser) => Promise<void>;
  logoutAdmin: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(() =>
    getAdminToken() ? getStoredAdminUser<AdminUser>() : null
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(getAdminToken() && !getStoredAdminUser<AdminUser>())
  );

  const refreshAdmin = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setAdmin(null);
      setStoredAdminUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await adminRequest<{ user: AdminUser }>("/auth/me");
      if (res.user?.role !== "admin") {
        setAdminToken(null);
        setAdmin(null);
      } else {
        setAdmin(res.user);
        setStoredAdminUser(res.user);
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        setAdminToken(null);
        setAdmin(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const loginAdmin = async (token: string, user: AdminUser) => {
    setAdminToken(token);
    setAdmin(user);
    setStoredAdminUser(user);
    await refreshAdmin();
  };

  const logoutAdmin = () => {
    setAdminToken(null);
    setAdmin(null);
  };

  return (
    <AdminAuthContext.Provider
      value={{ admin, loading, refreshAdmin, loginAdmin, logoutAdmin }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
