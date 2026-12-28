import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Stethoscope,
  BookOpen,
  User,
  PlusCircle,
  Search,
  Bookmark,
  HelpCircle,
  ShieldAlert,
  CheckCircle,
  MessageSquare,
  Bell,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Settings,
  FileText,
  GraduationCap
} from "lucide-react";
import { apiService } from "../services/apiService";

export const Navbar = ({
  currentUser,
  activePage,
  setActivePage,
  unreadNotificationsCount = 0,
  searchQuery = "",
  setSearchQuery = () => {},
  onUserChange
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  const handleLogout = () => {
    apiService.logout();
    onUserChange(null);
    navigate("/");
    setProfileMenuOpen(false);
  };

  // Close profile menu on outside click
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handler = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const getNavLinks = () => {
    if (!currentUser) return [];

    if (currentUser.role === "ADMIN") {
      return [
        { id: "/admin/dashboard", label: "Overview", icon: ShieldAlert },
        { id: "/admin/verifications", label: "Verifications", icon: CheckCircle },
        { id: "/admin/users", label: "Users", icon: User },
        { id: "/admin/cases", label: "Moderation", icon: BookOpen },
        { id: "/messages", label: "Messages", icon: MessageSquare },
      ];
    }

    if (currentUser.role === "DOCTOR") {
      return [
        { id: "/doctor/dashboard", label: "Dashboard", icon: Stethoscope },
        { id: "/doctor/student-posts", label: "Study Materials", icon: GraduationCap },
        { id: "/doctor/submit", label: "Submit Case", icon: PlusCircle },
        { id: "/doctor/questions", label: "Questions", icon: HelpCircle },
        { id: "/messages", label: "Messages", icon: MessageSquare },
      ];
    }

    return [
      { id: "/student/feed", label: "Explore", icon: BookOpen },
      { id: "/student/posts", label: "Study Materials", icon: GraduationCap },
      { id: "/student/saved", label: "Saved", icon: Bookmark },
      { id: "/student/questions", label: "Questions", icon: HelpCircle },
      { id: "/messages", label: "Messages", icon: MessageSquare },
    ];
  };

  const navLinks = getNavLinks();

  const getRoleLabel = () => {
    if (!currentUser) return "";
    if (currentUser.role === "ADMIN") return "Administrator";
    if (currentUser.role === "DOCTOR") return currentUser.specialty || "Doctor";
    return currentUser.college?.split(",")[0] || "Medical Student";
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">

        {/* Brand */}
        <Link
          to={
            currentUser?.role === "ADMIN"
              ? "/admin/dashboard"
              : currentUser?.role === "DOCTOR"
              ? "/doctor/dashboard"
              : currentUser
              ? "/student/feed"
              : "/"
          }
          className="flex items-center gap-2 shrink-0"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white">
            <Stethoscope className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg text-blue-700 hidden sm:block tracking-tight">
            MediCase
          </span>
        </Link>

        {/* Search — only for authenticated users */}
        {currentUser && (
          <div className="hidden lg:flex items-center flex-1 max-w-sm mx-3">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cases, diagnoses, doctors..."
                className="w-full bg-gray-100 hover:bg-gray-50 focus:bg-white text-gray-900 text-sm rounded-full pl-9 pr-4 py-2 border border-transparent focus:border-blue-400 focus:ring-2 focus:ring-blue-100 focus:outline-none transition-all placeholder:text-gray-400"
              />
            </div>
          </div>
        )}

        {/* Right side: Nav + Profile */}
        <div className="flex items-center">
          {/* Desktop Nav Links */}
          {currentUser && (
            <nav className="hidden md:flex items-center">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = currentPath === link.id || currentPath.startsWith(link.id + "/");
                return (
                  <button
                    key={link.id}
                    onClick={() => {
                      if (setActivePage) setActivePage(link.id);
                      navigate(link.id);
                    }}
                    className={isActive ? "nav-link-active" : "nav-link"}
                    title={link.label}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{link.label}</span>
                  </button>
                );
              })}

              {/* Notifications / Alerts */}
              <button
                onClick={() => {
                  if (setActivePage) setActivePage("/notifications");
                  navigate("/notifications");
                }}
                className={`${currentPath === "/notifications" ? "nav-link-active" : "nav-link"} relative`}
                title="Notifications & Alerts"
              >
                <div className="relative">
                  <Bell className="w-5 h-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
                    </span>
                  )}
                </div>
                <span>Alerts</span>
              </button>
            </nav>
          )}

          {/* Profile menu / Sign In */}
          {currentUser ? (
            <div className="relative ml-1" ref={profileMenuRef}>
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className={`flex flex-col items-center gap-0.5 px-2 py-1.5 transition-colors cursor-pointer ${
                  currentPath === "/profile" ? "text-blue-700 font-bold" : "text-gray-500 hover:text-blue-700"
                }`}
                title="Account / Me"
              >
                <img
                  src={currentUser.profilePhoto}
                  alt={currentUser.name}
                  className={`w-7 h-7 rounded-full object-cover border-2 ${
                    currentPath === "/profile" ? "border-blue-600 ring-2 ring-blue-200" : "border-gray-200"
                  }`}
                />
                <span className="text-[10px] font-medium flex items-center gap-0.5">
                  Me <ChevronDown className={`w-3 h-3 transition-transform ${profileMenuOpen ? "rotate-180" : ""}`} />
                </span>
              </button>

              {/* Dropdown */}
              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden animate-slideUp">
                  {/* User Info */}
                  <div className="p-4 flex items-center gap-3 border-b border-gray-100">
                    <img
                      src={currentUser.profilePhoto}
                      alt={currentUser.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-gray-100"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-gray-900 truncate">{currentUser.name}</div>
                      <div className="text-xs text-gray-500 truncate">{getRoleLabel()}</div>
                    </div>
                  </div>

                  {/* View Profile */}
                  <div className="p-2">
                    <button
                      onClick={() => {
                        navigate("/profile");
                        setProfileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition-colors flex items-center gap-2"
                    >
                      <User className="w-4 h-4 text-gray-400" />
                      View Profile
                    </button>

                    <div className="border-t border-gray-100 my-1" />

                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 ml-2">
              <Link
                to="/"
                className="text-blue-700 border border-blue-700 font-semibold text-sm px-4 py-1.5 rounded-full hover:bg-blue-50 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/auth/register"
                className="bg-blue-700 text-white font-semibold text-sm px-4 py-1.5 rounded-full hover:bg-blue-800 transition-colors"
              >
                Join Now
              </Link>
            </div>
          )}

          {/* Mobile hamburger */}
          {currentUser && (
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 ml-1 rounded-full text-gray-500 hover:bg-gray-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && currentUser && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-3 space-y-1 animate-slideUp">
          {/* Search on mobile */}
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cases..."
              className="w-full bg-gray-100 text-gray-900 text-sm rounded-full pl-9 pr-4 py-2 border border-transparent focus:border-blue-300 focus:outline-none"
            />
          </div>

          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = currentPath === link.id || currentPath.startsWith(link.id + "/");
            return (
              <button
                key={link.id}
                onClick={() => {
                  if (setActivePage) setActivePage(link.id);
                  navigate(link.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? "bg-blue-50 text-blue-700 font-bold" : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-5 h-5" />
                {link.label}
              </button>
            );
          })}

          <button
            onClick={() => {
              navigate("/notifications");
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              currentPath === "/notifications" ? "bg-blue-50 text-blue-700 font-bold" : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Bell className="w-5 h-5" />
            Alerts / Notifications
            {unreadNotificationsCount > 0 && (
              <span className="ml-auto px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-bold">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          <div className="border-t border-gray-100 pt-2">
            <button
              onClick={() => {
                navigate("/profile");
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                currentPath === "/profile" ? "bg-blue-50 text-blue-700 font-bold" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <User className="w-5 h-5" />
              Profile
            </button>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
