import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, CheckCircle2, Key } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";

export const ForgotPasswordPage = ({ currentUser, onUserChange, onResetData }) => {
  const [email, setEmail] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSubmitted(true);
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email address to receive password recovery instructions."
      badgeText="Password Recovery"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      {isSubmitted ? (
        <div className="p-8 text-center space-y-4 animate-fadeIn">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto shadow-xl">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="font-extrabold text-xl text-slate-100">Reset Link Sent!</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            If an account exists for <span className="font-mono text-teal-300 font-bold">{email}</span>, password reset instructions have been dispatched.
          </p>
          <Link
            to="/"
            className="block w-full py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs text-center shadow-lg shadow-teal-500/20"
          >
            Back to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@institution.edu"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-10 pr-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-600"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-all cursor-pointer"
          >
            <Key className="w-4 h-4" />
            <span>Send Reset Link</span>
          </button>

          <div className="pt-3 border-t border-slate-800 text-center">
            <Link to="/" className="text-xs text-slate-400 hover:text-slate-200 font-semibold inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};
