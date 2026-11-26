import React, { useState } from "react";
import { Send, X, Stethoscope, AlertCircle, CheckCircle2 } from "lucide-react";
import { apiService } from "../services/apiService";
import { VerifiedBadge } from "./VerifiedBadge";

export const AskDoctorModal = ({ caseObj, currentUser, prefilledQuestion = "", isOpen, onClose, onSuccess }) => {
  const [questionText, setQuestionText] = useState(prefilledQuestion);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  if (!isOpen || !caseObj) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionText.trim() || !currentUser) return;

    setIsSubmitting(true);
    try {
      await apiService.createQuestion({
        caseId: caseObj.id,
        doctorId: caseObj.doctorId || caseObj.doctor_id,
        question: questionText.trim()
      });

      setIsSubmitting(false);
      setSubmittedSuccess(true);
      setTimeout(() => {
        setSubmittedSuccess(false);
        setQuestionText("");
        onClose();
        if (onSuccess) onSuccess();
      }, 1500);
    } catch (err) {
      console.error("Failed to submit question:", err);
      alert("Failed to submit question to PostgreSQL database: " + err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-lg bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden">
        
        <div className="px-5 py-4 bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-sm">Ask the Doctor</h3>
              <p className="text-[11px] text-slate-400">Escalate Unanswered Case Question</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="font-bold text-slate-100 text-base">Question Sent to Doctor!</h4>
            <p className="text-xs text-slate-400">
              Your question has been logged for {caseObj.doctorName}. (Stored in database with status 'unanswered').
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
              <img
                src={caseObj.doctorPhoto || "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80"}
                alt=""
                className="w-10 h-10 rounded-full object-cover border border-teal-500/30"
              />
              <div>
                <div className="font-bold text-xs text-slate-200 flex items-center gap-1.5">
                  {caseObj.doctorName}
                  <VerifiedBadge size="sm" isVerified={caseObj.doctorVerificationStatus === "VERIFIED"} />
                </div>
                <div className="text-[11px] text-teal-400">{caseObj.doctorSpecialty}</div>
              </div>
            </div>

            <div className="text-xs text-slate-400">
              <span className="font-semibold text-slate-300">Related Case:</span> {caseObj.title}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Your Question for the Doctor:
              </label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                rows={4}
                required
                placeholder="Ask what clarification you need regarding this clinical case..."
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!questionText.trim() || isSubmitting}
                className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-teal-500/20"
              >
                {isSubmitting ? "Sending..." : "Ask Doctor"}
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
