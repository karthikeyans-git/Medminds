import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  Stethoscope,
  BookOpen,
  Sparkles,
  Bookmark,
  CheckCircle2,
  HelpCircle,
  FileText,
  Activity,
  Award,
  Layers,
  Send,
  Trash2
} from "lucide-react";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { DecisionNode } from "../components/DecisionNode";
import { AiAssistantModal } from "../components/AiAssistantModal";
import { AskDoctorModal } from "../components/AskDoctorModal";
import { CommentsSection } from "../components/CommentsSection";
import { ReportRAGModal } from "../components/ReportRAGModal";
import { apiService } from "../services/apiService";

export const CaseDetailView = ({ caseObj, currentUser, onBack }) => {
  const [savedCaseIds, setSavedCaseIds] = useState([]);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [askDoctorModalOpen, setAskDoctorModalOpen] = useState(false);
  const [escalationPrefilledText, setEscalationPrefilledText] = useState("");
  const [reportRagModalOpen, setReportRagModalOpen] = useState(false);

  useEffect(() => {
    apiService.getSavedCaseIds().then((ids) => setSavedCaseIds(ids || [])).catch(() => {});
  }, []);

  if (!caseObj) return null;

  const isSaved = savedCaseIds.includes(caseObj.id);

  const handleSaveToggle = async () => {
    try {
      const res = await apiService.toggleSaveCase(caseObj.id);
      if (res && res.savedCaseIds) {
        setSavedCaseIds(res.savedCaseIds);
      } else {
        setSavedCaseIds((prev) =>
          prev.includes(caseObj.id) ? prev.filter((id) => id !== caseObj.id) : [...prev, caseObj.id]
        );
      }
    } catch (err) {
      console.error("Failed to toggle save case:", err);
    }
  };

  const handleOpenEscalation = (queryText) => {
    setEscalationPrefilledText(queryText || "");
    setAskDoctorModalOpen(true);
  };

  const canDelete = currentUser && (
    currentUser.role === 'ADMIN' ||
    currentUser.id === caseObj.doctorId ||
    currentUser.id === caseObj.doctor_id
  );

  const handleDeleteCase = async () => {
    if (window.confirm("Are you sure you want to delete this clinical case? This action cannot be undone.")) {
      try {
        await apiService.deleteCase(caseObj.id);
        alert("Case deleted successfully.");
        onBack();
      } catch (err) {
        console.error("Failed to delete case:", err);
        alert("Failed to delete case: " + (err.message || "Server error"));
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition-all"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Case Feed
        </button>

        <div className="flex items-center gap-2">
          {canDelete && (
            <button
              onClick={handleDeleteCase}
              className="px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Delete this case"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Delete Case
            </button>
          )}

          <button
            onClick={handleSaveToggle}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isSaved
                ? "bg-amber-950 text-amber-300 border-amber-500/40"
                : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 fill-current" />
            <span>{isSaved ? "Saved" : "Save Case"}</span>
          </button>

          <button
            onClick={() => setAiModalOpen(true)}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-teal-500/20"
          >
            <Sparkles className="w-4 h-4" /> Ask AI Learning Assistant
          </button>
        </div>
      </div>

      {/* Main Case Container */}
      <article className="rounded-3xl bg-slate-900 border border-slate-800/80 p-6 md:p-10 space-y-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl pointer-events-none"></div>

        {/* Case Header */}
        <div className="space-y-4 border-b border-slate-800 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full bg-teal-950 text-teal-300 border border-teal-500/40 text-xs font-extrabold tracking-wide uppercase">
              {caseObj.specialty}
            </span>

            {caseObj.isDemo && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-950 text-blue-300 border border-blue-500/30">
                Demo / Synthetic Case
              </span>
            )}
          </div>

          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight leading-tight">
            {caseObj.title}
          </h1>

          {/* Doctor Info Card */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={caseObj.doctorPhoto || "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80"}
                alt=""
                className="w-12 h-12 rounded-full object-cover border-2 border-teal-500/40"
              />
              <div>
                <div className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                  {caseObj.doctorName}
                  <VerifiedBadge size="sm" isVerified={caseObj.doctorVerificationStatus === "VERIFIED"} />
                </div>
                <div className="text-xs text-teal-400 font-medium">{caseObj.doctorSpecialty}</div>
              </div>
            </div>

            <div className="text-right text-xs text-slate-400 hidden sm:block">
              <div>Published Clinical Case</div>
              <div className="text-[11px] text-slate-500">{new Date(caseObj.createdAt).toLocaleDateString()}</div>
            </div>
          </div>
        </div>

        {/* Section 1: Patient Presentation & History */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
              <Activity className="w-4 h-4" /> Patient Presentation
            </h3>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed font-sans">
              {caseObj.patientPresentation}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
              <FileText className="w-4 h-4" /> Relevant History & Investigations
            </h3>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed font-sans">
              {caseObj.relevantHistory || "Not specified."}
            </p>
          </div>
        </div>

        {/* Section 2: Diagnosis Banner */}
        <div className="p-5 rounded-2xl bg-gradient-to-r from-teal-950/80 via-slate-950 to-teal-950/80 border border-teal-500/40 space-y-2">
          <h3 className="font-bold text-xs uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-400" /> Confirmed Diagnosis
          </h3>
          <p className="text-base font-bold text-slate-100">
            {caseObj.diagnosis}
          </p>
        </div>

        {/* Section 3: Key Findings */}
        {caseObj.keyFindings && caseObj.keyFindings.length > 0 && (
          <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
              <Layers className="w-4 h-4" /> Key Clinical & Diagnostic Findings
            </h3>
            <ul className="space-y-2 text-xs md:text-sm text-slate-300">
              {caseObj.keyFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-2 shrink-0"></span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Section 4: Interactive Decision Nodes ("What Would You Do?") */}
        {caseObj.decisionPoints && caseObj.decisionPoints.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-teal-400" /> Interactive Learning: What Would You Do?
            </h2>
            {caseObj.decisionPoints.map((dec, i) => (
              <DecisionNode key={dec.id || i} decision={dec} index={i + 1} />
            ))}
          </div>
        )}

        {/* Section 5: Procedure & Outcome */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-teal-400">
              Procedure / Treatment Performed
            </h3>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
              {caseObj.procedureTreatment}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-teal-400">
              Complications & Outcome
            </h3>
            <div className="text-xs md:text-sm space-y-2 text-slate-300">
              <div>
                <span className="font-semibold text-slate-400">Complications:</span> {caseObj.complications || "None observed."}
              </div>
              <div>
                <span className="font-semibold text-slate-400">Outcome:</span> {caseObj.outcome}
              </div>
            </div>
          </div>
        </div>

        {/* Section 6: Learning Points */}
        {caseObj.learningPoints && caseObj.learningPoints.length > 0 && (
          <div className="p-6 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Medical Student Takeaway Points
            </h3>
            <ul className="space-y-2 text-xs md:text-sm text-emerald-100">
              {caseObj.learningPoints.map((lp, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-emerald-400 font-bold shrink-0">✓</span>
                  <span>{lp}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Keywords */}
        {caseObj.keywords && caseObj.keywords.length > 0 && (
          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Medical Keywords:</span>
            {caseObj.keywords.map((kw, idx) => (
              <span key={idx} className="px-2.5 py-1 rounded-full bg-slate-950 text-slate-300 border border-slate-800">
                #{kw}
              </span>
            ))}
          </div>
        )}

        {/* Floating / Bottom Action Bar for Student AI Q&A */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-teal-500/40 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-100">Have a question about this clinical case?</h4>
              <p className="text-[11px] text-slate-400">
                Ask our AI assistant for grounded answers or medical terminology definitions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleOpenEscalation("")}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5 text-teal-400" /> Ask Doctor
            </button>
            <button
              onClick={() => setReportRagModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-teal-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <FileText className="w-3.5 h-3.5 text-teal-400" /> Analyze Report
            </button>
            <button
              onClick={() => setAiModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-teal-500/20"
            >
              <Sparkles className="w-4 h-4" /> Open AI Chatbot
            </button>
          </div>
        </div>
      </article>

      {/* Case Discussion & Comments Section */}
      <CommentsSection caseId={caseObj.id} currentUser={currentUser} />

      {/* AI Assistant Modal */}
      <AiAssistantModal
        caseObj={caseObj}
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onEscalateToDoctor={handleOpenEscalation}
      />

      {/* Report RAG Modal */}
      <ReportRAGModal
        caseId={caseObj.id}
        isOpen={reportRagModalOpen}
        onClose={() => setReportRagModalOpen(false)}
        onEscalateToDoctor={handleOpenEscalation}
      />

      {/* Ask Doctor Modal */}
      <AskDoctorModal
        caseObj={caseObj}
        currentUser={currentUser}
        prefilledQuestion={escalationPrefilledText}
        isOpen={askDoctorModalOpen}
        onClose={() => setAskDoctorModalOpen(false)}
      />
    </div>
  );
};

