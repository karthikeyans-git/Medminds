import React, { useState, useEffect } from "react";
import { MessageSquare, Send, Edit2, Trash2, Reply, CheckCircle2, CornerDownRight, X, Clock } from "lucide-react";
import { apiService } from "../services/apiService";
import { VerifiedBadge } from "./VerifiedBadge";

export const CommentsSection = ({ caseId, currentUser }) => {
  const [commentList, setCommentList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCommentText, setNewCommentText] = useState("");

  // Edit states
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");

  // Reply states
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState("");

  const refreshComments = async () => {
    if (!caseId) return;
    try {
      const data = await apiService.getComments(caseId);
      setCommentList(data || []);
    } catch (err) {
      console.error("Failed to load comments:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshComments();
  }, [caseId]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !currentUser) return;

    try {
      await apiService.addComment({
        caseId,
        content: newCommentText.trim()
      });
      setNewCommentText("");
      await refreshComments();
    } catch (err) {
      console.error("Failed to add comment:", err);
      alert("Failed to post comment to PostgreSQL database: " + err.message);
    }
  };

  const handleStartEdit = (id, currentContent) => {
    setEditingId(id);
    setEditText(currentContent);
    setReplyingToId(null);
  };

  const handleSaveEdit = async (id) => {
    if (!editText.trim()) return;
    try {
      await apiService.editComment(id, editText.trim());
      setEditingId(null);
      setEditText("");
      await refreshComments();
    } catch (err) {
      console.error("Failed to edit comment:", err);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this comment?")) {
      try {
        await apiService.deleteComment(id);
        await refreshComments();
      } catch (err) {
        console.error("Failed to delete comment:", err);
      }
    }
  };

  const handleAddReply = async (targetCommentId) => {
    if (!replyText.trim() || !currentUser) return;

    try {
      await apiService.addReply(targetCommentId, replyText.trim());
      setReplyingToId(null);
      setReplyText("");
      await refreshComments();
    } catch (err) {
      console.error("Failed to add reply:", err);
    }
  };

  return (
    <div className="my-8 rounded-3xl bg-slate-900 border border-slate-800 p-6 md:p-8 space-y-6 shadow-xl">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-teal-400" /> Case Discussion & Comments ({commentList.length})
        </h3>
        <span className="text-xs text-slate-400">
          Medical Student & Physician Learning Network
        </span>
      </div>

      {/* Add Top-Level Comment Form */}
      {currentUser ? (
        <form onSubmit={handleAddComment} className="space-y-3">
          <div className="flex items-start gap-3">
            <img
              src={currentUser.profilePhoto}
              alt={currentUser.name}
              className="w-9 h-9 rounded-full object-cover border border-teal-500/30 shrink-0 mt-0.5"
            />
            <div className="flex-1 space-y-2">
              <textarea
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                rows={3}
                required
                placeholder="Share your clinical thoughts, questions, or diagnostic observations..."
                className="w-full bg-slate-950 text-slate-100 text-xs rounded-2xl p-3.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!newCommentText.trim()}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    newCommentText.trim()
                      ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
                      : "bg-slate-800 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  <span>Post Comment</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 text-center">
          Please log in to participate in the case discussion.
        </div>
      )}

      {/* Comment List */}
      <div className="space-y-6 pt-2">
        {commentList.length === 0 ? (
          <div className="p-8 text-center bg-slate-950/40 rounded-2xl border border-slate-800 text-slate-500 text-xs">
            No comments on this clinical case yet. Be the first to start the educational discussion!
          </div>
        ) : (
          commentList.map((comment) => {
            const isOwner = currentUser?.id === comment.userId;

            return (
              <div key={comment.id} className="space-y-3">
                
                {/* Level 1: Main Comment */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  
                  {/* Author Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={comment.userPhoto || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80"}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover border border-slate-700"
                      />
                      <div>
                        <div className="font-bold text-xs text-slate-200 flex items-center gap-1.5">
                          {comment.userName}
                          {comment.userRole === "DOCTOR" ? (
                            <VerifiedBadge size="sm" isVerified={true} />
                          ) : (
                            <span className="text-[10px] bg-blue-950 text-blue-300 border border-blue-500/30 px-1.5 py-0.2 rounded font-semibold">
                              Student
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">{comment.userSubtitle}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span>{new Date(comment.createdAt).toLocaleDateString()}</span>
                      {isOwner && (
                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => handleStartEdit(comment.id, comment.content)}
                            className="p-1 text-slate-400 hover:text-teal-300"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(comment.id)}
                            className="p-1 text-slate-400 hover:text-rose-400"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Comment Content or Edit Box */}
                  {editingId === comment.id ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={2}
                        className="w-full bg-slate-900 text-slate-100 text-xs rounded-xl p-2.5 border border-teal-500/40 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveEdit(comment.id)}
                          className="px-3 py-1 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-300 leading-relaxed pl-10">
                      {comment.content}
                    </p>
                  )}

                  {/* Reply Action */}
                  <div className="pl-10 pt-1 flex items-center justify-between text-xs">
                    <button
                      onClick={() => {
                        setReplyingToId(replyingToId === comment.id ? null : comment.id);
                        setReplyText("");
                        setEditingId(null);
                      }}
                      className="text-teal-400 hover:text-teal-300 font-semibold text-[11px] flex items-center gap-1"
                    >
                      <Reply className="w-3 h-3" /> Reply
                    </button>
                  </div>
                </div>

                {/* Level 1 Reply Input Box */}
                {replyingToId === comment.id && (
                  <div className="ml-8 p-3 rounded-xl bg-slate-950 border border-teal-500/30 space-y-2 animate-fadeIn">
                    <div className="flex items-center gap-2 text-[11px] text-teal-300 font-semibold">
                      <CornerDownRight className="w-3.5 h-3.5" /> Replying to {comment.userName}
                    </div>
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      rows={2}
                      placeholder="Write a reply..."
                      className="w-full bg-slate-900 text-slate-100 text-xs rounded-xl p-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setReplyingToId(null)}
                        className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleAddReply(comment.id)}
                        disabled={!replyText.trim()}
                        className="px-3 py-1 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs"
                      >
                        Post Reply
                      </button>
                    </div>
                  </div>
                )}

                {/* Level 2: Threaded Replies (Max 2 levels deep) */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="ml-8 space-y-2 border-l-2 border-slate-800 pl-4">
                    {comment.replies.map((reply) => {
                      const isReplyOwner = currentUser?.id === reply.userId;

                      return (
                        <div key={reply.id} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <img
                                src={reply.userPhoto || "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80"}
                                alt=""
                                className="w-6 h-6 rounded-full object-cover border border-slate-700"
                              />
                              <div className="font-bold text-xs text-slate-200 flex items-center gap-1.5">
                                {reply.userName}
                                {reply.userRole === "DOCTOR" ? (
                                  <VerifiedBadge size="sm" isVerified={true} />
                                ) : (
                                  <span className="text-[9px] bg-blue-950 text-blue-300 border border-blue-500/30 px-1 py-0.2 rounded font-semibold">
                                    Student
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 text-[10px] text-slate-500">
                              <span>{new Date(reply.createdAt).toLocaleDateString()}</span>
                              {isReplyOwner && (
                                <div className="flex items-center gap-1 ml-1">
                                  <button
                                    onClick={() => handleStartEdit(reply.id, reply.content)}
                                    className="p-1 text-slate-400 hover:text-teal-300"
                                    title="Edit"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(reply.id)}
                                    className="p-1 text-slate-400 hover:text-rose-400"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {editingId === reply.id ? (
                            <div className="space-y-2 pt-1">
                              <textarea
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                rows={2}
                                className="w-full bg-slate-900 text-slate-100 text-xs rounded-xl p-2 border border-teal-500/40 focus:outline-none"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => handleSaveEdit(reply.id)}
                                  className="px-2.5 py-1 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-300 leading-relaxed pl-8">
                              {reply.content}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
