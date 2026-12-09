import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest, getStoredToken, setStoredToken } from "../api/client";
import { AuthUser } from "../types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  unreadNotifications: number;
  refreshUser: () => Promise<void>;
  loginWithToken: (token: string, userData?: AuthUser) => Promise<void>;
  logout: () => void;
  quickDemoLogin: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<{ user: AuthUser }>("/auth/me");
      setUser(me.user);
      try {
        const notif = await apiRequest<{ unread_count: number }>("/wallet/notifications");
        setUnreadNotifications(notif.unread_count || 0);
      } catch {
        setUnreadNotifications(0);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithToken = async (token: string, userData?: AuthUser) => {
    setStoredToken(token);
    if (userData) setUser(userData);
    await refreshUser();
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
  };

  const quickDemoLogin = async (email: string) => {
    const resp = await apiRequest<{ token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: email, password: "DemoUser@123" }),
    });
    await loginWithToken(resp.token, resp.user);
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
        quickDemoLogin,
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
