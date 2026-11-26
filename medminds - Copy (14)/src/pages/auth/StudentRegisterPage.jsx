import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, Mail, User, Building, BookOpen, CheckCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { PasswordInput } from "../../components/auth/PasswordInput";
import { PasswordStrength } from "../../components/auth/PasswordStrength";
import { FormError } from "../../components/auth/FormError";
import { apiService } from "../../services/apiService";

export const StudentRegisterPage = ({ currentUser, onUserChange, onResetData }) => {
  const navigate = useNavigate();

  // Section 1: Personal
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Section 2: Academic Identity
  const [rollNumber, setRollNumber] = useState("");
  const [college, setCollege] = useState("All India Institute of Medical Sciences (AIIMS), New Delhi");
  const [course, setCourse] = useState("MBBS");
  const [year, setYear] = useState("3rd Year");

  // Section 3: Profile
  const [profilePhoto, setProfilePhoto] = useState("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80");

  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successState, setSuccessState] = useState(false);

  const ALLOWED_STUDENT_DOMAINS = [
    "kce.ac.in",
    "aiims.ac.in",
    "kit.ac.in",
    "kpr.ac.in",
    "annauniv.edu",
    "iitm.ac.in",
    "nitc.ac.in",
    "vit.ac.in",
    "srmist.edu.in",
    "bits-pilani.ac.in"
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const lowerEmail = email.trim().toLowerCase();
    const isValidDomain = ALLOWED_STUDENT_DOMAINS.some((domain) => lowerEmail.endsWith("@" + domain));

    if (!isValidDomain) {
      setErrorMsg("it is not valid mail");
      return;
    }

    // Validations
    if (password.length < 8) {
      setErrorMsg("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    if (!rollNumber.trim() || !college.trim()) {
      setErrorMsg("Student Roll Number and Medical College are required.");
      return;
    }

    setIsSubmitting(true);

    try {
      await apiService.registerStudent({
        name: name.trim(),
        email: email.trim(),
        password,
        roll_number: rollNumber.trim(),
        college: college.trim(),
        course: course.trim(),
        academic_year: year
      });

      const user = await apiService.getMe();
      if (onUserChange) onUserChange(user);

      setIsSubmitting(false);
      setSuccessState(true);
    } catch (err) {
      setErrorMsg(err.message || "Failed to register student account in PostgreSQL database.");
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your Student Account"
      subtitle="Learn from real clinical cases and connect with experienced doctors."
      badgeText="Student Registration"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      {successState ? (
        <div className="p-8 text-center space-y-4 animate-fadeIn">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto shadow-xl">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h3 className="font-extrabold text-xl text-slate-100">Account Created Successfully!</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Welcome to MediCase! Your student profile is registered under <span className="font-semibold text-teal-300">{college}</span>.
          </p>
          <button
            onClick={() => navigate("/student/feed")}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-teal-500/20"
          >
            Continue to Student Dashboard
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          <FormError message={errorMsg} />

          {/* Section 1 — Personal Information */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-400 uppercase tracking-wider">
              <User className="w-3.5 h-3.5" /> Section 1 — Personal Information
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Full Name <span className="text-teal-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Priya Patel"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Institutional Email Address <span className="text-teal-400">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="student@kce.ac.in or student@aiims.ac.in"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <PasswordInput
                label="Confirm Password"
                id="confirmPassword"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <PasswordStrength password={password} />
          </div>

          {/* Section 2 — Academic Identity */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-400 uppercase tracking-wider">
                <GraduationCap className="w-3.5 h-3.5" /> Section 2 — Academic Identity
              </div>
              <span className="text-[10px] text-slate-500">Primary Student ID</span>
            </div>

            <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-500/30 text-[11px] text-blue-200">
              <span className="font-bold flex items-center gap-1 mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> Institution Identity Constraint
              </span>
              Your Roll Number + Medical College combination forms your primary student identity.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Student Roll Number <span className="text-teal-400">*</span>
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                required
                placeholder="AIIMS-MBBS-2023-042"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Medical College / University <span className="text-teal-400">*</span>
              </label>
              <input
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                required
                placeholder="All India Institute of Medical Sciences (AIIMS), New Delhi"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Course</label>
                <input
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  required
                  placeholder="MBBS"
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Academic Year</label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="Final Year">Final Year</option>
                  <option value="Intern">Intern / CRMI</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3 — Profile Photo */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-400 uppercase tracking-wider">
              Section 3 — Profile (Optional)
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Profile Photo URL
              </label>
              <input
                type="url"
                value={profilePhoto}
                onChange={(e) => setProfilePhoto(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <span>Creating Account...</span>
              ) : (
                <>
                  <span>Create Student Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 text-center text-xs text-slate-400">
            Already have a student account?{" "}
            <Link to="/auth/student/login" className="text-teal-400 font-bold hover:underline">
              Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};
