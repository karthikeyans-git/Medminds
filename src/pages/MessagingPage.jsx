import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MessageSquare, Search, Send, User, ShieldAlert, AlertTriangle, Ban, CheckCircle2, Loader2 } from "lucide-react";
import { apiService } from "../services/apiService";
import { toggleBlockUser, getBlockedUsers } from "../services/storageService";
import { VerifiedBadge } from "../components/VerifiedBadge";

export const MessagingPage = ({ currentUser }) => {
  const location = useLocation();
  const [users, setUsers] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [searchUserQuery, setSearchUserQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [blockedUsers, setBlockedUsers] = useState(getBlockedUsers());
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMessagingData = async () => {
    try {
      setLoading(true);
      const [usersData, messagesData] = await Promise.all([
        apiService.getUsers(),
        apiService.getMessages()
      ]);
      const otherUsers = (usersData || []).filter(
        (u) => String(u.id) !== String(currentUser?.id)
      );
      setUsers(otherUsers);
      setMessages(messagesData || []);

      // Check if target user passed via state or URL search query
      const targetId = location?.state?.userId || new URLSearchParams(location?.search).get("userId");
      if (targetId && otherUsers.length > 0) {
        const found = otherUsers.find((u) => String(u.id) === String(targetId));
        if (found) {
          setActivePartner(found);
          return;
        }
      }

      if (otherUsers.length > 0) {
        setActivePartner((prev) => {
          if (prev && otherUsers.some((u) => String(u.id) === String(prev.id))) {
            return prev;
          }
          return otherUsers[0];
        });
      }
    } catch (err) {
      console.error("Failed to load messaging data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessagingData();
  }, [currentUser]);

  useEffect(() => {
    if (users.length > 0 && !activePartner) {
      setActivePartner(users[0]);
    }
  }, [users, activePartner]);

  // Filter messages for active conversation safely comparing ID strings
  const activeConversationMessages = messages.filter((m) => {
    if (!currentUser || !activePartner) return false;
    const sId = String(m.senderId || m.sender_id || "");
    const rId = String(m.receiverId || m.receiver_id || "");
    const cId = String(currentUser.id || "");
    const pId = String(activePartner.id || "");

    // Standard matching: sender is currentUser and receiver is activePartner, or vice-versa
    if ((sId === cId && rId === pId) || (sId === pId && rId === cId)) {
      return true;
    }

    // Fallback: if receiver_id is empty or null, check if sender is activePartner or currentUser
    if (!rId || rId === "null" || rId === "undefined") {
      if (sId === pId) return true;
      if (sId === cId && messages.length === 1) return true;
    }

    return false;
  });

  const filteredUsers = users.filter(
    (u) =>
      !searchUserQuery ||
      u.name?.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.role?.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      (u.specialty || "").toLowerCase().includes(searchUserQuery.toLowerCase())
  );

  const isPartnerBlocked = activePartner ? blockedUsers.includes(activePartner.id) : false;

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageInput.trim() || !activePartner || !currentUser || isPartnerBlocked) return;

    try {
      const sent = await apiService.sendMessage({
        receiverId: activePartner.id,
        content: messageInput.trim()
      });
      setMessageInput("");
      setMessages((prev) => [...prev, sent]);
    } catch (err) {
      console.error("Failed to send message:", err);
      alert("Failed to send message: " + err.message);
    }
  };

  const handleToggleBlock = () => {
    if (!activePartner) return;
    const updated = toggleBlockUser(activePartner.id);
    setBlockedUsers(updated);
  };

  const handleReportUser = async () => {
    if (!activePartner || !currentUser) return;
    const reason = window.prompt(`Report user ${activePartner.name} to Admin. Enter reason:`);
    if (reason) {
      try {
        await apiService.addReport({
          reportedUserId: activePartner.id,
          reason,
          description: `User reported: ${activePartner.name} (${activePartner.email})`
        });
        alert("User report submitted to PostgreSQL database.");
      } catch (err) {
        console.error("Failed to report user:", err);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fadeIn">
      <div className="rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-3 h-[600px] sm:h-[650px]">
        
        {/* Left Panel: User Conversations List */}
        <div className="border-r border-slate-800 bg-slate-950/60 flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-slate-800 space-y-3 shrink-0">
            <h2 className="font-bold text-sm text-slate-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-teal-400" /> Direct Messaging
            </h2>

            {/* Search User */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchUserQuery}
                onChange={(e) => setSearchUserQuery(e.target.value)}
                placeholder="Search registered doctors or students..."
                className="w-full bg-slate-900 text-slate-100 text-xs rounded-xl pl-8 pr-3 py-2 border border-slate-800 focus:outline-none"
              />
            </div>
          </div>

          {/* User List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
            {filteredUsers.map((u) => {
              const isActive = String(u.id) === String(activePartner?.id);
              const isBlocked = blockedUsers.includes(u.id);

              return (
                <button
                  key={u.id}
                  onClick={() => setActivePartner(u)}
                  className={`w-full text-left p-3 rounded-2xl transition-all flex items-center justify-between cursor-pointer ${
                    isActive
                      ? "bg-teal-950/80 border border-teal-500/40 font-semibold"
                      : "hover:bg-slate-900 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={u.profilePhoto} alt="" className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-slate-100 flex items-center gap-1 truncate">
                        {u.name}
                        {u.role === "DOCTOR" && u.verificationStatus === "VERIFIED" && <VerifiedBadge size="sm" showText={false} />}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {u.role === "DOCTOR" ? `${u.specialty || 'General Practice'}` : `${u.college?.split(',')[0] || 'Medical Student'}`}
                      </div>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold shrink-0 ml-1 ${
                    isBlocked ? "bg-rose-950 text-rose-300" : u.role === "DOCTOR" ? "bg-teal-500/20 text-teal-300" : "bg-blue-500/20 text-blue-300"
                  }`}>
                    {isBlocked ? "Blocked" : u.role}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Active Chat Room */}
        <div className="md:col-span-2 flex flex-col h-full overflow-hidden bg-slate-900">
          {activePartner ? (
            <>
              {/* Partner Top Bar */}
              <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={activePartner.profilePhoto} alt="" className="w-10 h-10 rounded-full object-cover border border-teal-500/30 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5 truncate">
                      {activePartner.name}
                      {activePartner.role === "DOCTOR" && activePartner.verificationStatus === "VERIFIED" && <VerifiedBadge size="sm" />}
                    </h3>
                    <p className="text-[11px] text-teal-400 truncate">
                      {activePartner.role === "DOCTOR" 
                        ? `${activePartner.specialty || 'General'} • ${activePartner.registrationAuthority || 'Medical Council'}` 
                        : `${activePartner.college || 'Medical Student'}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleReportUser}
                    className="p-2 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition-all text-xs flex items-center gap-1 cursor-pointer"
                    title="Report User to Admin"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span className="hidden sm:inline">Report</span>
                  </button>

                  <button
                    onClick={handleToggleBlock}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      isPartnerBlocked
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-500/30"
                        : "bg-rose-950 text-rose-300 border border-rose-500/30"
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isPartnerBlocked ? "Unblock" : "Block"}</span>
                  </button>
                </div>
              </div>

              {/* Chat Message History */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto min-h-0">
                {activeConversationMessages.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs my-auto">
                    Start a direct conversation with {activePartner.name}.
                  </div>
                ) : (
                  activeConversationMessages.map((msg) => {
                    const isMe = String(msg.senderId || msg.sender_id) === String(currentUser?.id);
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl p-3 text-xs leading-relaxed space-y-1 ${
                            isMe
                              ? "bg-teal-600 text-white rounded-tr-none shadow-md"
                              : "bg-slate-950 border border-slate-800 text-slate-200 rounded-tl-none"
                          }`}
                        >
                          <p>{msg.content}</p>
                          <div className={`text-[10px] text-right ${isMe ? "text-teal-200" : "text-slate-500"}`}>
                            {new Date(msg.createdAt || msg.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Send Bar */}
              <form onSubmit={handleSendMessage} className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2 shrink-0">
                {isPartnerBlocked ? (
                  <div className="w-full p-2.5 text-center text-xs text-rose-400 font-semibold bg-rose-950/40 rounded-xl border border-rose-500/30">
                    You have blocked this user. Unblock to send messages.
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder={`Type a message to ${activePartner.name}...`}
                      className="flex-1 bg-slate-900 text-slate-100 text-xs rounded-xl px-4 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={!messageInput.trim()}
                      className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
                        messageInput.trim()
                          ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
                          : "bg-slate-800 text-slate-500 cursor-not-allowed"
                      }`}
                    >
                      <span>Send</span>
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </form>
            </>
          ) : (
            <div className="p-12 text-center text-slate-500 text-xs my-auto">
              Select a user from the left menu to start messaging.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
