import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Bot,
  User,
  Send,
  BookOpen,
  AlertTriangle,
  Send as EscalationIcon,
  X,
  FileText,
  ChevronDown,
  ChevronUp,
  Info,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2
} from "lucide-react";
import { askCaseGroundedAI } from "../services/aiService";
import { apiService } from "../services/apiService";
import { MarkdownRenderer } from "./MarkdownRenderer";

export const AiAssistantModal = ({ caseObj, isOpen, onClose, onEscalateToDoctor }) => {
  const [messages, setMessages] = useState([
    {
      id: "wel_1",
      sender: "AI",
      text: `Hello! I am your MediCase AI Assistant for "${caseObj?.title?.slice(0, 40)}...". Ask me any question grounded in the clinical case or uploaded PDF reports, or request medical term definitions!`,
      mode: "CASE_SPECIFIC"
    }
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Uploaded reports state from PostgreSQL
  const [reports, setReports] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsExpanded, setReportsExpanded] = useState(true);
  const [activeReportDetailModal, setActiveReportDetailModal] = useState(null);

  // Fetch real uploaded reports from PostgreSQL whenever modal opens or case changes
  useEffect(() => {
    if (!isOpen || !caseObj?.id) return;
    setLoadingReports(true);
    apiService
      .getReportsByCase(caseObj.id)
      .then((data) => {
        const list = data?.reports || [];
        setReports(list);
        if (list.length > 0) {
          setSelectedReportId(list[0].id);
        }
      })
      .catch((err) => {
        console.warn("Failed to load patient reports:", err);
        setReports([]);
      })
      .finally(() => setLoadingReports(false));
  }, [isOpen, caseObj?.id]);

  if (!isOpen || !caseObj) return null;

  const handleSend = async (queryText = inputQuery) => {
    if (!queryText.trim() || isLoading) return;

    const userMsg = {
      id: `usr_${Date.now()}`,
      sender: "USER",
      text: queryText
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery("");
    setIsLoading(true);

    try {
      const response = await askCaseGroundedAI(caseObj, queryText, selectedReportId);
      const aiMsg = {
        id: `ai_${Date.now()}`,
        sender: "AI",
        text: response.answer,
        mode: response.mode,
        status: response.status,
        evidence: response.evidence,
        isUncertain: response.isUncertain,
        canEscalate: response.canEscalate,
        originalQuery: queryText,
        sources: response.sources,
        analysisSource: response.analysisSource,
        term: response.term,
        simpleMeaning: response.simpleMeaning,
        medicalMeaning: response.medicalMeaning,
        caseContext: response.caseContext
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const sampleQuestions = [
    "What findings are mentioned in the uploaded report?",
    "What does the ECG show?",
    "Does the report mention right ventricular involvement?",
    "What does STEMI mean?"
  ];

  // Helper to format date
  const formatDate = (isoString) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  };

  // Helper to format file size
  const formatBytes = (bytes) => {
    if (!bytes) return "0 KB";
    const k = 1024;
    return bytes >= k * k ? `${(bytes / (k * k)).toFixed(1)} MB` : `${Math.round(bytes / k)} KB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shadow-md">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                MediCase AI Assistant
                <span className="text-[10px] bg-teal-950 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded-full font-medium">
                  Case Grounded
                </span>
                {reports.length > 0 && (
                  <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    PDF Grounded
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400 line-clamp-1">
                Grounding Source: Case {caseObj.id} — {caseObj.title}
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

        {/* Compact Uploaded Reports Section (PostgreSQL Grounding Source) */}
        {loadingReports ? (
          <div className="px-5 py-2 bg-slate-950/70 border-b border-slate-800/80 flex items-center gap-2 text-xs text-teal-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Loading uploaded medical reports from database…</span>
          </div>
        ) : reports.length > 0 ? (
          <div className="bg-slate-950/90 border-b border-slate-800/80 shrink-0">
            <div className="px-4 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-teal-300 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-teal-400" />
                  Uploaded Reports ({reports.length})
                </span>
                <span className="text-[10px] text-slate-400">
                  Grounding enabled for AI queries
                </span>
              </div>
              <button
                onClick={() => setReportsExpanded(!reportsExpanded)}
                className="text-slate-400 hover:text-slate-200 text-xs flex items-center gap-1 transition-all"
              >
                <span className="text-[10px]">{reportsExpanded ? "Hide" : "Show"}</span>
                {reportsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {reportsExpanded && (
              <div className="px-4 pb-2.5 pt-0.5 space-y-1.5 max-h-36 overflow-y-auto">
                {reports.map((r, idx) => {
                  const isSelected = selectedReportId === r.id;
                  const isCurrent = idx === 0;
                  const isIndexed = r.embedding_status === "COMPLETE" && (r.total_chunks || 0) > 0;
                  const isProcessing = r.embedding_status === "PROCESSING" || r.embedding_status === "PENDING";

                  return (
                    <div
                      key={r.id}
                      onClick={() => setSelectedReportId(r.id)}
                      className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                        isSelected
                          ? "bg-teal-950/40 border-teal-500/50 shadow-sm shadow-teal-500/10"
                          : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText
                          className={`w-4 h-4 shrink-0 ${isSelected ? "text-teal-400" : "text-slate-500"}`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-200 truncate text-[11px]">
                              {r.file_name}
                            </span>
                            {isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-950 text-teal-300 border border-teal-500/30 font-medium">
                                Current
                              </span>
                            )}
                            {!isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-medium">
                                Historical
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>Date: {formatDate(r.created_at)}</span>
                            <span>·</span>
                            <span>Chunks: {r.total_chunks || 0}</span>
                            {r.page_count && (
                              <>
                                <span>·</span>
                                <span>Pages: {r.page_count}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isIndexed ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-950 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Indexed
                          </span>
                        ) : isProcessing ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-950 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5 animate-spin" />
                            Processing
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-red-950 text-red-300 border border-red-500/30 flex items-center gap-1">
                            <XCircle className="w-2.5 h-2.5" />
                            Failed
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveReportDetailModal(r);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-teal-300 hover:bg-slate-800 transition-all"
                          title="View Report Metadata"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* Chat History */}
        <div className="flex-1 p-4 space-y-4 overflow-y-auto min-h-[280px]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 text-xs ${
                msg.sender === "USER" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.sender === "AI" && (
                <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-300 shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-3.5 space-y-2 ${
                  msg.sender === "USER"
                    ? "bg-teal-600 text-white font-medium rounded-tr-none shadow-md"
                    : "bg-slate-950 border border-slate-800 text-slate-200 rounded-tl-none"
                }`}
              >
                {msg.sender === "AI" && msg.mode === "TERMINOLOGY" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                      <span className="font-bold text-teal-300 text-xs flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> Medical Term: {msg.term}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
                        <div className="font-semibold text-slate-400 text-[10px] uppercase tracking-wider">
                          Simple Meaning:
                        </div>
                        <div className="text-slate-200 text-xs mt-0.5">{msg.simpleMeaning}</div>
                      </div>

                      <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
                        <div className="font-semibold text-slate-400 text-[10px] uppercase tracking-wider">
                          Medical Meaning:
                        </div>
                        <div className="text-teal-200 text-xs mt-0.5">{msg.medicalMeaning}</div>
                      </div>

                      {msg.caseContext && (
                        <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
                          <div className="font-semibold text-slate-400 text-[10px] uppercase tracking-wider">
                            Case Context:
                          </div>
                          <div className="text-slate-300 text-xs mt-0.5">{msg.caseContext}</div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <MarkdownRenderer content={msg.text} />

                    {/* Small Source Indicator for Report-Grounded Answers (Requirement 15) */}
                    {msg.sender === "AI" && msg.sources && msg.sources.length > 0 && msg.sources[0].reportName && (
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-teal-400">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <FileText className="w-3.5 h-3.5 text-teal-400" />
                          {msg.analysisSource === "HISTORICAL_REPORTS"
                            ? "📄 Historical Source:"
                            : "📄 Source:"}{" "}
                          <span className="text-slate-100 font-medium">
                            {msg.sources[0].reportName}
                          </span>
                          {msg.sources[0].page && (
                            <span className="text-slate-400">· Page {msg.sources[0].page}</span>
                          )}
                          {msg.sources[0].section && (
                            <span className="text-slate-400">· {msg.sources[0].section}</span>
                          )}
                        </span>
                        {msg.sources[0].similarity && (
                          <span className="text-[10px] text-slate-500">
                            Retrieval similarity: {Math.round(msg.sources[0].similarity * 100)}%
                          </span>
                        )}
                      </div>
                    )}

                    {/* Case Record Grounding Indicator */}
                    {msg.sender === "AI" && msg.analysisSource === "CASE_RECORD" && (
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 text-[11px] text-teal-400">
                        <BookOpen className="w-3.5 h-3.5 text-teal-400" />
                        <span className="font-semibold">
                          📄 Case Source:{" "}
                          <span className="text-slate-200 font-medium">{caseObj.title}</span>
                        </span>
                      </div>
                    )}

                    {/* No-Answer Fallback with real Ask Doctor workflow (Requirement 15) */}
                    {msg.isUncertain && msg.canEscalate && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-semibold">
                          <AlertTriangle className="w-4 h-4 text-amber-400" />
                          <span>Clinical Query Notice</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          The specific information requested is not available in the patient's current
                          or historical medical records stored in our database.
                        </p>
                        <button
                          onClick={() => {
                            onClose();
                            if (onEscalateToDoctor) {
                              onEscalateToDoctor(msg.originalQuery || "");
                            }
                          }}
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
                        >
                          <EscalationIcon className="w-3.5 h-3.5" />
                          <span>[ Ask the Doctor ]</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.sender === "USER" && (
                <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-teal-400 bg-slate-950/60 p-3 rounded-xl border border-slate-800 w-fit">
              <Sparkles className="w-4 h-4 animate-spin text-teal-400" />
              <span>MediCase AI is analyzing case & report data...</span>
            </div>
          )}
        </div>

        {/* Presets */}
        <div className="px-4 py-2 bg-slate-950/80 border-t border-slate-800 flex items-center gap-2 overflow-x-auto text-[11px]">
          <span className="text-slate-500 shrink-0 font-medium">Try asking:</span>
          {sampleQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-2.5 py-1 rounded-full whitespace-nowrap transition-all"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Bar (Requirement 13) */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask a question about this case or uploaded report..."
            className="flex-1 bg-slate-900 text-slate-100 text-xs rounded-xl px-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500 transition-all"
          />
          <button
            onClick={() => handleSend()}
            disabled={!inputQuery.trim() || isLoading}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
              inputQuery.trim() && !isLoading
                ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
                : "bg-slate-800 text-slate-500 cursor-not-allowed"
            }`}
          >
            <span>Ask</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Report Metadata Modal (Requirement 5) */}
      {activeReportDetailModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-teal-500/40 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-teal-300 font-bold text-sm">
                <FileText className="w-4 h-4" />
                <span>Report Details</span>
              </div>
              <button
                onClick={() => setActiveReportDetailModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">Report Name:</span>
                <span className="font-semibold text-slate-200 text-right truncate max-w-[220px]">
                  {activeReportDetailModal.file_name}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">Report Type:</span>
                <span className="font-semibold text-slate-200">Clinical Patient Report (PDF)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">Upload Date:</span>
                <span className="font-semibold text-slate-200">
                  {formatDate(activeReportDetailModal.created_at)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">Number of Pages:</span>
                <span className="font-semibold text-slate-200">
                  {activeReportDetailModal.page_count || 1}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">Vector Chunks:</span>
                <span className="font-semibold text-slate-200">
                  {activeReportDetailModal.total_chunks || 0} (768-dim embeddings)
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-500">File Size:</span>
                <span className="font-semibold text-slate-200">
                  {formatBytes(activeReportDetailModal.file_size_bytes)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Processing Status:</span>
                <span
                  className={`font-bold ${
                    activeReportDetailModal.embedding_status === "COMPLETE"
                      ? "text-emerald-400"
                      : activeReportDetailModal.embedding_status === "PROCESSING"
                      ? "text-amber-400"
                      : "text-red-400"
                  }`}
                >
                  {activeReportDetailModal.embedding_status === "COMPLETE" ? "INDEXED" : activeReportDetailModal.embedding_status}
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveReportDetailModal(null)}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-all"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
