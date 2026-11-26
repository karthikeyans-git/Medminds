import React, { useState, useEffect } from "react";
import {
  FileText,
  Sparkles,
  Send,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronUp,
  History
} from "lucide-react";
import { apiService } from "../services/apiService";
import { MarkdownRenderer } from "./MarkdownRenderer";

/**
 * ReportRAGModal — Student-facing modal to ask questions about a patient report.
 *
 * Props:
 *  - caseId: number
 *  - isOpen: boolean
 *  - onClose: () => void
 *  - onEscalateToDoctor: (question: string) => void
 */
export const ReportRAGModal = ({ caseId, isOpen, onClose, onEscalateToDoctor }) => {
  const [reports, setReports] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [ragResult, setRagResult] = useState(null); // { status, answer, analysisSource, chunks, fallbackMessage }
  const [reportsExpanded, setReportsExpanded] = useState(false);

  useEffect(() => {
    if (!isOpen || !caseId) return;
    setLoadingReports(true);
    setRagResult(null);
    apiService
      .getReportsByCase(caseId)
      .then((data) => {
        const list = data?.reports || [];
        setReports(list);
        if (list.length > 0) {
          setSelectedReportId(list[0].id);
        }
      })
      .catch(() => setReports([]))
      .finally(() => setLoadingReports(false));
  }, [isOpen, caseId]);

  if (!isOpen) return null;

  const handleAsk = async () => {
    if (!question.trim() || !selectedReportId || asking) return;
    setAsking(true);
    setRagResult(null);
    try {
      const data = await apiService.askReportQuestion(selectedReportId, question.trim());
      setRagResult(data);
    } catch (err) {
      setRagResult({
        status: "ERROR",
        fallbackMessage: err.message || "Failed to process question. Please try again."
      });
    } finally {
      setAsking(false);
    }
  };

  const selectedReport = reports.find((r) => r.id === selectedReportId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shadow-md">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                Report Analysis AI
                <span className="text-[10px] bg-teal-950 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded-full font-medium">
                  PDF Grounded
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Ask questions grounded in the patient's uploaded PDF reports
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* Report selector */}
          {loadingReports ? (
            <div className="flex items-center gap-2 text-xs text-teal-400 p-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading available reports…</span>
            </div>
          ) : reports.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs text-slate-400 font-semibold">No reports uploaded yet</p>
              <p className="text-[11px] text-slate-500">
                The doctor has not uploaded any patient PDF reports for this case yet.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Report selection */}
              <div>
                <button
                  onClick={() => setReportsExpanded(!reportsExpanded)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 hover:border-teal-500/30 transition-all"
                >
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-teal-400" />
                    {selectedReport
                      ? `Selected: ${selectedReport.file_name}`
                      : "Select a report"}
                  </span>
                  {reportsExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {reportsExpanded && (
                  <div className="mt-1 rounded-xl border border-slate-800 overflow-hidden">
                    {reports.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          setSelectedReportId(r.id);
                          setReportsExpanded(false);
                          setRagResult(null);
                        }}
                        className={`w-full flex items-start gap-2 px-3 py-2.5 text-left text-xs transition-all border-b border-slate-800 last:border-b-0 ${
                          selectedReportId === r.id
                            ? "bg-teal-950/40 text-teal-300"
                            : "bg-slate-950 text-slate-300 hover:bg-slate-900"
                        }`}
                      >
                        <FileText className="w-4 h-4 shrink-0 mt-0.5 text-teal-500" />
                        <div>
                          <div className="font-semibold">{r.file_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {r.page_count} pages · {r.total_chunks} chunks · {r.embedding_status}
                            {" · "}
                            {new Date(r.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        {selectedReportId === r.id && (
                          <CheckCircle2 className="w-4 h-4 shrink-0 ml-auto text-teal-400 mt-0.5" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* RAG Result */}
              {ragResult && (
                <div className="rounded-xl border overflow-hidden">
                  {ragResult.status === "ANSWERED" ? (
                    <div className="bg-slate-950/80 border-teal-500/30 space-y-3 p-4">
                      {/* Source badge */}
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-teal-950 text-teal-300 border border-teal-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {ragResult.analysisSource === "CURRENT_REPORT"
                            ? "Current Report"
                            : "Historical Reports (Same Patient)"}
                          {ragResult.analysisSource === "HISTORICAL_REPORTS" && (
                            <History className="w-3 h-3 ml-0.5" />
                          )}
                        </span>
                      </div>

                      {/* Analysis Answer */}
                      <div className="pt-1">
                        <MarkdownRenderer content={ragResult.answer} />
                      </div>

                      {/* Chunk references */}
                      {ragResult.chunks && ragResult.chunks.length > 0 && (
                        <div className="text-[10px] text-slate-500 flex flex-wrap gap-1.5">
                          {ragResult.chunks.map((c, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800"
                            >
                              {c.sectionName ? c.sectionName : `Chunk ${i + 1}`}
                              {c.pageNumber ? ` · p.${c.pageNumber}` : ""}
                              {" · "}
                              {(1 - c.distance).toFixed(2)} sim
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : ragResult.status === "ASK_DOCTOR" ? (
                    <div className="bg-amber-950/30 border-amber-500/30 space-y-3 p-4 border">
                      <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        ### Clinical Query Notice
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {ragResult.fallbackMessage}
                      </p>
                      {onEscalateToDoctor && (
                        <button
                          onClick={() => {
                            onClose();
                            onEscalateToDoctor(question);
                          }}
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          [Ask the Doctor]
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="bg-red-950/30 border border-red-500/30 p-3 rounded-xl">
                      <p className="text-xs text-red-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-red-400" />
                        {ragResult.fallbackMessage || "An error occurred. Please try again."}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input bar — always visible at bottom */}
        {reports.length > 0 && (
          <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAsk()}
              placeholder="Ask a question about this patient's report…"
              disabled={asking || !selectedReportId}
              className="flex-1 bg-slate-900 text-slate-100 text-xs rounded-xl px-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500 transition-all disabled:opacity-50"
            />
            <button
              onClick={handleAsk}
              disabled={!question.trim() || !selectedReportId || asking}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
                question.trim() && selectedReportId && !asking
                  ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
                  : "bg-slate-800 text-slate-500 cursor-not-allowed"
              }`}
            >
              {asking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{asking ? "Analyzing…" : "Analyze"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
