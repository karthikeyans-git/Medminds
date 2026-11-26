import React, { useState, useEffect } from "react";
import { User, Stethoscope, GraduationCap, Clock, ShieldCheck, Mail, Phone, BookOpen, Bookmark, FileText } from "lucide-react";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { apiService } from "../services/apiService";

export const ProfilePage = ({ currentUser, onSelectCase }) => {
  const [allCases, setAllCases] = useState([]);
  const [savedCaseIds, setSavedCaseIds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [cData, savedIds] = await Promise.all([
          apiService.getCases(),
          apiService.getSavedCaseIds().catch(() => [])
        ]);
        setAllCases(cData || []);
        setSavedCaseIds(savedIds || []);
      } catch (err) {
        console.error("Failed to load profile data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  if (!currentUser) return null;

  const isDoctor = currentUser.role === "DOCTOR";
  const doctorCases = allCases.filter((c) => c.doctorId === currentUser.id || c.doctor_id === currentUser.id);
  const savedCases = allCases.filter((c) => savedCaseIds.includes(c.id));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Profile Header */}
      <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border border-teal-500/30 flex flex-col md:flex-row items-center gap-6 shadow-2xl">
        <img
          src={currentUser.profilePhoto}
          alt={currentUser.name}
          className="w-24 h-24 rounded-2xl object-cover border-4 border-teal-500/40 shadow-xl"
        />

        <div className="space-y-2 text-center md:text-left flex-1">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            <h1 className="text-2xl font-bold text-slate-100">{currentUser.name}</h1>
            {isDoctor ? (
              currentUser.verificationStatus === "VERIFIED" ? (
                <VerifiedBadge />
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Pending Verification
                </span>
              )
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-500/30 text-xs font-semibold flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" /> Medical Student
              </span>
            )}
          </div>

          <p className="text-xs text-teal-400 font-semibold">
            {isDoctor ? `${currentUser.specialty} • ${currentUser.registrationAuthority}` : `${currentUser.course} (${currentUser.year})`}
          </p>

          <p className="text-xs text-slate-400">
            {isDoctor ? currentUser.bio : `${currentUser.college}`}
          </p>
        </div>
      </div>

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        {/* Credentials Box */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
            {isDoctor ? <Stethoscope className="w-4 h-4 text-teal-400" /> : <GraduationCap className="w-4 h-4 text-blue-400" />}
            <span>Account & Verification Credentials</span>
          </h3>

          <div className="space-y-2 text-slate-300">
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-500">Email Address:</span>
              <span className="font-semibold text-slate-200">{currentUser.email}</span>
            </div>

            {isDoctor ? (
              <>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Medical License ID:</span>
                  <span className="font-mono text-teal-300 font-bold">{currentUser.licenseId}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Registration Authority:</span>
                  <span className="text-slate-200">{currentUser.registrationAuthority}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Specialty:</span>
                  <span className="text-teal-300 font-semibold">{currentUser.specialty}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Student Roll Number:</span>
                  <span className="font-mono text-blue-300 font-bold">{currentUser.rollNumber}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Medical College:</span>
                  <span className="text-slate-200">{currentUser.college}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-500">Course & Year:</span>
                  <span className="text-slate-200">{currentUser.course} ({currentUser.year})</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Activity Summary Box */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-400" /> Platform Activity Summary
          </h3>

          {isDoctor ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Total Published Cases:</span>
                <span className="font-bold text-teal-400 text-sm">{doctorCases.length}</span>
              </div>
              <div className="text-xs text-slate-400">
                Cases contributed to MediCase student learning repository.
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Saved Bookmarked Cases:</span>
                <span className="font-bold text-teal-400 text-sm">{savedCases.length}</span>
              </div>
              {savedCases.map((sc) => (
                <div
                  key={sc.id}
                  onClick={() => onSelectCase(sc)}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 cursor-pointer text-xs transition-all flex items-center justify-between"
                >
                  <span className="font-semibold text-slate-200 line-clamp-1">{sc.title}</span>
                  <span className="text-[10px] text-teal-400 font-bold shrink-0">{sc.specialty}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
