import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ArrowRight, GraduationCap, Stethoscope } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { PasswordInput } from "../../components/auth/PasswordInput";
import { FormError } from "../../components/auth/FormError";
import { apiService } from "../../services/apiService";

export const StudentLoginPage = ({ currentUser, onUserChange, onResetData }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      const data = await apiService.login(email, password);
      const user = data.user || data.currentUser;

      if (user.role !== "STUDENT") {
        setErrorMsg("This account is registered as a " + user.role + ". Please use the appropriate login portal.");
        setIsSubmitting(false);
        return;
      }

      if (onUserChange) onUserChange(user);
      setIsSubmitting(false);
      navigate("/student/feed");
    } catch (err) {
      setErrorMsg(err.message || "Invalid login credentials. Please check your email and password.");
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back, Student"
      subtitle="Continue your medical learning journey with real clinical cases."
      badgeText="Student Portal"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      <FormError message={errorMsg} />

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
              placeholder="student@institution.edu"
              className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-10 pr-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-600"
            />
          </div>
        </div>

        <PasswordInput
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <div className="flex items-center justify-between text-xs pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-slate-200">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-teal-500 focus:ring-teal-500"
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            onClick={() => alert("Password reset link sent to your institution email.")}
            className="text-teal-400 hover:underline font-semibold"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-all cursor-pointer"
        >
          {isSubmitting ? (
            <span>Signing in...</span>
          ) : (
            <>
              <span>Log In to MediCase</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <div className="pt-4 border-t border-slate-800 text-center space-y-2 text-xs">
          <div className="text-slate-400">
            Don't have a student account?{" "}
            <Link to="/auth/student/register" className="text-teal-400 font-bold hover:underline">
              Create Student Account
            </Link>
          </div>

          <div className="pt-2 text-slate-500 border-t border-slate-900 flex items-center justify-center gap-1.5">
            <span>Are you a practicing physician?</span>
            <Link to="/auth/doctor/login" className="text-teal-300 font-semibold hover:underline flex items-center gap-1">
              <Stethoscope className="w-3.5 h-3.5" /> Doctor Login
            </Link>
          </div>
        </div>
      </form>
    </AuthLayout>
  );
};
