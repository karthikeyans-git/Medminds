import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Stethoscope, Mail, User, Phone, ShieldCheck, Clock, CheckCircle, ArrowRight, FileText } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { PasswordInput } from "../../components/auth/PasswordInput";
import { PasswordStrength } from "../../components/auth/PasswordStrength";
import { FormError } from "../../components/auth/FormError";
import { apiService } from "../../services/apiService";

export const DoctorRegisterPage = ({ currentUser, onUserChange, onResetData }) => {
  const navigate = useNavigate();

  // Section 1: Personal
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [profilePhoto, setProfilePhoto] = useState("https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80");

  // Section 2: Professional Information
  const [licenseId, setLicenseId] = useState("");
  const [registrationAuthority, setRegistrationAuthority] = useState("Medical Council of India (MCI)");
  const [specialty, setSpecialty] = useState("Cardiology");
  const [bio, setBio] = useState("");

  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successState, setSuccessState] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (password.length < 8) {
      setErrorMsg("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    if (!licenseId.trim()) {
      setErrorMsg("Medical License / Registration ID is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const regRes = await apiService.registerDoctor({
        name: name.trim(),
        email: email.trim(),
        password,
        license_id: licenseId.trim(),
        registration_authority: registrationAuthority,
        specialty,
        phone: phone.trim(),
        bio: bio.trim() || `Consultant in ${specialty}.`
      });

      setRegistrationResult(regRes);

      const user = await apiService.getMe();
      if (onUserChange) onUserChange(user);

      setIsSubmitting(false);
      setSuccessState(true);
    } catch (err) {
      setErrorMsg(err.message || "Failed to register doctor account in PostgreSQL database.");
      setIsSubmitting(false);
    }
  };

  const isAutoVerified = registrationResult?.automatically_verified || currentUser?.verification_status === "VERIFIED" || currentUser?.verificationStatus === "VERIFIED";

  return (
    <AuthLayout
      title="Create your Doctor Account"
      subtitle="Share clinical knowledge and help the next generation of medical professionals learn from real cases."
      badgeText="Doctor Registration"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      {successState ? (
        <div className="p-8 text-center space-y-4 animate-fadeIn">
          {isAutoVerified ? (
            <>
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto shadow-xl">
                <CheckCircle className="w-8 h-8 text-emerald-400" />
              </div>
              <h3 className="font-extrabold text-xl text-slate-100">Account Created & Verified!</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="font-bold text-emerald-400">✓ Registration Verified Automatically</span>: Your Medical Registration ID (<span className="font-mono text-teal-300 font-bold">{licenseId}</span>) was matched and authenticated against the Medical Council Registry. You are fully authorized to publish clinical cases.
              </p>
            </>
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center mx-auto shadow-xl">
                <Clock className="w-8 h-8" />
              </div>
              <h3 className="font-extrabold text-xl text-slate-100">Account Created Successfully!</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Your registration is complete. Your verification status is currently <span className="font-bold text-amber-400">Pending Manual Review</span>. Registration ID (<span className="font-mono text-teal-300">{licenseId}</span>) requires administrative verification before publishing cases.
              </p>
            </>
          )}
          <button
            onClick={() => navigate("/doctor/dashboard")}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-teal-500/20 cursor-pointer"
          >
            Continue to Doctor Dashboard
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
                placeholder="Dr. Arun Kumar"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address <span className="text-teal-400">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="arun.kumar@aiims.edu"
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>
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

          {/* Section 2 — Professional Information */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
                <Stethoscope className="w-3.5 h-3.5" /> Section 2 — Professional Identity
              </div>
              <span className="text-[10px] text-slate-500">License Verification</span>
            </div>

            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200">
              <span className="font-bold flex items-center gap-1 mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Mandatory Credential Review
              </span>
              Your Medical License ID is your primary professional identifier and requires administrative verification before publishing cases.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Medical License / Registration ID <span className="text-teal-400">*</span>
              </label>
              <input
                type="text"
                value={licenseId}
                onChange={(e) => setLicenseId(e.target.value)}
                required
                placeholder="MCI-IND-2018-88492"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Registration Authority</label>
                <select
                  value={registrationAuthority}
                  onChange={(e) => setRegistrationAuthority(e.target.value)}
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  <option value="Medical Council of India (MCI)">Medical Council of India (MCI)</option>
                  <option value="National Medical Commission (NMC)">National Medical Commission (NMC)</option>
                  <option value="Delhi Medical Council (DMC)">Delhi Medical Council (DMC)</option>
                  <option value="Karnataka Medical Council">Karnataka Medical Council</option>
                  <option value="Maharashtra Medical Council">Maharashtra Medical Council</option>
                  <option value="State Medical Council">Other State Medical Council</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Specialty <span className="text-teal-400">*</span>
                </label>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none font-semibold text-teal-300"
                >
                  <option value="Neurology">Neurology</option>
                  <option value="Orthopedics">Orthopedics</option>
                  <option value="Cardiology">Cardiology</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Professional Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                placeholder="Senior Interventional Cardiologist specializing in acute coronary syndrome..."
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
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
                <span>Registering Account...</span>
              ) : (
                <>
                  <span>Create Doctor Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 text-center text-xs text-slate-400">
            Already registered as a physician?{" "}
            <Link to="/auth/doctor/login" className="text-teal-400 font-bold hover:underline">
              Doctor Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};
