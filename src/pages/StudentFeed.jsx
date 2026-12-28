import React, { useState, useEffect } from "react";
import { BookOpen, Search, Filter, Sparkles, Clock, ArrowRight, Bookmark, ShieldCheck, Heart, Eye, FileText } from "lucide-react";
import { apiService } from "../services/apiService";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { StudentPostsSection } from "../components/StudentPostsSection";

export const StudentFeed = ({ currentUser, onSelectCase, searchQuery = "", initialFeedMode = "CASES" }) => {
  const [feedMode, setFeedMode] = useState(initialFeedMode);
  const [activeSpecialty, setActiveSpecialty] = useState("All");
  const [savedCaseIds, setSavedCaseIds] = useState([]);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFeedMode(initialFeedMode);
  }, [initialFeedMode]);

  useEffect(() => {
    async function loadFeed() {
      try {
        setLoading(true);
        const [casesData, savedIds] = await Promise.all([
          apiService.getCases({ status: "PUBLISHED" }),
          apiService.getSavedCaseIds().catch(() => [])
        ]);
        setCases(casesData || []);
        setSavedCaseIds(savedIds || []);
      } catch (err) {
        console.error("Error loading student feed:", err);
      } finally {
        setLoading(false);
      }
    }
    loadFeed();
  }, []);

  const specialties = ["All", "Cardiology", "Orthopedics", "Neurology"];

  const filteredCases = cases.filter((c) => {
    const matchesSaved = feedMode !== "SAVED" || savedCaseIds.includes(c.id);
    const matchesSpecialty = activeSpecialty === "All" || c.specialty === activeSpecialty;
    const matchesQuery =
      !searchQuery ||
      c.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.diagnosis?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.doctorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.specialty?.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesSaved && matchesSpecialty && matchesQuery;
  });

  const handleToggleSave = async (e, caseId) => {
    e.stopPropagation();
    try {
      const res = await apiService.toggleSaveCase(caseId);
      if (res && res.savedCaseIds) {
        setSavedCaseIds(res.savedCaseIds);
      } else {
        setSavedCaseIds((prev) =>
          prev.includes(caseId) ? prev.filter((id) => id !== caseId) : [...prev, caseId]
        );
      }
    } catch (err) {
      console.error("Error toggling save:", err);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Mode Switcher Tabs */}
      <div className="flex border-b border-slate-800 text-xs font-bold gap-4 sm:gap-6 overflow-x-auto pb-1 no-scrollbar whitespace-nowrap">
        <button
          onClick={() => setFeedMode("CASES")}
          className={`pb-3 flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            feedMode === "CASES" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <BookOpen className="w-4 h-4" /> Doctor Clinical Cases ({cases.length})
        </button>
        <button
          onClick={() => setFeedMode("STUDENT_POSTS")}
          className={`pb-3 flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            feedMode === "STUDENT_POSTS" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileText className="w-4 h-4" /> Student Study Materials & Notes
        </button>
        <button
          onClick={() => setFeedMode("SAVED")}
          className={`pb-3 flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            feedMode === "SAVED" ? "text-teal-400 border-b-2 border-teal-500 font-extrabold" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Bookmark className="w-4 h-4" /> Saved Bookmarks ({savedCaseIds.length})
        </button>
      </div>

      {feedMode === "STUDENT_POSTS" ? (
        <StudentPostsSection currentUser={currentUser} />
      ) : (
        <div className="space-y-8">
          {/* Feed Banner */}
          <div className="p-6 md:p-8 rounded-2xl bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border border-teal-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                {feedMode === "SAVED" ? "Your Bookmarked Clinical Cases" : "Medical Student Learning Feed"}
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight">
                {feedMode === "SAVED" ? "Saved Bookmarked Cases" : "Real Clinical Cases, Doctor-Verified"}
              </h1>
              <p className="text-xs md:text-sm text-slate-400 max-w-2xl leading-relaxed">
                {feedMode === "SAVED"
                  ? "Access your saved doctor-verified clinical cases and study materials anytime."
                  : "Explore authentic, anonymized clinical case scenarios contributed by practicing physicians. Learn clinical decision-making with AI grounding and direct doctor escalation."}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs">
                <div className="font-extrabold text-teal-400 text-lg">
                  {feedMode === "SAVED" ? savedCaseIds.length : cases.length}
                </div>
                <div className="text-[11px] text-slate-400">
                  {feedMode === "SAVED" ? "Saved Cases" : "Published Cases"}
                </div>
              </div>
            </div>
          </div>

          {/* Specialty Filter Tabs */}
          <div className="flex items-center justify-between gap-4 overflow-x-auto pb-2">
            <div className="flex items-center gap-2">
              {specialties.map((spec) => {
                const isActive = activeSpecialty === spec;
                return (
                  <button
                    key={spec}
                    onClick={() => setActiveSpecialty(spec)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? "bg-gradient-to-r from-teal-500 to-emerald-600 text-slate-950 shadow-md shadow-teal-500/20"
                        : "bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-400 hidden sm:block">
              Showing <span className="text-slate-100 font-bold">{filteredCases.length}</span> cases
            </div>
          </div>

          {/* Case Feed Grid */}
          {loading ? (
            <div className="p-16 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
              <Sparkles className="w-10 h-10 text-teal-400 mx-auto animate-spin" />
              <h3 className="text-base font-bold text-slate-200">Retrieving Cases from PostgreSQL...</h3>
              <p className="text-xs text-slate-400">Loading doctor-verified clinical cases.</p>
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
              <BookOpen className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-base font-bold text-slate-200">
                {feedMode === "SAVED" ? "No Saved Bookmarks Yet" : "No Cases Found"}
              </h3>
              <p className="text-xs text-slate-400">
                {feedMode === "SAVED"
                  ? "Click the bookmark icon on any clinical case card to save it here for quick reference."
                  : "No published clinical cases match your active filters."}
              </p>
              {feedMode === "SAVED" && (
                <button
                  onClick={() => setFeedMode("CASES")}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs"
                >
                  <BookOpen className="w-4 h-4" /> Browse All Clinical Cases
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCases.map((c) => {
                const isSaved = savedCaseIds.includes(c.id);

                return (
                  <div
                    key={c.id}
                    onClick={() => onSelectCase(c)}
                    className="group relative rounded-2xl bg-slate-900 border border-slate-800 hover:border-teal-500/50 p-5 space-y-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-teal-500/10 cursor-pointer flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      {/* Top Bar: Specialty & Demo Label & Save */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-950 text-teal-300 border border-teal-500/30 text-[10px] font-bold">
                          {c.specialty}
                        </span>

                        <div className="flex items-center gap-2">
                          {c.isDemo && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-blue-950 text-blue-300 border border-blue-500/30">
                              Demo / Synthetic Case
                            </span>
                          )}
                          <button
                            onClick={(e) => handleToggleSave(e, c.id)}
                            className={`p-1.5 rounded-lg border transition-all ${
                              isSaved
                                ? "bg-amber-950 text-amber-400 border-amber-500/40"
                                : "bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300"
                            }`}
                            title={isSaved ? "Saved to bookmarks" : "Save case"}
                          >
                            <Bookmark className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="text-base font-bold text-slate-100 group-hover:text-teal-300 transition-colors leading-snug line-clamp-2">
                        {c.title}
                      </h3>

                      {/* Doctor Info */}
                      <div className="flex items-center gap-2.5 pt-1">
                        <img
                          src={c.doctorPhoto || "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80"}
                          alt=""
                          className="w-7 h-7 rounded-full object-cover border border-slate-700"
                        />
                        <div className="text-xs">
                          <div className="font-semibold text-slate-200 flex items-center gap-1">
                            {c.doctorName}
                            {c.doctorVerificationStatus === "VERIFIED" ? (
                              <VerifiedBadge size="sm" showText={false} />
                            ) : (
                              <span className="text-[10px] text-amber-400 font-semibold">(Pending)</span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">{c.doctorSpecialty}</div>
                        </div>
                      </div>

                      {/* Teaser */}
                      <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                        {c.patientPresentation}
                      </p>
                    </div>

                    {/* Footer stats & Action */}
                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> {c.viewsCount || 42}
                        </span>
                        <span className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-500" /> {c.likesCount || 12}
                        </span>
                      </div>

                      <span className="text-teal-400 font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform text-xs">
                        Explore Case <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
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
