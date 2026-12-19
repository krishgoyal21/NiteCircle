import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  getStoredUser,
  setStoredUser,
} from "../api/client";
import { AuthUser } from "../types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  unreadNotifications: number;
  refreshUser: () => Promise<void>;
  loginWithToken: (token: string, userData?: AuthUser) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    return getStoredToken() ? getStoredUser<AuthUser>() : null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return Boolean(getStoredToken() && !getStoredUser<AuthUser>());
  });
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setStoredUser(null);
      setUser(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<{ user: AuthUser }>("/auth/me");
      setUser(me.user);
      setStoredUser(me.user);
      try {
        const notif = await apiRequest<{ unread_count: number }>("/wallet/notifications");
        setUnreadNotifications(notif.unread_count || 0);
      } catch {
        setUnreadNotifications(0);
      }
    } catch (err: any) {
      // Only clear saved session when backend explicitly rejects token (401/403).
      // Keep cached session on transient network/cold-start errors when reopening site.
      if (err?.status === 401 || err?.status === 403) {
        setStoredToken(null);
        setStoredUser(null);
        setUser(null);
        setUnreadNotifications(0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithToken = async (token: string, userData?: AuthUser) => {
    setStoredToken(token);
    if (userData) {
      setUser(userData);
      setStoredUser(userData);
    }
    await refreshUser();
  };

  const logout = () => {
    setStoredToken(null);
    setStoredUser(null);
    setUser(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
        refreshUser,
        loginWithToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
