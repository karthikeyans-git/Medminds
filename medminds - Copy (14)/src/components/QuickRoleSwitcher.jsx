// src/components/QuickRoleSwitcher.jsx
import React, { useState, useEffect } from "react";
import { UserCheck, Stethoscope, GraduationCap, ShieldAlert, RefreshCw, ChevronDown } from "lucide-react";
import { apiService } from "../services/apiService";

export const QuickRoleSwitcher = ({ currentUser, onUserChange, onResetData }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    if (isOpen) {
      apiService.getUsers().then((data) => setUsers(data || [])).catch(() => {});
    }
  }, [isOpen]);

  const handleSelectUser = async (user) => {
    try {
      const pwd = user.role === "ADMIN" ? "admin" : (user.role === "DOCTOR" ? "doctor123" : "student123");
      const data = await apiService.login(user.email, pwd);
      onUserChange(data.user || data.currentUser);
      setIsOpen(false);
    } catch (err) {
      console.error("Backend quick switch login error:", err);
      setIsOpen(false);
    }
  };

  const handleReset = () => {
    if (window.confirm("Reset MediCase database back to fresh demo state?")) {
      apiService.logout();
      if (onResetData) onResetData();
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-teal-950/80 hover:bg-teal-900/80 border border-teal-500/40 text-teal-300 text-xs font-semibold shadow-md transition-all"
        title="Quick Role Switcher for 3-minute Hackathon Presentation"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
        <span className="hidden sm:inline text-slate-400 font-normal">Demo Mode:</span>
        <span className="text-teal-200 font-bold flex items-center gap-1">
          {currentUser?.role === "ADMIN" && <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />}
          {currentUser?.role === "DOCTOR" && <Stethoscope className="w-3.5 h-3.5 text-teal-400" />}
          {currentUser?.role === "STUDENT" && <GraduationCap className="w-3.5 h-3.5 text-blue-400" />}
          {currentUser?.name || "Select Role"}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-teal-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-xl bg-slate-900/95 border border-teal-500/30 shadow-2xl backdrop-blur-md z-50 overflow-hidden text-xs">
          <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 text-slate-400 font-medium flex items-center justify-between">
            <span>Switch Role (JWT Authenticated)</span>
            <span className="text-[10px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded">PostgreSQL</span>
          </div>

          <div className="p-1.5 space-y-1 max-h-64 overflow-y-auto">
            {users.map((u) => {
              const isSelected = u.id === currentUser?.id;
              return (
                <button
                  key={u.id}
                  onClick={() => handleSelectUser(u)}
                  className={`w-full text-left flex items-center justify-between p-2 rounded-lg transition-all ${
                    isSelected ? "bg-teal-600/30 text-teal-200 border border-teal-500/40 font-semibold" : "hover:bg-slate-800/80 text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img src={u.profilePhoto} alt="" className="w-7 h-7 rounded-full object-cover border border-slate-700" />
                    <div>
                      <div className="font-semibold text-slate-100 flex items-center gap-1">
                        {u.name}
                        {u.role === "DOCTOR" && u.verificationStatus === "VERIFIED" && <UserCheck className="w-3 h-3 text-teal-400 inline" />}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {u.role === "DOCTOR" ? `${u.specialty || 'Doctor'} (${u.verificationStatus || 'Pending'})` : u.role === "STUDENT" ? `${u.course || 'MBBS'} • ${(u.college || 'Medical College').split(',')[0]}` : "System Admin"}
                      </div>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    u.role === "ADMIN" ? "bg-amber-500/20 text-amber-300" : u.role === "DOCTOR" ? "bg-teal-500/20 text-teal-300" : "bg-blue-500/20 text-blue-300"
                  }`}>
                    {u.role}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-2 border-t border-slate-800 bg-slate-950/60">
            <button
              onClick={handleReset}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/30 text-rose-300 text-[11px] font-medium transition-all"
            >
              <RefreshCw className="w-3 h-3" /> Log Out Active Session
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
