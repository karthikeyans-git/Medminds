import React, { useState, useRef } from "react";
import { Upload, FileText, CheckCircle2, AlertTriangle, X, Loader2 } from "lucide-react";
import { apiService } from "../services/apiService";

/**
 * ReportUploadPanel — Doctor-facing PDF upload panel for a case.
 * Props:
 *  - caseId: number
 *  - onUploadSuccess: (report) => void  (optional callback)
 */
export const ReportUploadPanel = ({ caseId, onUploadSuccess }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [patientLabel, setPatientLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null); // { success, message, report }
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      setResult({ success: false, message: "Only PDF files are allowed." });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setResult({ success: false, message: "PDF exceeds the 20 MB size limit." });
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const handleUpload = async () => {
    if (!selectedFile || !caseId) return;
    setUploading(true);
    setResult(null);
    try {
      const data = await apiService.uploadReport(caseId, selectedFile, patientLabel || undefined);
      setResult({
        success: true,
        message: `Report uploaded successfully! ${data.embeddedChunks} of ${data.totalChunks} chunks embedded.`,
        report: data
      });
      setSelectedFile(null);
      setPatientLabel("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (onUploadSuccess) onUploadSuccess(data);
    } catch (err) {
      setResult({ success: false, message: err.message || "Upload failed. Please try again." });
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    setSelectedFile(null);
    setResult(null);
    setPatientLabel("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-950 border border-teal-500/30 space-y-4">
      <h3 className="font-bold text-sm text-teal-300 flex items-center gap-2">
        <FileText className="w-4 h-4" />
        Upload Patient Report (PDF)
      </h3>

      <p className="text-xs text-slate-400">
        Upload a PDF report for this case patient. The system will extract, chunk, and embed the
        report for AI-powered RAG question answering.
      </p>

      {/* File picker */}
      <div
        onClick={() => fileInputRef.current?.click()}
        className={`flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
          selectedFile
            ? "border-teal-500/60 bg-teal-950/20"
            : "border-slate-700 bg-slate-900 hover:border-teal-500/40 hover:bg-slate-900/80"
        }`}
      >
        <Upload className={`w-6 h-6 ${selectedFile ? "text-teal-400" : "text-slate-500"}`} />
        {selectedFile ? (
          <div className="text-center">
            <p className="text-xs font-semibold text-teal-300">{selectedFile.name}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-xs text-slate-400 font-medium">Click to select a PDF file</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Max 20 MB · PDF only</p>
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Optional patient label */}
      <input
        type="text"
        value={patientLabel}
        onChange={(e) => setPatientLabel(e.target.value)}
        placeholder="Patient label (optional, e.g. Patient A)"
        maxLength={100}
        className="w-full bg-slate-900 text-slate-100 text-xs rounded-xl px-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500 transition-all"
      />

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleUpload}
          disabled={!selectedFile || uploading}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-xs transition-all ${
            selectedFile && !uploading
              ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
              : "bg-slate-800 text-slate-500 cursor-not-allowed"
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Processing & Embedding…</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>Upload & Embed Report</span>
            </>
          )}
        </button>

        {selectedFile && !uploading && (
          <button
            onClick={handleClear}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 border border-slate-700 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Result feedback */}
      {result && (
        <div
          className={`flex items-start gap-2 p-3 rounded-xl text-xs border ${
            result.success
              ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
              : "bg-red-950/40 border-red-500/30 text-red-300"
          }`}
        >
          {result.success ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          )}
          <span>{result.message}</span>
        </div>
      )}

      {uploading && (
        <p className="text-[11px] text-slate-400 text-center">
          Extracting text, creating chunks, and generating 768-dim embeddings via Gemini. This may take 30–60 seconds for large PDFs…
        </p>
      )}
    </div>
  );
};
