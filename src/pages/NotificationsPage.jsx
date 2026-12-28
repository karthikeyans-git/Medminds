import React, { useState, useEffect } from "react";
import { Bell, CheckCircle2, Clock, MessageSquare, AlertTriangle, ShieldCheck, Stethoscope, HelpCircle } from "lucide-react";
import { apiService } from "../services/apiService";

export const NotificationsPage = ({ currentUser, onSelectCase }) => {
  const [notifList, setNotifList] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const data = await apiService.getNotifications();
      setNotifList(data || []);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [currentUser]);

  const handleMarkRead = async (id) => {
    try {
      await apiService.markNotificationRead(id);
      setNotifList((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, is_read: true, isRead: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark read:", err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      
      {/* Header */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border border-teal-500/30 flex items-center justify-between shadow-xl">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Bell className="w-5 h-5 text-teal-400" /> Notifications Feed
          </h1>
          <p className="text-xs text-slate-400">
            Real-time platform events tailored for {currentUser?.name} ({currentUser?.role}).
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
          <div className="font-extrabold text-teal-400 text-lg">{notifList.filter(n => !n.read).length}</div>
          <div className="text-[10px] text-slate-400">Unread</div>
        </div>
      </div>

      {/* Notifications List */}
      {notifList.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-slate-800 text-slate-500 text-xs">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notifList.map((n) => (
            <div
              key={n.id}
              onClick={() => handleMarkRead(n.id)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-4 ${
                !n.read ? "bg-slate-900 border-teal-500/40 shadow-md" : "bg-slate-950/60 border-slate-800 text-slate-400"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-300 shrink-0 mt-0.5">
                  {n.type === "QUESTION_ANSWERED" ? <Stethoscope className="w-4 h-4" /> : n.type === "VERIFICATION_REQUEST" ? <ShieldCheck className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-slate-100 flex items-center gap-2">
                    {n.title}
                    {!n.read && <span className="w-2 h-2 rounded-full bg-teal-400"></span>}
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{n.message}</p>
                  <div className="text-[10px] text-slate-500 mt-1">{new Date(n.createdAt).toLocaleDateString()}</div>
                </div>
              </div>

              {!n.read && (
                <button className="text-[10px] text-teal-400 font-bold shrink-0 hover:underline">
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
