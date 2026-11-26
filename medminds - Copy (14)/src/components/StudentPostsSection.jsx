import React, { useState, useEffect } from "react";
import {
  MessageSquare,
  Image as ImageIcon,
  Plus,
  Send,
  Trash2,
  Edit3,
  X,
  Loader2,
  Clock,
  CornerDownRight,
  Upload,
  CheckCircle2,
  FileText,
  Paperclip,
  BookOpen,
  Lightbulb,
  Download,
  Search,
  Filter,
  GraduationCap
} from "lucide-react";
import { apiService } from "../services/apiService";

export const StudentPostsSection = ({ currentUser, searchQuery: propSearchQuery = "" }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [expandedPostIds, setExpandedPostIds] = useState([]);

  // Form State
  const [postType, setPostType] = useState("STUDY_NOTES"); // STUDY_NOTES, BLOG, CONCEPT, STUDY_IMAGE
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Cardiology");
  const [topicTag, setTopicTag] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentSize, setAttachmentSize] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Comment & Reply State
  const [activeCommentInputPostId, setActiveCommentInputPostId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const [activeReplyInputCommentId, setActiveReplyInputCommentId] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);

  // Filters State
  const [activeTypeFilter, setActiveTypeFilter] = useState("ALL"); // ALL, STUDY_NOTES, BLOG, CONCEPT, STUDY_IMAGE
  const [activeSubjectFilter, setActiveSubjectFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (propSearchQuery) {
      setSearchQuery(propSearchQuery);
    }
  }, [propSearchQuery]);

  const subjects = [
    "All",
    "Cardiology",
    "Orthopedics",
    "Neurology",
    "Anatomy",
    "Physiology",
    "Pharmacology",
    "Clinical Concepts",
    "General"
  ];

  useEffect(() => {
    loadPosts();
  }, []);

  async function loadPosts() {
    try {
      setLoading(true);
      const data = await apiService.getStudentPosts();
      setPosts(data?.posts || []);
    } catch (err) {
      console.error("Error loading student posts:", err);
    } finally {
      setLoading(false);
    }
  }

  const toggleExpandPost = (postId) => {
    setExpandedPostIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImg = file.type.startsWith("image/");

    if (!isPdf && !isImg) {
      setFormError("Only PDF documents and image files (PNG, JPG, WebP) are allowed.");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setFormError("File size must be less than 15 MB.");
      return;
    }

    setFormError("");
    setUploadingFile(true);

    try {
      const res = await apiService.uploadStudentMaterial(file);
      if (res && res.url) {
        if (isPdf) {
          setPdfUrl(res.url);
          setAttachmentName(res.fileName || file.name);
          setAttachmentSize(res.fileSize || "PDF");
          if (postType !== "STUDY_NOTES") setPostType("STUDY_NOTES");
        } else {
          setImageUrl(res.url);
          setAttachmentName(res.fileName || file.name);
          setAttachmentSize(res.fileSize || "Image");
          if (postType !== "STUDY_IMAGE") setPostType("STUDY_IMAGE");
        }
      }
    } catch (err) {
      console.error("File upload error:", err);
      // Fallback local base64 reader if backend upload fails
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target.result;
        const sizeStr = file.size < 1024 * 1024 ? `${Math.round(file.size / 1024)} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
        if (isPdf) {
          setPdfUrl(result);
          setAttachmentName(file.name);
          setAttachmentSize(sizeStr);
        } else {
          setImageUrl(result);
          setAttachmentName(file.name);
          setAttachmentSize(sizeStr);
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingPost(null);
    setPostType("STUDY_NOTES");
    setTitle("");
    setContent("");
    setCategory("Cardiology");
    setTopicTag("");
    setImageUrl("");
    setPdfUrl("");
    setAttachmentName("");
    setAttachmentSize("");
    setFormError("");
    setCreateModalOpen(true);
  };

  const handleOpenEdit = (post) => {
    setEditingPost(post);
    setPostType(post.postType || post.post_type || "STUDY_NOTES");
    setTitle(post.title || "");
    setContent(post.content || "");
    setCategory(post.category || "Cardiology");
    setTopicTag(post.topicTag || post.topic_tag || "");
    setImageUrl(post.imageUrl || "");
    setPdfUrl(post.pdfUrl || post.pdf_url || "");
    setAttachmentName(post.attachmentName || post.attachment_name || "");
    setAttachmentSize(post.attachmentSize || post.attachment_size || "");
    setFormError("");
    setCreateModalOpen(true);
  };

  const handleSubmitPost = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setFormError("Title and description/content are required.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    const payload = {
      title: title.trim(),
      content: content.trim(),
      category: category || "Cardiology",
      postType: postType || "STUDY_NOTES",
      topicTag: topicTag.trim() || "General",
      imageUrl: imageUrl || null,
      pdfUrl: pdfUrl || null,
      attachmentName: attachmentName || (pdfUrl ? "Study_Notes.pdf" : null),
      attachmentSize: attachmentSize || (pdfUrl ? "PDF" : null)
    };

    try {
      if (editingPost) {
        await apiService.updateStudentPost(editingPost.id, payload);
      } else {
        await apiService.createStudentPost(payload);
      }
      setCreateModalOpen(false);
      loadPosts();
    } catch (err) {
      console.error("Save study post error:", err);
      setFormError(err.message || "Failed to publish study material. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm("Are you sure you want to delete this study post?")) return;
    try {
      await apiService.deleteStudentPost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      console.error("Delete study post error:", err);
      alert(err.message || "Failed to delete study post.");
    }
  };

  const handleAddComment = async (postId) => {
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      const res = await apiService.addStudentPostComment(postId, commentText.trim());
      if (res && res.comment) {
        setPosts((prev) =>
          prev.map((p) => {
            if (p.id === postId) {
              const updatedComments = [...(p.comments || []), res.comment];
              return {
                ...p,
                comments: updatedComments,
                commentsCount: updatedComments.length
              };
            }
            return p;
          })
        );
        setCommentText("");
        setActiveCommentInputPostId(null);
      }
    } catch (err) {
      console.error("Add comment error:", err);
      alert(err.message || "Failed to add comment.");
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await apiService.deleteStudentPostComment(commentId);
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id === postId) {
            const updatedComments = p.comments.filter((c) => c.id !== commentId);
            return {
              ...p,
              comments: updatedComments,
              commentsCount: updatedComments.length
            };
          }
          return p;
        })
      );
    } catch (err) {
      console.error("Delete comment error:", err);
      alert(err.message || "Failed to delete comment.");
    }
  };

  const handleAddReply = async (postId, commentId) => {
    if (!replyText.trim() || submittingReply) return;
    setSubmittingReply(true);
    try {
      const res = await apiService.addStudentPostReply(commentId, replyText.trim());
      if (res && res.reply) {
        setPosts((prev) =>
          prev.map((p) => {
            if (p.id === postId) {
              const updatedComments = p.comments.map((c) => {
                if (c.id === commentId) {
                  return {
                    ...c,
                    replies: [...(c.replies || []), res.reply]
                  };
                }
                return c;
              });
              return { ...p, comments: updatedComments };
            }
            return p;
          })
        );
        setReplyText("");
        setActiveReplyInputCommentId(null);
      }
    } catch (err) {
      console.error("Add reply error:", err);
      alert(err.message || "Failed to add reply.");
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleDeleteReply = async (postId, commentId, replyId) => {
    if (!window.confirm("Delete this reply?")) return;
    try {
      await apiService.deleteStudentPostReply(replyId);
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id === postId) {
            const updatedComments = p.comments.map((c) => {
              if (c.id === commentId) {
                return {
                  ...c,
                  replies: c.replies.filter((r) => r.id !== replyId)
                };
              }
              return c;
            });
            return { ...p, comments: updatedComments };
          }
          return p;
        })
      );
    } catch (err) {
      console.error("Delete reply error:", err);
      alert(err.message || "Failed to delete reply.");
    }
  };

  // Filter posts logic
  const filteredPosts = posts.filter((p) => {
    const pType = p.postType || p.post_type || "STUDY_NOTES";
    const matchesType = activeTypeFilter === "ALL" || pType === activeTypeFilter;
    const matchesSubject = activeSubjectFilter === "All" || p.category === activeSubjectFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      p.title?.toLowerCase().includes(q) ||
      p.content?.toLowerCase().includes(q) ||
      (p.topicTag || p.topic_tag || "").toLowerCase().includes(q) ||
      (p.authorName || "").toLowerCase().includes(q);

    return matchesType && matchesSubject && matchesQuery;
  });

  const formatDate = (isoStr) => {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  };

  const getTypeBadge = (type) => {
    switch (type) {
      case "STUDY_NOTES":
        return { label: "STUDY NOTES", icon: FileText, color: "from-blue-500/20 to-indigo-500/20 border-blue-500/40 text-blue-300" };
      case "BLOG":
        return { label: "BLOG / ARTICLE", icon: BookOpen, color: "from-purple-500/20 to-pink-500/20 border-purple-500/40 text-purple-300" };
      case "CONCEPT":
        return { label: "CONCEPT EXPLANATION", icon: Lightbulb, color: "from-amber-500/20 to-yellow-500/20 border-amber-500/40 text-amber-300" };
      case "STUDY_IMAGE":
        return { label: "STUDY IMAGE", icon: ImageIcon, color: "from-teal-500/20 to-emerald-500/20 border-teal-500/40 text-teal-300" };
      default:
        return { label: "STUDY RESOURCE", icon: GraduationCap, color: "from-slate-800 to-slate-900 border-slate-700 text-slate-300" };
    }
  };

  // Structured Content Formatter for Studyable Material
  const renderStudyableContent = (rawText, isExpanded, postId) => {
    if (!rawText) return null;

    // Sanitize joined text (e.g. CareOrthopedic -> Care • Orthopedic)
    let cleanText = rawText
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([a-zA-Z0-9])(\:)([a-zA-Z])/g, "$1: $3")
      .replace(/([\.!?])([A-Z])/g, "$1 $2");

    const shouldTruncate = cleanText.length > 240;
    const textToDisplay = shouldTruncate && !isExpanded ? cleanText.slice(0, 240) + "..." : cleanText;

    // Split text into paragraphs/lines
    const lines = textToDisplay.split(/(?:\r?\n)+/);

    return (
      <div className="space-y-3 bg-slate-950/60 p-4 md:p-5 rounded-xl border border-slate-800/80 text-xs md:text-sm text-slate-200 leading-relaxed">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return null;

          // Check if line is a section heading
          const isHeading = /^(Key Areas|Common Treatments|Overview|Definition|Treatment|Symptoms|Diagnosis|Non-Surgical|Surgical|Note\:|Key Points)/i.test(trimmed);
          const isNote = /^Note\:/i.test(trimmed);

          if (isNote) {
            return (
              <div key={idx} className="p-3.5 rounded-xl bg-teal-950/40 border-l-4 border-teal-500 text-teal-200 text-xs my-2.5 font-medium leading-relaxed">
                💡 <strong>Educational Note:</strong> {trimmed.replace(/^Note\:/i, "").trim()}
              </div>
            );
          }

          if (isHeading) {
            return (
              <div key={idx} className="font-extrabold text-teal-400 text-xs uppercase tracking-wider pt-2 border-t border-slate-800/80 mt-3 flex items-center gap-1.5">
                <span>📌</span> <span>{trimmed}</span>
              </div>
            );
          }

          // Check if key-value bullet pair
          if (trimmed.includes(":") && trimmed.length < 140 && !trimmed.endsWith(".")) {
            const colonIdx = trimmed.indexOf(":");
            const keyPart = trimmed.slice(0, colonIdx);
            const valPart = trimmed.slice(colonIdx + 1);

            return (
              <div key={idx} className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-900/80 border border-slate-800/80 my-1.5 text-xs">
                <span className="text-teal-400 font-bold shrink-0">• {keyPart.trim()}:</span>
                <span className="text-slate-300">{valPart.trim()}</span>
              </div>
            );
          }

          return (
            <p key={idx} className="text-slate-300 leading-relaxed font-medium">
              {trimmed}
            </p>
          );
        })}

        {shouldTruncate && (
          <div className="pt-2">
            <button
              onClick={() => toggleExpandPost(postId)}
              className="px-3.5 py-1.5 rounded-lg bg-teal-950/80 border border-teal-500/40 text-teal-300 hover:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
            >
              {isExpanded ? "Show Less ↑" : "Read Full Study Material →"}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="p-6 md:p-8 rounded-2xl bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border border-teal-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold">
            <GraduationCap className="w-3.5 h-3.5" /> Medical Peer Learning & Resources
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight">
            Student Study Materials & Notes
          </h1>
          <p className="text-xs md:text-sm text-slate-400 max-w-2xl leading-relaxed">
            Share notes, concepts, blogs and useful study resources with fellow medical students and juniors.
          </p>
        </div>

        {currentUser?.role === "STUDENT" && (
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-teal-500/20 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create Study Post</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar & Search */}
      <div className="space-y-4 bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-lg">
        {/* Row 1: Post Type Tabs */}
        <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1">
          <div className="flex items-center gap-2">
            {[
              { id: "ALL", label: "All Resources", icon: Filter },
              { id: "STUDY_NOTES", label: "📄 Study Notes", icon: FileText },
              { id: "BLOG", label: "📝 Blogs & Articles", icon: BookOpen },
              { id: "CONCEPT", label: "💡 Concepts", icon: Lightbulb },
              { id: "STUDY_IMAGE", label: "🖼️ Study Images", icon: ImageIcon }
            ].map((tab) => {
              const isActive = activeTypeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTypeFilter(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? "bg-gradient-to-r from-teal-500 to-emerald-600 text-slate-950 shadow-md shadow-teal-500/20"
                      : "bg-slate-950 text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-1 rounded-full bg-slate-950 border border-teal-500/40 text-teal-300 font-extrabold text-xs shrink-0 flex items-center gap-1.5 shadow-sm">
            <span>Found</span>
            <span className="text-white font-black">{filteredPosts.length}</span>
            <span>materials</span>
          </div>
        </div>

        {/* Row 2: Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by topic tag (e.g. ECG, Stroke, Ortho), title, or author..."
            className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-9 pr-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500"
          />
        </div>

        {/* Row 3: Subject Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/60">
          <span className="text-xs font-bold text-slate-400 shrink-0 mr-1">Filter by Subject:</span>
          {subjects.map((sub) => {
            const isActive = activeSubjectFilter === sub;
            return (
              <button
                key={sub}
                onClick={() => setActiveSubjectFilter(sub)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-teal-950 text-teal-300 border border-teal-500/60 shadow-sm"
                    : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700"
                }`}
              >
                {sub}
              </button>
            );
          })}
        </div>
      </div>

      {/* Posts List / Grid */}
      {loading ? (
        <div className="p-16 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
          <Loader2 className="w-10 h-10 text-teal-400 mx-auto animate-spin" />
          <h3 className="text-base font-bold text-slate-200">Retrieving Study Materials from Database...</h3>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
          <GraduationCap className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-200">No Study Materials Found</h3>
          <p className="text-xs text-slate-400">No study notes or concepts match your active filters.</p>
          {currentUser?.role === "STUDENT" && (
            <button
              onClick={handleOpenCreate}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs shadow-md"
            >
              <Plus className="w-4 h-4" /> Share First Study Post
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredPosts.map((post) => {
            const isAuthor = currentUser?.id === post.studentId || currentUser?.id === post.student_id;
            const pType = post.postType || post.post_type || "STUDY_NOTES";
            const badge = getTypeBadge(pType);
            const BadgeIcon = badge.icon;
            const topic = post.topicTag || post.topic_tag || "General";
            const pdf = post.pdfUrl || post.pdf_url;
            const attachName = post.attachmentName || post.attachment_name || (pdf ? "Study_Notes.pdf" : "");
            const attachSize = post.attachmentSize || post.attachment_size || "PDF Material";
            const isExpanded = expandedPostIds.includes(post.id);

            return (
              <div
                key={post.id}
                className="rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 p-6 space-y-4 shadow-xl transition-all"
              >
                {/* Header: Academic Type Badge */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold border bg-gradient-to-r ${badge.color}`}>
                      <BadgeIcon className="w-3.5 h-3.5" />
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  {/* Edit / Delete for Post Owner */}
                  {isAuthor && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(post)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-300 hover:bg-slate-800 transition-all text-xs flex items-center gap-1"
                        title="Edit Study Material"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => handleDeletePost(post.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-all text-xs flex items-center gap-1"
                        title="Delete Post"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </div>

                {/* Title */}
                <h2 className="text-lg md:text-xl font-extrabold text-slate-100 leading-snug tracking-tight">
                  {post.title}
                </h2>

                {/* Topic Line: Cardiology → ECG Basics */}
                <div className="text-xs text-teal-400 font-semibold flex items-center gap-1.5">
                  <span className="text-slate-400 font-bold">Topic:</span>
                  <span className="text-slate-200">{post.category || "General"}</span>
                  {topic && topic !== "General" && (
                    <>
                      <span className="text-slate-500">→</span>
                      <span className="text-teal-300 font-bold">{topic}</span>
                    </>
                  )}
                </div>

                {/* Short Description Preview / Formatted Educational Content */}
                {renderStudyableContent(post.content, isExpanded, post.id)}

                {/* Optional Study Image Thumbnail */}
                {post.imageUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 max-h-80">
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      className="w-full h-full object-contain max-h-80"
                    />
                  </div>
                )}

                {/* Author Info Line */}
                <div className="flex items-center gap-2.5 text-xs text-slate-400 border-t border-b border-slate-800/60 py-3">
                  <img
                    src={post.authorPhoto || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80"}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover border border-slate-700"
                  />
                  <div>
                    <span className="font-bold text-slate-200">{post.authorName || "Medical Student"}</span>
                    <span> • {post.authorCollege || "Medical College"} • {formatDate(post.createdAt)}</span>
                  </div>
                </div>

                {/* Attachment: ONLY Download Button (No View Material button) */}
                {pdf && (
                  <div className="p-4 rounded-xl bg-slate-950 border border-teal-500/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 truncate">
                      <div className="p-2.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 shrink-0">
                        <Paperclip className="w-5 h-5" />
                      </div>
                      <div className="truncate">
                        <div className="font-bold text-slate-200 text-xs truncate">📎 {attachName}</div>
                        <div className="text-[10px] text-slate-400">{attachSize} • PDF Study Material</div>
                      </div>
                    </div>

                    <a
                      href={pdf}
                      download={attachName}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-md"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  </div>
                )}

                {/* Comments & Replies Footer */}
                <div className="pt-2 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <button
                      onClick={() =>
                        setActiveCommentInputPostId(
                          activeCommentInputPostId === post.id ? null : post.id
                        )
                      }
                      className="flex items-center gap-1.5 text-teal-400 hover:text-teal-300 font-bold text-xs"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>
                        {post.commentsCount || 0} {post.commentsCount === 1 ? "Comment" : "Comments"}
                      </span>
                    </button>
                  </div>

                  {/* Comments List */}
                  <div className="space-y-3">
                    {post.comments && post.comments.map((comment) => (
                      <div key={comment.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <img
                              src={comment.userPhoto || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80"}
                              alt=""
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span className="font-semibold text-slate-200">{comment.userName}</span>
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                              {comment.userRole === "DOCTOR" ? "Doctor" : "Student"}
                            </span>
                            <span className="text-[10px] text-slate-500">{formatDate(comment.createdAt)}</span>
                          </div>

                          {currentUser?.id === comment.userId && (
                            <button
                              onClick={() => handleDeleteComment(post.id, comment.id)}
                              className="text-slate-500 hover:text-rose-400 text-xs"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <p className="text-slate-300 leading-relaxed pl-7">{comment.content}</p>

                        {/* Reply Button */}
                        <div className="pl-7 pt-1 flex items-center gap-2">
                          <button
                            onClick={() =>
                              setActiveReplyInputCommentId(
                                activeReplyInputCommentId === comment.id ? null : comment.id
                              )
                            }
                            className="text-[11px] font-semibold text-slate-400 hover:text-teal-300 flex items-center gap-1"
                          >
                            <CornerDownRight className="w-3 h-3" /> Reply
                          </button>
                        </div>

                        {/* Nested Replies */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="ml-7 mt-2 space-y-2 border-l-2 border-slate-800 pl-3">
                            {comment.replies.map((reply) => (
                              <div key={reply.id} className="space-y-1 text-xs py-1">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={reply.userPhoto || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80"}
                                      alt=""
                                      className="w-4 h-4 rounded-full object-cover"
                                    />
                                    <span className="font-semibold text-slate-200 text-[11px]">{reply.userName}</span>
                                    <span className="text-[9px] text-slate-500">{formatDate(reply.createdAt)}</span>
                                  </div>
                                  {currentUser?.id === reply.userId && (
                                    <button
                                      onClick={() => handleDeleteReply(post.id, comment.id, reply.id)}
                                      className="text-slate-500 hover:text-rose-400 text-[10px]"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <p className="text-slate-300 text-[11px] pl-6">{reply.content}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Reply Input */}
                        {activeReplyInputCommentId === comment.id && (
                          <div className="ml-7 mt-2 flex items-center gap-2">
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Write a reply..."
                              onKeyDown={(e) => e.key === "Enter" && handleAddReply(post.id, comment.id)}
                              className="flex-1 bg-slate-900 text-slate-100 text-xs rounded-xl px-3 py-1.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                            />
                            <button
                              onClick={() => handleAddReply(post.id, comment.id)}
                              disabled={!replyText.trim() || submittingReply}
                              className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs disabled:opacity-50"
                            >
                              Reply
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Add Comment Input */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={activeCommentInputPostId === post.id ? commentText : ""}
                        onChange={(e) => {
                          setActiveCommentInputPostId(post.id);
                          setCommentText(e.target.value);
                        }}
                        onKeyDown={(e) => e.key === "Enter" && handleAddComment(post.id)}
                        placeholder="Discuss or ask a question about this study material..."
                        className="flex-1 bg-slate-950 text-slate-100 text-xs rounded-xl px-4 py-2 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500"
                      />
                      <button
                        onClick={() => handleAddComment(post.id)}
                        disabled={
                          activeCommentInputPostId !== post.id ||
                          !commentText.trim() ||
                          submittingComment
                        }
                        className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs disabled:opacity-50 cursor-pointer flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Comment</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Post Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-2xl bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-teal-300 font-bold text-sm">
                <GraduationCap className="w-5 h-5" />
                <span>{editingPost ? "Edit Study Material" : "Upload Study Material / Create Post"}</span>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPost} className="p-6 space-y-4 overflow-y-auto flex-1">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
                  {formError}
                </div>
              )}

              {/* Select Post Type */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-200">Select Material / Post Type *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "STUDY_NOTES", label: "📄 Study Notes", desc: "PDF or text notes" },
                    { id: "BLOG", label: "📝 Blog Article", desc: "Clinical guide/article" },
                    { id: "CONCEPT", label: "💡 Concept", desc: "Topic explanation" },
                    { id: "STUDY_IMAGE", label: "🖼️ Study Image", desc: "Diagram / Anatomy" }
                  ].map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setPostType(t.id)}
                      className={`p-3 rounded-xl text-left border transition-all ${
                        postType === t.id
                          ? "bg-teal-950/80 border-teal-500 text-teal-200 shadow-md"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <div className="font-bold text-xs">{t.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., ECG Interpretation — Basic Notes for Juniors"
                  required
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              {/* Subject & Topic Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Subject / Specialty</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  >
                    {subjects.filter((s) => s !== "All").map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Concept / Topic Tag</label>
                  <input
                    type="text"
                    value={topicTag}
                    onChange={(e) => setTopicTag(e.target.value)}
                    placeholder="e.g., ECG Basics, Stroke, Myocardial Infarction"
                    className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Description / Content */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Content / Explanation / Note Summary *</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  placeholder="Write clear educational explanations, study points, key takeaways, or article content..."
                  required
                  className="w-full bg-slate-950 text-slate-100 text-xs rounded-xl p-3.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>

              {/* File Attachment Upload (PDF or Image) */}
              <div className="space-y-2 p-4 rounded-xl bg-slate-950 border border-slate-800">
                <label className="text-xs font-bold text-slate-200 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-teal-400" />
                    <span>Upload Study PDF or Image Material</span>
                  </span>
                  <span className="text-[10px] text-slate-500">PDF, PNG, JPG (Max 15MB)</span>
                </label>

                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 border border-dashed border-slate-700 hover:border-teal-500 cursor-pointer text-xs text-slate-300 transition-all">
                    {uploadingFile ? (
                      <Loader2 className="w-4 h-4 text-teal-400 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4 text-teal-400" />
                    )}
                    <span>{uploadingFile ? "Uploading File..." : "Choose PDF / Image File"}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                      disabled={uploadingFile}
                    />
                  </label>
                </div>

                {/* Uploaded PDF Indicator */}
                {pdfUrl && (
                  <div className="p-2.5 rounded-lg bg-teal-950/60 border border-teal-500/30 flex items-center justify-between text-xs text-teal-300">
                    <span className="flex items-center gap-1.5 truncate">
                      📎 <strong>{attachmentName || "Uploaded_Notes.pdf"}</strong> ({attachmentSize})
                    </span>
                    <button
                      type="button"
                      onClick={() => { setPdfUrl(""); setAttachmentName(""); setAttachmentSize(""); }}
                      className="text-slate-400 hover:text-white shrink-0 ml-2"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Uploaded Image Indicator */}
                {imageUrl && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-300">
                    <span className="flex items-center gap-1.5 truncate">
                      🖼️ <strong>{attachmentName || "Uploaded_Image.png"}</strong> ({attachmentSize})
                    </span>
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      className="text-slate-400 hover:text-white shrink-0 ml-2"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingFile}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{editingPost ? "Update Study Material" : "Publish Study Material"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
