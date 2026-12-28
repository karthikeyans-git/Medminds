import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  PlusCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Edit3,
  RefreshCw,
  XCircle,
  Eye,
  Stethoscope,
  ShieldAlert,
  HelpCircle,
  Lock,
  FileText,
  Upload,
  Trash2,
  Search,
  X
} from "lucide-react";
import { apiService } from "../services/apiService";
import { structureClinicalCase, scanPatientPrivacy } from "../services/aiService";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { ReportUploadPanel } from "../components/ReportUploadPanel";
import { StudentPostsSection } from "../components/StudentPostsSection";

export const DoctorDashboard = ({ currentUser, onSelectCase, activeTab = "MY_CASES", searchQuery = "" }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState(activeTab);
  const [myCases, setMyCases] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadPanelCaseId, setUploadPanelCaseId] = useState(null);

  const effectiveSearch = (searchQuery || "").toLowerCase().trim();

  const filteredMyCases = myCases.filter((c) => {
    if (!effectiveSearch) return true;
    return (
      c.title?.toLowerCase().includes(effectiveSearch) ||
      c.specialty?.toLowerCase().includes(effectiveSearch) ||
      c.patientPresentation?.toLowerCase().includes(effectiveSearch) ||
      c.diagnosis?.toLowerCase().includes(effectiveSearch) ||
      c.status?.toLowerCase().includes(effectiveSearch) ||
      (Array.isArray(c.keywords) && c.keywords.some((k) => k?.toLowerCase().includes(effectiveSearch)))
    );
  });

  const filteredQuestions = questions.filter((q) => {
    if (!effectiveSearch) return true;
    return (
      q.question?.toLowerCase().includes(effectiveSearch) ||
      q.caseTitle?.toLowerCase().includes(effectiveSearch) ||
      q.studentName?.toLowerCase().includes(effectiveSearch) ||
      q.studentCollege?.toLowerCase().includes(effectiveSearch) ||
      q.doctorAnswer?.toLowerCase().includes(effectiveSearch)
    );
  });

  useEffect(() => {
    if (activeTab) {
      setTab(activeTab);
    }
  }, [activeTab]);

  const handleTabChange = (newTab) => {
    setTab(newTab);
    if (newTab === "MY_CASES") navigate("/doctor/dashboard");
    else if (newTab === "SUBMIT_CASE") navigate("/doctor/submit");
    else if (newTab === "QUESTIONS") navigate("/doctor/questions");
    else if (newTab === "STUDENT_POSTS") navigate("/doctor/student-posts");
  };

  const loadDoctorData = async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const [casesData, questionsData] = await Promise.all([
        apiService.getCases({ mine: true }),
        apiService.getQuestions({ doctorId: currentUser.id })
      ]);
      setMyCases(casesData || []);
      setQuestions(questionsData || []);
    } catch (err) {
      console.error("Failed to load doctor dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCase = async (caseId) => {
    if (window.confirm("Are you sure you want to delete this clinical case? This action cannot be undone.")) {
      try {
        await apiService.deleteCase(caseId);
        alert("Case deleted successfully.");
        await loadDoctorData();
      } catch (err) {
        console.error("Failed to delete case:", err);
        alert("Failed to delete case: " + (err.message || "Server error"));
      }
    }
  };

  useEffect(() => {
    loadDoctorData();
  }, [currentUser]);

  const [patientPresentation, setPatientPresentation] = useState("");
  const [relevantHistory, setRelevantHistory] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [keyDecision, setKeyDecision] = useState("");
  const [procedureTreatment, setProcedureTreatment] = useState("");
  const [complications, setComplications] = useState("");
  const [outcome, setOutcome] = useState("");
  const [learningPoint, setLearningPoint] = useState("");
  const [specialty, setSpecialty] = useState("Cardiology");

  const [workflowStep, setWorkflowStep] = useState("FORM");
  const [structuredOutput, setStructuredOutput] = useState(null);

  const [answeringQId, setAnsweringQId] = useState(null);
  const [answerInput, setAnswerInput] = useState("");

  const combinedText = `${patientPresentation} ${relevantHistory} ${diagnosis} ${procedureTreatment}`;
  const privacyCheck = scanPatientPrivacy(combinedText);

  const handleCaseSubmit = async (e) => {
    e.preventDefault();
    setWorkflowStep("STRUCTURING");

    const rawForm = {
      patientPresentation,
      relevantHistory,
      diagnosis,
      keyDecision,
      procedureTreatment,
      complications,
      outcome,
      learningPoint,
      specialty
    };

    try {
      const result = await structureClinicalCase(rawForm);
      setStructuredOutput(result);
      setWorkflowStep("REVIEW");
    } catch (err) {
      console.error(err);
      setWorkflowStep("FORM");
    }
  };

  const handleApproveAndPublish = async () => {
    if (!structuredOutput) return;
    const user = currentUser;
    if (!user) return;

    if (user.verificationStatus !== "VERIFIED") {
      alert("Administrative Verification Required: Only verified doctors can publish clinical cases to the student feed. Your license registration ID is currently pending Admin review.");
      return;
    }

    try {
      const casePayload = {
        title: structuredOutput.title,
        specialty: structuredOutput.specialty,
        patientPresentation: structuredOutput.patientPresentation,
        relevantHistory: structuredOutput.relevantHistory || relevantHistory,
        diagnosis: structuredOutput.diagnosis,
        keyFindings: structuredOutput.keyFindings,
        decisionPoints: structuredOutput.decisionPoints,
        procedureTreatment: structuredOutput.procedureTreatment,
        complications: structuredOutput.complications,
        outcome: structuredOutput.outcome,
        learningPoints: structuredOutput.learningPoints,
        keywords: structuredOutput.keywords,
        status: "PUBLISHED"
      };

      await apiService.createCase(casePayload);
      alert("Case successfully saved in PostgreSQL and published to student feed!");

      // Reset form fields
      setPatientPresentation("");
      setRelevantHistory("");
      setDiagnosis("");
      setKeyDecision("");
      setProcedureTreatment("");
      setComplications("");
      setOutcome("");
      setLearningPoint("");
      setStructuredOutput(null);
      setWorkflowStep("FORM");
      setTab("MY_CASES");

      await loadDoctorData();
    } catch (err) {
      console.error("Failed to publish case:", err);
      alert("Failed to publish case to database: " + (err.message || "Server error"));
    }
  };

  const handleAnswerSubmit = async (qId) => {
    if (!answerInput.trim()) return;
    try {
      await apiService.answerQuestion(qId, answerInput.trim());
      setAnsweringQId(null);
      setAnswerInput("");
      await loadDoctorData();
    } catch (err) {
      console.error("Failed to answer question:", err);
      alert("Failed to submit answer to database: " + err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 animate-fadeIn">
      
      {/* Header Banner */}
      <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border border-teal-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <img
            src={currentUser?.profilePhoto}
            alt=""
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-teal-500/40 shadow-md shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-100 truncate">{currentUser?.name}</h1>
              <VerifiedBadge isVerified={currentUser?.verificationStatus === "VERIFIED"} />
            </div>
            <p className="text-xs text-teal-400 font-medium truncate">
              {currentUser?.specialty} • {currentUser?.registrationAuthority}
            </p>
            <p className="text-[11px] text-slate-400 truncate">License ID: {currentUser?.licenseId}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => handleTabChange("SUBMIT_CASE")}
            className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" /> Submit Clinical Case
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 text-xs font-bold gap-4 sm:gap-6 overflow-x-auto pb-1 no-scrollbar whitespace-nowrap">
        <button
          onClick={() => handleTabChange("MY_CASES")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
            tab === "MY_CASES" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <BookOpen className="w-4 h-4" /> My Cases ({filteredMyCases.length})
        </button>
        <button
          onClick={() => handleTabChange("SUBMIT_CASE")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
            tab === "SUBMIT_CASE" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <PlusCircle className="w-4 h-4" /> Submit & AI Structure Case
        </button>
        <button
          onClick={() => handleTabChange("QUESTIONS")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
            tab === "QUESTIONS" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <HelpCircle className="w-4 h-4" /> Student Questions Inbox ({filteredQuestions.filter(q => q.status === "pending").length} pending)
        </button>
        <button
          onClick={() => handleTabChange("STUDENT_POSTS")}
          className={`pb-3 flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
            tab === "STUDENT_POSTS" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileText className="w-4 h-4" /> Student Study Materials & Notes
        </button>
      </div>

      {/* TAB: STUDENT POSTS & BLOGS */}
      {tab === "STUDENT_POSTS" && (
        <StudentPostsSection currentUser={currentUser} searchQuery={effectiveSearch} />
      )}

      {/* TAB 1: MY CASES */}
      {tab === "MY_CASES" && (
        <div className="space-y-4">
          {filteredMyCases.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
              {myCases.length === 0 ? (
                <>
                  <Stethoscope className="w-12 h-12 text-slate-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-200">No Cases Submitted Yet</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Share your clinical expertise with medical students. Submit raw case notes, let AI structure it, review and publish.
                  </p>
                  <button
                    onClick={() => setTab("SUBMIT_CASE")}
                    className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs"
                  >
                    Submit First Case
                  </button>
                </>
              ) : (
                <>
                  <Search className="w-10 h-10 text-slate-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-200">No matching cases found</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    No cases matched your search query "{searchQuery}". Try another search term in the top search bar.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMyCases.map((c) => (
                <div
                  key={c.id}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-teal-500/40 transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-950 text-teal-300 border border-teal-500/30 text-[10px] font-bold">
                        {c.specialty}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                        {c.status}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-slate-100 leading-snug">{c.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-2">{c.patientPresentation}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 text-[11px]">{new Date(c.createdAt).toLocaleDateString()}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setUploadPanelCaseId(uploadPanelCaseId === c.id ? null : c.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-teal-950 hover:text-teal-300 text-slate-400 border border-slate-700 font-semibold text-xs flex items-center gap-1 transition-all"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {uploadPanelCaseId === c.id ? "Hide Upload" : "Upload Report"}
                        </button>
                        <button
                          onClick={() => onSelectCase(c)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-teal-950 hover:text-teal-300 text-slate-300 font-semibold text-xs flex items-center gap-1 transition-all"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Case
                        </button>
                        <button
                          onClick={() => handleDeleteCase(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 font-semibold text-xs flex items-center gap-1 transition-all cursor-pointer"
                          title="Delete case"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Delete
                        </button>
                      </div>
                    </div>

                    {/* Inline Report Upload Panel */}
                    {uploadPanelCaseId === c.id && (
                      <ReportUploadPanel
                        caseId={c.id}
                        onUploadSuccess={() => {}}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SUBMIT & AI STRUCTURE CASE WORKFLOW */}
      {tab === "SUBMIT_CASE" && (
        <div className="space-y-6 max-w-4xl mx-auto">
          {workflowStep === "FORM" && (
            <form onSubmit={handleCaseSubmit} className="p-6 md:p-8 rounded-2xl bg-slate-900 border border-teal-500/30 space-y-6 shadow-xl">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-teal-400" /> Guided Clinical Case Submission
                </h2>
                <p className="text-xs text-slate-400">
                  Provide raw case notes. AI will structure it into educational sections for doctor review.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>PATIENT PRIVACY WARNING</span>
                </div>
                <p>
                  Please do not include patient-identifying information. All cases must be anonymized before submission.
                </p>
                {privacyCheck.hasPotentialPII && (
                  <div className="p-2 rounded bg-rose-950/80 border border-rose-500 text-rose-200 text-[11px] font-semibold space-y-1">
                    <div className="text-rose-300">Potential patient-identifying information detected:</div>
                    {privacyCheck.issues.map((iss, i) => (
                      <div key={i}>• {iss}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Specialty <span className="text-teal-400">*</span>
                  </label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="Cardiology">Cardiology</option>
                    <option value="Orthopedics">Orthopedics</option>
                    <option value="Neurology">Neurology</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirmed Diagnosis <span className="text-teal-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    required
                    placeholder="e.g. Acute Inferior Wall STEMI..."
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Patient Presentation <span className="text-teal-400">*</span>
                </label>
                <textarea
                  value={patientPresentation}
                  onChange={(e) => setPatientPresentation(e.target.value)}
                  required
                  rows={3}
                  placeholder="Presenting complaints, vital signs..."
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Relevant History & Key Investigations
                </label>
                <textarea
                  value={relevantHistory}
                  onChange={(e) => setRelevantHistory(e.target.value)}
                  rows={2}
                  placeholder="Comorbidities, ECG/CT findings..."
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Key Decision Faced <span className="text-teal-400">*</span>
                </label>
                <textarea
                  value={keyDecision}
                  onChange={(e) => setKeyDecision(e.target.value)}
                  required
                  rows={2}
                  placeholder="What critical clinical decision did you face?..."
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Procedure / Treatment</label>
                  <textarea
                    value={procedureTreatment}
                    onChange={(e) => setProcedureTreatment(e.target.value)}
                    rows={2}
                    placeholder="Primary PCI, tPA..."
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Complications</label>
                  <textarea
                    value={complications}
                    onChange={(e) => setComplications(e.target.value)}
                    rows={2}
                    placeholder="Transient bradycardia, none observed..."
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Patient Outcome</label>
                  <textarea
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    rows={2}
                    placeholder="Complete resolution of symptoms..."
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Learning Point for Students</label>
                  <textarea
                    value={learningPoint}
                    onChange={(e) => setLearningPoint(e.target.value)}
                    rows={2}
                    placeholder="Single takeaway for MBBS students..."
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800">
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-teal-500/20"
                >
                  <Sparkles className="w-4 h-4" /> Run AI Case Structuring
                </button>
              </div>
            </form>
          )}

          {workflowStep === "STRUCTURING" && (
            <div className="p-16 text-center bg-slate-900 rounded-2xl border border-teal-500/40 space-y-4">
              <Sparkles className="w-12 h-12 text-teal-400 animate-spin mx-auto" />
              <h3 className="text-lg font-bold text-slate-100">Structuring your case...</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                AI is formatting your clinical inputs into standardized decision points, keywords, and grounded educational sections.
              </p>
            </div>
          )}

          {workflowStep === "REVIEW" && structuredOutput && (
            <div className="p-6 md:p-8 rounded-2xl bg-slate-900 border border-teal-500/50 space-y-6 shadow-2xl animate-fadeIn">
              
              <div className="p-4 rounded-xl bg-teal-950/80 border border-teal-500/50 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 text-teal-400" />
                  <span className="font-bold text-teal-200 text-xs">
                    AI-generated content must be reviewed by the contributing doctor before publication.
                  </span>
                </div>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded">
                  Status: PENDING_DOCTOR_REVIEW
                </span>
              </div>

              {currentUser?.verificationStatus !== "VERIFIED" && (
                <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Note: Your medical registration (License ID: {currentUser?.licenseId}) is pending Admin verification. Only verified doctors can publish cases. Switch role to Admin to approve your credentials!
                  </span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h3 className="font-bold text-base text-slate-100">{structuredOutput.title}</h3>
                  <span className="text-xs text-teal-400 font-semibold">{structuredOutput.specialty}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="font-bold text-slate-400 uppercase text-[10px]">Patient Presentation:</span>
                    <p className="text-slate-200 leading-relaxed">{structuredOutput.patientPresentation}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="font-bold text-slate-400 uppercase text-[10px]">Diagnosis:</span>
                    <p className="text-teal-300 font-semibold">{structuredOutput.diagnosis}</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Procedure / Treatment:</span>
                  <p className="text-slate-200">{structuredOutput.procedureTreatment}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setWorkflowStep("FORM")}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Input Notes
                  </button>
                  <button
                    onClick={() => handleCaseSubmit({ preventDefault: () => {} })}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Regenerate AI
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm("Reject and discard this AI-structured draft?")) {
                        setWorkflowStep("FORM");
                        setStructuredOutput(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-300 text-xs font-semibold flex items-center gap-1.5 border border-rose-500/30"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>

                <button
                  onClick={handleApproveAndPublish}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve & Publish Case
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STUDENT QUESTIONS INBOX */}
      {tab === "QUESTIONS" && (
        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-teal-400" /> Student Questions Inbox
          </h2>

          {filteredQuestions.length === 0 ? (
            <div className="p-8 text-center bg-slate-900/50 rounded-2xl border border-slate-800 text-slate-400 text-xs">
              {questions.length === 0
                ? "No escalated questions from students yet."
                : `No student questions matched "${searchQuery}".`}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuestions.map((q) => {
                const isAnswered = q.status === "answered" || q.status === "ANSWERED";

                return (
                  <div key={q.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-teal-300">{q.studentName} ({q.studentCollege})</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isAnswered ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                      }`}>
                        {q.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300">
                      <span className="font-semibold text-slate-400">Case:</span> {q.caseTitle}
                    </div>

                    <p className="text-xs font-semibold text-slate-100 bg-slate-950 p-3 rounded-xl border border-slate-800 font-sans">
                      "{q.question}"
                    </p>

                    {q.doctorAnswer ? (
                      <div className="p-3 rounded-xl bg-teal-950/40 border border-teal-500/30 text-xs space-y-1">
                        <span className="font-bold text-teal-300">Your Answer:</span>
                        <p className="text-slate-200">{q.doctorAnswer}</p>
                      </div>
                    ) : answeringQId === q.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={answerInput}
                          onChange={(e) => setAnswerInput(e.target.value)}
                          placeholder="Write your clinical answer for the student..."
                          className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3 border border-slate-800 focus:border-teal-500 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setAnsweringQId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleAnswerSubmit(q.id)}
                            className="px-4 py-1.5 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs"
                          >
                            Send Answer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setAnsweringQId(q.id); setAnswerInput(""); }}
                        className="px-4 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 font-bold text-xs border border-teal-500/30"
                      >
                        Reply to Student
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
