import React, { useState, useEffect } from "react";
import { HelpCircle, Clock, CheckCircle2, Stethoscope, ArrowRight, MessageSquare } from "lucide-react";
import { apiService } from "../services/apiService";

export const MyQuestions = ({ currentUser, onSelectCase }) => {
  const [studentQuestions, setStudentQuestions] = useState([]);
  const [allCases, setAllCases] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [qData, cData] = await Promise.all([
          apiService.getQuestions({ studentId: currentUser?.id }),
          apiService.getCases()
        ]);
        setStudentQuestions(qData || []);
        setAllCases(cData || []);
      } catch (err) {
        console.error("Failed to load questions:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      
      {/* Header */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border border-teal-500/30 flex items-center justify-between shadow-xl">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-teal-400" /> My Escalated Questions
          </h1>
          <p className="text-xs text-slate-400">
            Questions sent directly to contributing doctors when AI case info was unavailable.
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
          <div className="font-extrabold text-teal-400 text-lg">{studentQuestions.length}</div>
          <div className="text-[10px] text-slate-400">Total Questions</div>
        </div>
      </div>

      {/* List */}
      {studentQuestions.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
          <HelpCircle className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-200">No Escalated Questions Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            When you ask a question in the AI Chatbot on a case detail page and the case context doesn't contain the answer, click "Ask the Doctor" to send it directly to the physician!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {studentQuestions.map((q) => {
            const relatedCase = allCases.find((c) => c.id === q.caseId);
            const isAnswered = q.status === "answered" || q.status === "ANSWERED";

            return (
              <div key={q.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-md">
                
                {/* Status & Case Title */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <button
                    onClick={() => relatedCase && onSelectCase(relatedCase)}
                    className="font-bold text-xs text-slate-100 hover:text-teal-300 text-left transition-colors flex items-center gap-1.5"
                  >
                    <span className="text-teal-400">Case:</span> {q.caseTitle}
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${
                    isAnswered
                      ? "bg-emerald-950 text-emerald-300 border border-emerald-500/40"
                      : "bg-amber-950 text-amber-300 border border-amber-500/40"
                  }`}>
                    {isAnswered ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Answered by Doctor
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3 text-amber-400" /> Awaiting doctor's reply
                      </>
                    )}
                  </span>
                </div>

                {/* Question Box */}
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Your Question:</div>
                  <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800 leading-relaxed font-sans">
                    "{q.question}"
                  </p>
                  <div className="text-[10px] text-slate-500 text-right">{new Date(q.createdAt).toLocaleDateString()}</div>
                </div>

                {/* Answer Box if answered */}
                {isAnswered && q.doctorAnswer && (
                  <div className="p-4 rounded-xl bg-gradient-to-r from-teal-950/60 to-slate-950 border border-teal-500/40 space-y-2 animate-fadeIn">
                    <div className="flex items-center gap-2 text-xs font-bold text-teal-300">
                      <Stethoscope className="w-4 h-4 text-teal-400" />
                      <span>Doctor's Response:</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed pl-6">
                      {q.doctorAnswer}
                    </p>
                    {q.answeredAt && (
                      <div className="text-[10px] text-slate-500 text-right">
                        Answered on {new Date(q.answeredAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
