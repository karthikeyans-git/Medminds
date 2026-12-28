import React, { useState, useEffect } from "react";
import {
  ShieldAlert,
  Users,
  Stethoscope,
  GraduationCap,
  CheckCircle2,
  Clock,
  BookOpen,
  MessageSquare,
  AlertTriangle,
  Search,
  Check,
  X,
  UserX,
  UserCheck,
  Eye,
  Trash2,
  ShieldCheck,
  HelpCircle,
  FileText
} from "lucide-react";
import { apiService } from "../services/apiService";
import { VerifiedBadge } from "../components/VerifiedBadge";

export const AdminDashboard = ({ currentUser, onSelectCase, activeTab = "STATS" }) => {
  const [tab, setTab] = useState(activeTab); // "STATS" | "VERIFICATIONS" | "USERS" | "CASES" | "REPORTS"

  useEffect(() => {
    if (activeTab) {
      setTab(activeTab);
    }
  }, [activeTab]);

  const [users, setUsers] = useState([]);
  const [cases, setCases] = useState([]);
  const [reports, setReports] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filtered User State
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userSearch, setUserSearch] = useState("");

  // Rejection modal state
  const [rejectingDocId, setRejectingDocId] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [uData, cData, rData, qData, sData] = await Promise.all([
        apiService.getUsers(),
        apiService.getCases(),
        apiService.getReports().catch(() => []),
        apiService.getQuestions().catch(() => []),
        apiService.getAdminStats().catch(() => null)
      ]);
      setUsers(uData || []);
      setCases(cData || []);
      setReports(rData || []);
      setQuestions(qData || []);
      setStats(sData || null);
    } catch (err) {
      console.error("Failed to load admin data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [currentUser]);

  const doctors = users.filter((u) => u.role === "DOCTOR");
  const students = users.filter((u) => u.role === "STUDENT");
  const verifiedDoctors = doctors.filter((u) => u.verificationStatus === "VERIFIED");
  const pendingDoctors = doctors.filter((u) => u.verificationStatus === "PENDING");
  const publishedCases = cases.filter((c) => c.status === "PUBLISHED");
  const pendingCases = cases.filter((c) => c.status === "PENDING_DOCTOR_REVIEW" || c.status === "DRAFT");
  const pendingReports = reports.filter((r) => r.status === "PENDING" || r.status === "OPEN");

  const handleApproveDoc = async (docId) => {
    try {
      await apiService.verifyDoctor(docId, "VERIFIED");
      alert("Doctor credentials successfully verified in PostgreSQL!");
      await loadAdminData();
    } catch (err) {
      console.error("Failed to verify doctor:", err);
      alert("Failed to verify doctor: " + err.message);
    }
  };

  const handleRejectDoc = async (docId) => {
    try {
      await apiService.verifyDoctor(docId, "REJECTED", rejectionReasonInput || "License ID verification failed");
      setRejectingDocId(null);
      setRejectionReasonInput("");
      alert("Doctor verification rejected in PostgreSQL.");
      await loadAdminData();
    } catch (err) {
      console.error("Failed to reject doctor:", err);
      alert("Failed to reject doctor: " + err.message);
    }
  };

  const handleToggleSuspend = async (userId, currentStatus) => {
    const newStatus = currentStatus === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    if (newStatus === "SUSPENDED" && !window.confirm("Suspend this user account?")) return;

    try {
      await apiService.updateUserStatus(userId, newStatus);
      alert(`User account ${newStatus === "SUSPENDED" ? "suspended" : "restored"} in PostgreSQL.`);
      await loadAdminData();
    } catch (err) {
      console.error("Failed to update user status:", err);
      alert("Failed to update status: " + err.message);
    }
  };

  const handleHideCase = async (caseId) => {
    if (window.confirm("Hide this case from student feed?")) {
      try {
        await apiService.updateCaseStatus(caseId, "HIDDEN");
        alert("Case status set to HIDDEN in PostgreSQL.");
        await loadAdminData();
      } catch (err) {
        console.error("Failed to hide case:", err);
      }
    }
  };

  const handleDeleteCase = async (caseId) => {
    if (window.confirm("Permanently delete this case?")) {
      try {
        await apiService.deleteCase(caseId);
        alert("Case deleted from PostgreSQL.");
        await loadAdminData();
      } catch (err) {
        console.error("Failed to delete case:", err);
      }
    }
  };

  const handleResolveReport = async (reportId, targetType, targetId) => {
    try {
      if (targetType === "COMMENT" && targetId) {
        await apiService.deleteComment(targetId).catch(() => {});
      } else if (targetType === "CASE" && targetId) {
        await apiService.updateCaseStatus(targetId, "HIDDEN").catch(() => {});
      }
      await apiService.resolveReport(reportId, "RESOLVED");
      alert("Report resolved and content moderated in PostgreSQL.");
      await loadAdminData();
    } catch (err) {
      console.error("Failed to resolve report:", err);
    }
  };

  const handleDismissReport = async (reportId) => {
    try {
      await apiService.resolveReport(reportId, "DISMISSED");
      alert("Report dismissed in PostgreSQL.");
      await loadAdminData();
    } catch (err) {
      console.error("Failed to dismiss report:", err);
      alert("Failed to dismiss report: " + err.message);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = userRoleFilter === "ALL" || u.role === userRoleFilter;
    const matchesSearch =
      !userSearch ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.licenseId && u.licenseId.toLowerCase().includes(userSearch.toLowerCase()));
    return matchesRole && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              System Administration Dashboard
              <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono font-bold">ADMIN</span>
            </h1>
            <p className="text-xs text-slate-400">
              Platform governance, doctor credential verification, user moderation & content reporting.
            </p>
          </div>
        </div>

        {pendingDoctors.length > 0 && (
          <div className="px-3.5 py-1.5 rounded-xl bg-amber-950 border border-amber-500/50 text-amber-300 text-xs font-bold flex items-center gap-2 animate-pulse">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>{pendingDoctors.length} Doctor Verifications Pending</span>
          </div>
        )}
      </div>

      {/* Admin Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Total Users</span>
            <Users className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-xl font-extrabold text-slate-100">{users.length}</div>
          <div className="text-[10px] text-slate-500">{students.length} Students • {doctors.length} Doctors</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Doctor Verifications</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-extrabold text-emerald-400">{verifiedDoctors.length} Verified</div>
          <div className="text-[10px] text-amber-400 font-semibold">{pendingDoctors.length} Pending Review</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Clinical Cases</span>
            <BookOpen className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-extrabold text-slate-100">{publishedCases.length} Published</div>
          <div className="text-[10px] text-slate-500">{pendingCases.length} Drafts / Review</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Discussions</span>
            <MessageSquare className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-xl font-extrabold text-slate-100">{stats?.totalComments || 0} Comments</div>
          <div className="text-[10px] text-slate-500">{questions.length} Student Questions</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Reported Content</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl font-extrabold text-rose-400">{pendingReports.length} Flagged</div>
          <div className="text-[10px] text-slate-500">Requires Admin Review</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 text-xs font-bold gap-4 sm:gap-6 overflow-x-auto pb-1 no-scrollbar whitespace-nowrap">
        <button
          onClick={() => setTab("VERIFICATIONS")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 ${
            tab === "VERIFICATIONS" ? "text-amber-400 border-b-2 border-amber-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Stethoscope className="w-4 h-4 text-amber-400" /> Pending Verifications ({pendingDoctors.length})
        </button>

        <button
          onClick={() => setTab("USERS")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 ${
            tab === "USERS" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Users className="w-4 h-4" /> User Management ({users.length})
        </button>

        <button
          onClick={() => setTab("CASES")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 ${
            tab === "CASES" ? "text-blue-400 border-b-2 border-blue-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <BookOpen className="w-4 h-4" /> Case Moderation ({cases.length})
        </button>

        <button
          onClick={() => setTab("REPORTS")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 ${
            tab === "REPORTS" ? "text-rose-400 border-b-2 border-rose-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-rose-400" /> Reported Content ({pendingReports.length})
        </button>
      </div>

      {/* TAB 1: DOCTOR VERIFICATIONS QUEUE */}
      {tab === "VERIFICATIONS" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-amber-400" /> Doctor License Verification Management
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Total Doctors: <strong className="text-slate-200">{doctors.length}</strong></span>
              <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold border border-emerald-500/30">
                {verifiedDoctors.length} Verified
              </span>
              <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-bold border border-amber-500/30">
                {pendingDoctors.length} Pending
              </span>
            </div>
          </div>

          {doctors.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h3 className="text-base font-bold text-slate-200">No Doctor Registrations Found</h3>
              <p className="text-xs text-slate-400">No doctor accounts have been registered yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {doctors.map((doc) => {
                const isVerified = doc.verificationStatus === "VERIFIED" || doc.verification_status === "VERIFIED";
                const isAutoVerified = doc.verificationSource === "REGISTRY_DATASET" || doc.verification_source === "REGISTRY_DATASET";

                return (
                  <div
                    key={doc.id}
                    className={`p-6 rounded-2xl bg-slate-900 border space-y-4 shadow-xl ${
                      isVerified
                        ? isAutoVerified
                          ? "border-emerald-500/40"
                          : "border-teal-500/30"
                        : "border-amber-500/30"
                    }`}
                  >
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={doc.profilePhoto}
                          alt=""
                          className={`w-12 h-12 rounded-full object-cover border-2 ${
                            isVerified ? "border-emerald-400" : "border-amber-500/40"
                          }`}
                        />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-sm text-slate-100">{doc.name}</h3>
                            {isVerified ? (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${
                                  isAutoVerified
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50"
                                    : "bg-blue-500/20 text-blue-300 border border-blue-500/50"
                                }`}
                              >
                                <ShieldCheck className="w-3 h-3" />
                                {isAutoVerified ? "✓ Automatically Verified" : "✓ Admin Verified"}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/50 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Pending Manual Review
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-teal-400 font-semibold mt-0.5">{doc.specialty}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!isVerified && (
                          rejectingDocId === doc.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={rejectionReasonInput}
                                onChange={(e) => setRejectionReasonInput(e.target.value)}
                                placeholder="Reason for rejection..."
                                className="bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-1.5 border border-slate-800 focus:outline-none"
                              />
                              <button
                                onClick={() => handleRejectDoc(doc.id)}
                                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-xs"
                              >
                                Confirm Reject
                              </button>
                              <button
                                onClick={() => setRejectingDocId(null)}
                                className="px-2 py-1 text-slate-400 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => setRejectingDocId(doc.id)}
                                className="px-4 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-300 font-semibold text-xs border border-rose-500/40 flex items-center gap-1.5"
                              >
                                <X className="w-4 h-4" /> Reject
                              </button>
                              <button
                                onClick={() => handleApproveDoc(doc.id)}
                                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
                              >
                                <Check className="w-4 h-4" /> Approve & Grant ✓ Badge
                              </button>
                            </>
                          )
                        )}
                        {isVerified && (
                          <span className="text-xs text-slate-400 font-mono bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                            Status: <strong className="text-emerald-400">VERIFIED</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* License Credentials Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-slate-950 p-4 rounded-xl border border-slate-800">
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Medical License / Reg ID:</span>
                        <span className="font-mono text-amber-300 font-bold text-xs">{doc.licenseId}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Registration Authority:</span>
                        <span className="text-slate-200">{doc.registrationAuthority}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Verification Source:</span>
                        <span className="font-mono text-teal-300 font-semibold text-xs">
                          {doc.verificationSource || doc.verification_source || (isAutoVerified ? "REGISTRY_DATASET" : "ADMIN_REVIEW")}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Contact Email & Phone:</span>
                        <span className="text-slate-300">{doc.email} • {doc.phone || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {tab === "USERS" && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {["ALL", "DOCTOR", "STUDENT", "ADMIN"].map((r) => (
                <button
                  key={r}
                  onClick={() => setUserRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    userRoleFilter === r
                      ? "bg-teal-500 text-slate-950 shadow-md"
                      : "bg-slate-950 text-slate-400 border border-slate-800"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name or email..."
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-9 pr-3 py-2 border border-slate-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const isSuspended = u.status === "SUSPENDED";

              return (
                <div
                  key={u.id}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                    isSuspended ? "bg-rose-950/20 border-rose-500/40 opacity-75" : "bg-slate-900 border-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img src={u.profilePhoto} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-700" />
                    <div>
                      <div className="font-bold text-xs text-slate-100 flex items-center gap-1.5">
                        {u.name}
                        {u.role === "DOCTOR" && u.verificationStatus === "VERIFIED" && <VerifiedBadge size="sm" showText={false} />}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {u.email} • {u.role === "DOCTOR" ? `${u.specialty} (${u.verificationStatus})` : u.role === "STUDENT" ? `${u.college}` : "System Admin"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      u.role === "ADMIN" ? "bg-amber-500/20 text-amber-300" : u.role === "DOCTOR" ? "bg-teal-500/20 text-teal-300" : "bg-blue-500/20 text-blue-300"
                    }`}>
                      {u.role}
                    </span>

                    {u.role !== "ADMIN" && (
                      <button
                        onClick={() => handleToggleSuspend(u.id, u.status)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all ${
                          isSuspended
                            ? "bg-emerald-950 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900"
                            : "bg-rose-950 text-rose-300 border border-rose-500/40 hover:bg-rose-900"
                        }`}
                      >
                        {isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                        <span>{isSuspended ? "Restore" : "Suspend"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CASE MODERATION */}
      {tab === "CASES" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cases.map((c) => (
              <div key={c.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-950 text-teal-300 border border-teal-500/30 text-[10px] font-bold">
                      {c.specialty}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      c.status === "PUBLISHED" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                    }`}>
                      {c.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-slate-100">{c.title}</h3>
                  <p className="text-xs text-slate-400">By {c.doctorName}</p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <button
                    onClick={() => onSelectCase(c)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>

                  <div className="flex items-center gap-2">
                    {c.status !== "HIDDEN" && (
                      <button
                        onClick={() => handleHideCase(c.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-950 text-amber-300 border border-amber-500/30 text-xs font-semibold"
                      >
                        Hide
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteCase(c.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-950 text-rose-300 border border-rose-500/30 text-xs font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: REPORTED CONTENT */}
      {tab === "REPORTS" && (
        <div className="space-y-4">
          {pendingReports.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 text-slate-400 text-xs">
              No pending reported content flags.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingReports.map((rep) => (
                <div key={rep.id} className="p-5 rounded-2xl bg-slate-900 border border-rose-500/40 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-rose-400">Flagged {rep.targetType}</span>
                    <span className="text-slate-500">Reported by {rep.reporterName}</span>
                  </div>

                  <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800 font-sans">
                    "{rep.targetContent}"
                  </p>

                  <div className="text-xs text-amber-300 font-semibold">
                    Reason: {rep.reason}
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      onClick={() => handleDismissReport(rep.id)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Dismiss Report
                    </button>
                    <button
                      onClick={() => handleResolveReport(rep.id, rep.targetType, rep.targetId)}
                      className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                    >
                      Remove Flagged Content
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
