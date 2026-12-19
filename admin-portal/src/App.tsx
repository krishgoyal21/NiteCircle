import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./context/AdminAuthContext";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminConsolePage } from "./pages/AdminConsolePage";

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { admin, loading } = useAdminAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] text-sm text-[#A6A3AF]">
        Loading NIGHT GO Admin Console...
      </div>
    );
  }
  if (!admin || admin.role !== "admin") {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => (
  <AdminAuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AdminLoginPage />} />
        <Route
          path="/"
          element={
            <RequireAdmin>
              <AdminConsolePage />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </AdminAuthProvider>
);

export default App;
