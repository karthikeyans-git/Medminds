import React, { useState } from "react";
import { X, Stethoscope, GraduationCap, Lock, Mail, User, ShieldCheck, AlertCircle } from "lucide-react";
import { apiService } from "../services/apiService";

export const AuthModal = ({ isOpen, onClose, onLoginSuccess }) => {
  const [authMode, setAuthMode] = useState("LOGIN"); // "LOGIN" | "REGISTER"
  const [selectedRole, setSelectedRole] = useState("STUDENT"); // "DOCTOR" | "STUDENT"

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [licenseId, setLicenseId] = useState("");
  const [registrationAuthority, setRegistrationAuthority] = useState("Medical Council of India (MCI)");
  const [specialty, setSpecialty] = useState("Cardiology");
  const [phone, setPhone] = useState("");

  const [rollNumber, setRollNumber] = useState("");
  const [college, setCollege] = useState("AIIMS New Delhi");
  const [course, setCourse] = useState("MBBS");
  const [year, setYear] = useState("3rd Year");

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    try {
      const data = await apiService.login(loginEmail, loginPassword);
      const user = data.user || data.currentUser;
      if (onLoginSuccess) onLoginSuccess(user);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Invalid email address or password.");
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    try {
      if (selectedRole === "DOCTOR") {
        await apiService.registerDoctor({
          name: name.trim(),
          email: email.trim(),
          password,
          license_id: licenseId.trim(),
          registration_authority: registrationAuthority,
          specialty,
          phone: phone.trim(),
          bio: `Consultant in ${specialty}.`
        });
      } else {
        await apiService.registerStudent({
          name: name.trim(),
          email: email.trim(),
          password,
          roll_number: rollNumber.trim(),
          college: college.trim(),
          course,
          academic_year: year
        });
      }

      const user = await apiService.getMe();
      if (onLoginSuccess) onLoginSuccess(user);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Registration failed. Please check your details.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden">
        
        <div className="flex border-b border-slate-800 text-xs font-bold">
          <button
            onClick={() => { setAuthMode("LOGIN"); setErrorMsg(""); }}
            className={`flex-1 py-3 text-center transition-all ${
              authMode === "LOGIN"
                ? "bg-slate-900 text-teal-400 border-b-2 border-teal-500 font-extrabold"
                : "bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => { setAuthMode("REGISTER"); setErrorMsg(""); }}
            className={`flex-1 py-3 text-center transition-all ${
              authMode === "REGISTER"
                ? "bg-slate-900 text-teal-400 border-b-2 border-teal-500 font-extrabold"
                : "bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            Create Account
          </button>
          <button onClick={onClose} className="px-3 bg-slate-950 text-slate-400 hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="m-4 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {authMode === "LOGIN" ? (
          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  placeholder="name@institution.edu"
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-9 pr-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-9 pr-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-teal-500/20"
              >
                Sign In to MediCase
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Register As</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRole("DOCTOR")}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    selectedRole === "DOCTOR"
                      ? "bg-teal-950/80 border-teal-500 text-teal-300 shadow-md"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <Stethoscope className="w-4 h-4" /> Doctor
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole("STUDENT")}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    selectedRole === "STUDENT"
                      ? "bg-teal-950/80 border-teal-500 text-teal-300 shadow-md"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <GraduationCap className="w-4 h-4" /> Student
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder={selectedRole === "DOCTOR" ? "Dr. Arun Kumar" : "Priya Patel"}
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@institution.edu"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            {selectedRole === "DOCTOR" ? (
              <>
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
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Medical Council / Registration Authority
                  </label>
                  <input
                    type="text"
                    value={registrationAuthority}
                    onChange={(e) => setRegistrationAuthority(e.target.value)}
                    required
                    placeholder="Medical Council of India (MCI)"
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Specialty</label>
                    <select
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                    >
                      <option value="Neurology">Neurology</option>
                      <option value="Orthopedics">Orthopedics</option>
                      <option value="Cardiology">Cardiology</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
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
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Medical College</label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    required
                    placeholder="AIIMS New Delhi"
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Course</label>
                    <input
                      type="text"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      required
                      className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Year of Study</label>
                    <select
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="Final Year">Final Year</option>
                      <option value="Intern">Intern</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-teal-500/20"
              >
                Create Account & Continue
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
