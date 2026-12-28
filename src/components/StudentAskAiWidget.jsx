import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Bot,
  User,
  Send,
  X,
  Pill,
  Clock,
  Utensils,
  AlertTriangle,
  Info,
  ShieldAlert,
  ChevronRight,
  RotateCcw,
  BookOpen,
  Search,
  CheckCircle2,
  Package
} from "lucide-react";
import { DRUG_DATABASE, queryDrugDatabase } from "../data/drugData";

export const StudentAskAiWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputQuery, setInputQuery] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "init_msg",
      sender: "AI",
      type: "WELCOME",
      text: "Hello! I am your **Student AI Drug Assistant**. Ask me about any medication in our clinical database, including timing with food, side effects, precautions, age groups, and usage guidelines!"
    }
  ]);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = (textToSend) => {
    const query = (textToSend || inputQuery).trim();
    if (!query) return;

    const userMessage = {
      id: `usr_${Date.now()}`,
      sender: "USER",
      text: query
    };

    const searchResult = queryDrugDatabase(query);

    let aiMessage;
    if (searchResult.drugs.length > 0) {
      aiMessage = {
        id: `ai_${Date.now()}`,
        sender: "AI",
        type: "DRUG_RESULTS",
        query: query,
        drugs: searchResult.drugs,
        isGeneral: searchResult.isGeneralQuery,
        text: searchResult.isGeneralQuery
          ? `Found ${searchResult.drugs.length} matching drug(s) in our database for "${query}":`
          : `Here are the detailed clinical specifications for **${searchResult.drugs[0].generic_name}** (${searchResult.drugs[0].brand_names.join(", ")}):`
      };
    } else {
      aiMessage = {
        id: `ai_${Date.now()}`,
        sender: "AI",
        type: "NO_MATCH",
        query: query,
        text: `No exact record found for "${query}" in our local drug reference database. You can explore any of the 15 available medications listed below:`
      };
    }

    setMessages((prev) => [...prev, userMessage, aiMessage]);
    if (!textToSend) setInputQuery("");
  };

  const handleSelectDrug = (drug) => {
    handleSend(`Tell me about ${drug.generic_name}`);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: "init_msg",
        sender: "AI",
        type: "WELCOME",
        text: "Hello! I am your **Student AI Drug Assistant**. Ask me about any medication in our clinical database, including timing with food, side effects, precautions, age groups, and usage guidelines!"
      }
    ]);
  };

  const samplePills = [
    "Tell me about Amoxicillin",
    "Metformin timing with food",
    "Side effects of Lipitor",
    "Which drugs treat high blood pressure?",
    "List all antibiotics"
  ];

  return (
    <>
      {/* Floating Ask AI Button at Bottom Right */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 group flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-teal-500 via-emerald-500 to-teal-600 text-slate-950 rounded-full font-bold text-xs shadow-2xl shadow-teal-500/40 hover:scale-105 hover:shadow-teal-500/60 active:scale-95 transition-all duration-300 cursor-pointer border border-teal-300/40"
        >
          <div className="relative flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-slate-950 animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
            </span>
          </div>
          <span className="tracking-wide font-extrabold uppercase text-[11px]">Ask AI</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-950/20 text-slate-950 text-[10px] font-extrabold border border-slate-950/10">
            Drugs
          </span>
        </button>
      )}

      {/* Floating Chat Modal Panel */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[92vw] sm:w-[440px] max-h-[82vh] h-[640px] bg-slate-900 border border-teal-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fadeIn backdrop-blur-md">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-slate-950 via-teal-950 to-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shadow-sm">
                <Pill className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-100 text-xs flex items-center gap-1.5">
                  Student AI Drug Assistant
                  <span className="text-[9px] bg-teal-950 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded-full font-bold">
                    Rx Data Grounded
                  </span>
                </h3>
                <p className="text-[10px] text-slate-400">15 Clinical Drug Profiles Loaded</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={handleResetChat}
                title="Reset Chat"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close AI Assistant"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Presets Bar */}
          <div className="px-3 py-2 bg-slate-950/80 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto text-[10px] no-scrollbar shrink-0">
            <span className="text-slate-500 shrink-0 font-bold uppercase tracking-wider text-[9px] mr-1">
              Try:
            </span>
            {samplePills.map((pillText, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(pillText)}
                className="bg-slate-900 hover:bg-teal-950 hover:border-teal-500/50 text-slate-300 border border-slate-800 px-2.5 py-1 rounded-full whitespace-nowrap transition-all text-[10px] font-medium shrink-0 cursor-pointer"
              >
                {pillText}
              </button>
            ))}
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 p-4 space-y-4 overflow-y-auto bg-slate-950/40">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 text-xs ${
                  msg.sender === "USER" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.sender === "AI" && (
                  <div className="w-7 h-7 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-300 shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[90%] rounded-2xl p-3.5 space-y-3 ${
                    msg.sender === "USER"
                      ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-medium rounded-tr-none shadow-md"
                      : "bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none shadow-sm"
                  }`}
                >
                  {/* AI Welcome Message */}
                  {msg.type === "WELCOME" && (
                    <div>
                      <p className="leading-relaxed text-xs text-slate-200">
                        Welcome! Ask me any question regarding drugs, timing with food, side effects, dosage precautions, age groups, or medical uses.
                      </p>
                    </div>
                  )}

                  {/* Plain Text Message */}
                  {msg.text && msg.type !== "WELCOME" && (
                    <p className="leading-relaxed text-xs">{msg.text}</p>
                  )}

                  {/* Drug Results Cards */}
                  {msg.type === "DRUG_RESULTS" && msg.drugs && (
                    <div className="space-y-4 pt-1">
                      {msg.drugs.map((drug) => (
                        <div
                          key={drug.id}
                          className="bg-slate-950 border border-teal-500/30 rounded-xl p-3.5 space-y-3 shadow-md"
                        >
                          {/* Drug Header */}
                          <div className="pb-2 border-b border-slate-800/80 flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-sm font-extrabold text-teal-300">
                                  {drug.generic_name}
                                </h4>
                                {drug.brand_names?.map((brand) => (
                                  <span
                                    key={brand}
                                    className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-950 text-teal-200 border border-teal-500/30"
                                  >
                                    {brand}
                                  </span>
                                ))}
                              </div>
                              <span className="inline-block mt-1 text-[10px] text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold">
                                {drug.drug_class}
                              </span>
                            </div>
                          </div>

                          {/* Detail Grid */}
                          <div className="space-y-2 text-[11px] leading-relaxed">
                            {/* Primary Uses */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-teal-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <BookOpen className="w-3 h-3" /> Primary Uses
                              </div>
                              <div className="text-slate-200 font-medium">{drug.primary_uses}</div>
                            </div>

                            {/* Timing With Food */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-emerald-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <Utensils className="w-3 h-3" /> Timing with Food
                              </div>
                              <div className="text-slate-200 font-medium">{drug.timing_with_food}</div>
                            </div>

                            {/* How To Take */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-sky-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <Clock className="w-3 h-3" /> How to Take
                              </div>
                              <div className="text-slate-200 font-medium">{drug.how_to_take}</div>
                            </div>

                            {/* Target Age Group */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-indigo-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <User className="w-3 h-3" /> Target Age Group
                              </div>
                              <div className="text-slate-200 font-medium">{drug.target_age_group}</div>
                            </div>

                            {/* Common Side Effects */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-1">
                              <div className="font-bold text-rose-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Common Side Effects
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {drug.common_side_effects?.map((se, idx) => (
                                  <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-200 border border-rose-500/30 text-[10px] font-medium"
                                  >
                                    {se}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Precautions */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-amber-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3" /> Precautions
                              </div>
                              <div className="text-amber-200/90 font-medium">{drug.precautions}</div>
                            </div>

                            {/* Storage */}
                            <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-0.5">
                              <div className="font-bold text-slate-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                                <Package className="w-3 h-3" /> Storage
                              </div>
                              <div className="text-slate-300 font-medium">{drug.storage}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* No Match Browse Grid */}
                  {msg.type === "NO_MATCH" && (
                    <div className="pt-2 space-y-2">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Browse All 15 Drugs in Database:
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                        {DRUG_DATABASE.map((d) => (
                          <button
                            key={d.id}
                            onClick={() => handleSelectDrug(d)}
                            className="p-2 rounded-lg bg-slate-950 hover:bg-teal-950 hover:border-teal-500/50 border border-slate-800 text-left transition-all cursor-pointer group"
                          >
                            <div className="text-teal-300 font-bold text-[11px] group-hover:text-teal-200 flex items-center justify-between">
                              <span>{d.generic_name}</span>
                              <ChevronRight className="w-3 h-3 text-slate-500 group-hover:text-teal-400" />
                            </div>
                            <div className="text-[9px] text-slate-400 line-clamp-1">
                              {d.brand_names.join(", ")}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {msg.sender === "USER" && (
                  <div className="w-7 h-7 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer Bar */}
          <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask about a drug (e.g., Amoxicillin, food, side effects)..."
              className="flex-1 bg-slate-900 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 border border-slate-800 focus:border-teal-500 focus:outline-none placeholder:text-slate-500 transition-all"
            />
            <button
              onClick={() => handleSend()}
              disabled={!inputQuery.trim()}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
                inputQuery.trim()
                  ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
                  : "bg-slate-800 text-slate-500 cursor-not-allowed"
              }`}
            >
              <span>Ask</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
