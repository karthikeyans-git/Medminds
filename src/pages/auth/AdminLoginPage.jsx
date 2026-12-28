import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, ShieldAlert, Key, ArrowRight, ShieldCheck } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { PasswordInput } from "../../components/auth/PasswordInput";
import { FormError } from "../../components/auth/FormError";
import { apiService } from "../../services/apiService";

export const AdminLoginPage = ({ currentUser, onUserChange, onResetData }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@medicase.edu");
  const [password, setPassword] = useState("admin");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      const data = await apiService.login(email, password);
      const user = data.user || data.currentUser;

      if (!user || user.role !== "ADMIN") {
        setErrorMsg("Access Denied: Invalid administrator credentials or role.");
        setIsSubmitting(false);
        return;
      }

      if (onUserChange) onUserChange(user);
      setIsSubmitting(false);
      navigate("/admin/dashboard");
    } catch (err) {
      setErrorMsg(err.message || "Access Denied: Invalid administrator credentials.");
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="MediCase Admin Portal"
      subtitle="Secure Administrative Control & Governance Access"
      badgeText="Platform Security & Governance"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-amber-300">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>🔒 Secure Administrative Access</span>
        </div>
        <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono font-bold">
          ADMIN ONLY
        </span>
      </div>

      <FormError message={errorMsg} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Admin Email Address</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="admin@medicase.edu"
              className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-10 pr-4 py-2.5 border border-slate-800 focus:border-amber-500 focus:outline-none placeholder:text-slate-600 font-mono"
            />
          </div>
        </div>

        <PasswordInput
          label="Admin Secret Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
        >
          {isSubmitting ? (
            <span>Authenticating Admin Credentials...</span>
          ) : (
            <>
              <Key className="w-4 h-4" />
              <span>Admin Portal Login</span>
            </>
          )}
        </button>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 text-center space-y-1">
          <div className="text-slate-500 font-semibold uppercase text-[10px] tracking-wider">Demo Admin Credentials:</div>
          <div>Email: <span className="font-mono text-amber-300 font-bold">admin@medicase.edu</span> • Password: <span className="font-mono text-amber-300 font-bold">admin</span></div>
          <div className="text-[10px] text-slate-600 pt-1">Authorized personnel only. Public registration is prohibited.</div>
        </div>
      </form>
    </AuthLayout>
  );
};
