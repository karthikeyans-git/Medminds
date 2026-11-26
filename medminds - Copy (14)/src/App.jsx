import "./utils/mobilePolyfill";
import React, { useState, useEffect } from "react";
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate, useNavigate, useParams, useLocation } from "react-router-dom";
import { initStorage, resetStorageToDemo, apiService } from "./services/storageService";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";

// Application Pages
import { StudentFeed } from "./pages/StudentFeed";
import { CaseDetailView } from "./pages/CaseDetailView";
import { DoctorDashboard } from "./pages/DoctorDashboard";
import { AdminDashboard } from "./pages/AdminDashboard";
import { MessagingPage } from "./pages/MessagingPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { MyQuestions } from "./pages/MyQuestions";
import { ProfilePage } from "./pages/ProfilePage";

// Authentication Pages (Login-First UX)
import { MainLoginPage } from "./pages/auth/MainLoginPage";
import { RoleSelectionPage } from "./pages/auth/RoleSelectionPage";
import { StudentRegisterPage } from "./pages/auth/StudentRegisterPage";
import { DoctorRegisterPage } from "./pages/auth/DoctorRegisterPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { AdminLoginPage } from "./pages/auth/AdminLoginPage";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { StudentAskAiWidget } from "./components/StudentAskAiWidget";

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);

  useEffect(() => {
    initStorage();
    async function loadSession() {
      try {
        const user = await apiService.getMe();
        setCurrentUser(user);
        if (user) {
          const notifs = await apiService.getNotifications().catch(() => []);
          setUnreadNotifsCount(notifs.filter((n) => !n.read && !n.is_read).length);
        }
      } catch (err) {
        console.error("Session check error:", err);
      }
    }
    loadSession();
  }, []);

  const handleUserChange = (user) => {
    setCurrentUser(user);
    if (user) {
      apiService.getNotifications().then((notifs) => {
        setUnreadNotifsCount(notifs.filter((n) => !n.read && !n.is_read).length);
      }).catch(() => {});
    } else {
      setUnreadNotifsCount(0);
    }
  };

  const handleResetData = () => {
    resetStorageToDemo();
    setCurrentUser(null);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#f3f2ef] text-gray-900 flex flex-col font-sans w-full overflow-x-hidden">
      <Navbar
        currentUser={currentUser}
        activePage={location?.pathname || "/"}
        setActivePage={(path) => navigate(path)}
        unreadNotificationsCount={unreadNotifsCount}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onUserChange={handleUserChange}
      />

      <main className="flex-1">
        <Routes>
          {/* CRITICAL REQUIREMENT: Root route / MUST open Main Login Page */}
          <Route
            path="/"
            element={
              <MainLoginPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />
          <Route
            path="/auth/login"
            element={
              <MainLoginPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Registration Entry Point: Choose Student or Doctor */}
          <Route
            path="/auth/register"
            element={
              <RoleSelectionPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Student Registration Form */}
          <Route
            path="/auth/student/register"
            element={
              <StudentRegisterPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Doctor Registration Form */}
          <Route
            path="/auth/doctor/register"
            element={
              <DoctorRegisterPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Password Recovery */}
          <Route
            path="/auth/forgot-password"
            element={
              <ForgotPasswordPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Separate Admin Portal Login */}
          <Route
            path="/admin/login"
            element={
              <AdminLoginPage
                currentUser={currentUser}
                onUserChange={handleUserChange}
                onResetData={handleResetData}
              />
            }
          />

          {/* Protected Student Dashboard Routes */}
          <Route
            path="/student/feed"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="STUDENT">
                <StudentFeed
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  searchQuery={searchQuery}
                  initialFeedMode="CASES"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/posts"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="STUDENT">
                <StudentFeed
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  searchQuery={searchQuery}
                  initialFeedMode="STUDENT_POSTS"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/saved"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="STUDENT">
                <StudentFeed
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  searchQuery={searchQuery}
                  initialFeedMode="SAVED"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/case/:id"
            element={
              <ProtectedRoute currentUser={currentUser}>
                <CaseDetailWrapper
                  currentUser={currentUser}
                  onBack={() => navigate("/student/feed")}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/questions"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="STUDENT">
                <MyQuestions
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                />
              </ProtectedRoute>
            }
          />

          {/* Protected Doctor Dashboard Routes */}
          <Route
            path="/doctor/dashboard"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="DOCTOR">
                <DoctorDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="MY_CASES"
                  searchQuery={searchQuery}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/student-posts"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="DOCTOR">
                <DoctorDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="STUDENT_POSTS"
                  searchQuery={searchQuery}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/submit"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="DOCTOR">
                <DoctorDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="SUBMIT_CASE"
                  searchQuery={searchQuery}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/questions"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="DOCTOR">
                <DoctorDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="QUESTIONS"
                  searchQuery={searchQuery}
                />
              </ProtectedRoute>
            }
          />

          {/* Protected Admin Dashboard Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="ADMIN">
                <AdminDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="STATS"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/verifications"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="ADMIN">
                <AdminDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="VERIFICATIONS"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="ADMIN">
                <AdminDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="USERS"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/cases"
            element={
              <ProtectedRoute currentUser={currentUser} allowedRole="ADMIN">
                <AdminDashboard
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                  activeTab="CASES"
                />
              </ProtectedRoute>
            }
          />

          {/* Shared Authenticated Routes */}
          <Route
            path="/messages"
            element={
              <ProtectedRoute currentUser={currentUser}>
                <MessagingPage currentUser={currentUser} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute currentUser={currentUser}>
                <NotificationsPage
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute currentUser={currentUser}>
                <ProfilePage
                  currentUser={currentUser}
                  onSelectCase={(c) => navigate(`/student/case/${c.id}`)}
                />
              </ProtectedRoute>
            }
          />

          {/* Fallback redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Student AI Drug Assistant Widget - Bottom Right (Student Dashboard Only) */}
      {(currentUser?.role === "STUDENT" || location?.pathname?.startsWith("/student")) && (
        <StudentAskAiWidget />
      )}

      <Footer />
    </div>
  );
}

function CaseDetailWrapper({ currentUser, onBack }) {
  const { id } = useParams();
  const [targetCase, setTargetCase] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCase() {
      try {
        setLoading(true);
        const data = await apiService.getCase(id);
        setTargetCase(data);
      } catch (err) {
        console.error("Error loading case:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCase();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-slate-400 text-sm">
        <div className="animate-pulse">Loading clinical case from PostgreSQL...</div>
      </div>
    );
  }

  if (!targetCase) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center text-slate-300">
        <h2 className="text-lg font-bold mb-2">Case Not Found</h2>
        <p className="text-xs text-slate-400 mb-4">This clinical case does not exist or has not been published.</p>
        <button onClick={onBack} className="px-4 py-2 bg-teal-600 rounded-xl text-xs font-semibold text-white">
          Back to Feed
        </button>
      </div>
    );
  }

  return (
    <CaseDetailView
      caseObj={targetCase}
      currentUser={currentUser}
      onBack={onBack}
    />
  );
}

const isDOMAvailable = typeof window !== "undefined" && typeof document !== "undefined" && !!document.defaultView;
const RouterComponent = isDOMAvailable ? BrowserRouter : MemoryRouter;

export default function App() {
  return (
    <RouterComponent>
      <AppContent />
    </RouterComponent>
  );
}
