import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { OtpVerifyPage, VerificationStatusPage, PaymentPage } from "./pages/OnboardingPages";
import { OnboardingWizardPage } from "./pages/OnboardingWizardPage";
import { HomeDashboardPage } from "./pages/HomeDashboardPage";
import { FindPeoplePage } from "./pages/FindPeoplePage";
import { CreatePlanPage } from "./pages/CreatePlanPage";
import { PlanDetailPage } from "./pages/PlanDetailPage";
import { HostDashboardPage } from "./pages/HostDashboardPage";
import { MyGroupsPage } from "./pages/MyGroupsPage";
import { MemberProfilePage } from "./pages/MemberProfilePage";
import { MessagesPage, GroupChatPage } from "./pages/GroupChatPage";
import { ExplorePlacesPage } from "./pages/ExplorePlacesPage";
import { VenueDetailPage } from "./pages/VenueDetailPage";
import { OffersPage } from "./pages/OffersPage";
import { WalletPage } from "./pages/WalletPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SafetyHelpPage } from "./pages/SafetyHelpPage";
import { PartnerDashboardPage } from "./pages/PartnerDashboardPage";
import { BecomePartnerPage } from "./pages/BecomePartnerPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminAnalyticsPage } from "./pages/AdminAnalyticsPage";
import {
  AboutPage,
  HowItWorksPage,
  ContactPage,
  TermsPage,
  PrivacyPage,
} from "./pages/PublicInfoPages";
import { LaunchSplash, RouteTransitionLayer } from "./components/MotionPrimitives";

const ProtectedRoute: React.FC<{ children: React.ReactNode; allowUnapproved?: boolean }> = ({
  children,
  allowUnapproved = false,
}) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] text-sm text-[#A6A3AF]">
        Loading NIGHT GO...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowUnapproved && (user.role === "member" || user.role === "host")) {
    if (!user.otp_verified) return <Navigate to="/otp-verify" replace />;
    if (user.verification_status !== "approved") return <Navigate to="/verification-status" replace />;
  }
  return <>{children}</>;
};

const AdminProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] text-sm text-[#A6A3AF]">
        Verifying Admin Session...
      </div>
    );
  }
  if (!user || user.role !== "admin") return <Navigate to="/admin-login" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <LaunchSplash />
      <BrowserRouter>
        <RouteTransitionLayer />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin-login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Public Informational & Legal Pages */}
          <Route path="/about" element={<Layout><AboutPage /></Layout>} />
          <Route path="/how-it-works" element={<Layout><HowItWorksPage /></Layout>} />
          <Route path="/contact" element={<Layout><ContactPage /></Layout>} />
          <Route path="/terms" element={<Layout><TermsPage /></Layout>} />
          <Route path="/privacy" element={<Layout><PrivacyPage /></Layout>} />
          <Route path="/offers" element={<Layout><OffersPage /></Layout>} />
          <Route path="/become-partner" element={<Layout><BecomePartnerPage /></Layout>} />
          <Route path="/plans" element={<Layout><FindPeoplePage /></Layout>} />
          <Route path="/plans/:id" element={<Layout><PlanDetailPage /></Layout>} />
          <Route path="/venues" element={<Layout><ExplorePlacesPage /></Layout>} />
          <Route path="/venues/:id" element={<Layout><VenueDetailPage /></Layout>} />
          <Route path="/safety" element={<Layout><SafetyHelpPage /></Layout>} />

          {/* Authenticated Member & Onboarding Pages */}
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowUnapproved>
                <Layout><OnboardingWizardPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/otp-verify"
            element={
              <ProtectedRoute allowUnapproved>
                <Layout><OtpVerifyPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/verification-status"
            element={
              <ProtectedRoute allowUnapproved>
                <Layout><VerificationStatusPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment"
            element={
              <ProtectedRoute>
                <Layout><PaymentPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/home"
            element={
              <ProtectedRoute>
                <Layout><HomeDashboardPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-plan"
            element={
              <ProtectedRoute>
                <Layout><CreatePlanPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/host-dashboard"
            element={
              <ProtectedRoute>
                <Layout><HostDashboardPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/join-requests"
            element={
              <ProtectedRoute>
                <Layout><HostDashboardPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-groups"
            element={
              <ProtectedRoute>
                <Layout><MyGroupsPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/members/:id"
            element={
              <ProtectedRoute>
                <Layout><MemberProfilePage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute>
                <Layout><MessagesPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat/:chatId"
            element={
              <ProtectedRoute>
                <Layout><GroupChatPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/wallet"
            element={
              <ProtectedRoute>
                <Layout><WalletPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <Layout><NotificationsPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Layout><ProfilePage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Layout><ProfilePage /></Layout>
              </ProtectedRoute>
            }
          />

          {/* Partner & Admin Pages */}
          <Route
            path="/partner"
            element={
              <ProtectedRoute>
                <Layout><PartnerDashboardPage /></Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminProtectedRoute>
                <Layout><AdminDashboardPage /></Layout>
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <AdminProtectedRoute>
                <Layout><AdminAnalyticsPage /></Layout>
              </AdminProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
