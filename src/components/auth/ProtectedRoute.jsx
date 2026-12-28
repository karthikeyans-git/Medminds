import React from "react";
import { Navigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export const ProtectedRoute = ({ currentUser, allowedRole, children }) => {
  if (!currentUser) {
    if (allowedRole === "ADMIN") return <Navigate to="/admin/login" replace />;
    if (allowedRole === "DOCTOR") return <Navigate to="/auth/doctor/login" replace />;
    return <Navigate to="/auth/student/login" replace />;
  }

  if (allowedRole && currentUser.role !== allowedRole) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md p-8 rounded-3xl bg-slate-900 border border-rose-500/40 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-950 text-rose-400 border border-rose-500/40 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="font-extrabold text-xl text-slate-100">Access Denied</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Your account ({currentUser.role}) does not have permission to access the requested <span className="font-bold text-teal-400">{allowedRole}</span> area.
          </p>
          <div className="pt-2">
            <Navigate to={currentUser.role === "ADMIN" ? "/admin/dashboard" : currentUser.role === "DOCTOR" ? "/doctor/dashboard" : "/student/feed"} replace />
          </div>
        </div>
      </div>
    );
  }

  return children;
};
