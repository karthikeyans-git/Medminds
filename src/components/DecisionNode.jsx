import React, { useState } from "react";
import { HelpCircle, CheckCircle2, XCircle, ArrowRight, Lightbulb } from "lucide-react";

export const DecisionNode = ({ decision, index = 1 }) => {
  const [selectedOption, setSelectedOption] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (!decision) return null;

  const handleSelect = (optIndex) => {
    if (isSubmitted) return;
    setSelectedOption(optIndex);
  };

  const handleSubmit = () => {
    if (selectedOption !== null) {
      setIsSubmitted(true);
    }
  };

  const isCorrect = selectedOption === decision.correctOptionIndex;

  return (
    <div className="my-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-teal-500/30 p-5 md:p-6 shadow-xl relative overflow-hidden">
      <div className="flex items-center gap-2 mb-3 text-xs font-bold uppercase tracking-wider text-teal-400">
        <span className="w-6 h-6 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-xs">
          {index}
        </span>
        <HelpCircle className="w-4 h-4" /> Interactive Clinical Decision Point
      </div>

      <h3 className="text-base md:text-lg font-bold text-slate-100 mb-4 leading-snug">
        {decision.question}
      </h3>

      <div className="space-y-2.5 mb-5">
        {decision.options.map((opt, i) => {
          const isThisSelected = selectedOption === i;
          let btnClass = "bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/80";

          if (isSubmitted) {
            if (i === decision.correctOptionIndex) {
              btnClass = "bg-emerald-950/70 border-emerald-500/60 text-emerald-200 font-semibold shadow-md shadow-emerald-900/20";
            } else if (isThisSelected && !isCorrect) {
              btnClass = "bg-rose-950/70 border-rose-500/60 text-rose-200 line-through opacity-80";
            } else {
              btnClass = "bg-slate-900/40 border-slate-900 text-slate-500 opacity-60";
            }
          } else if (isThisSelected) {
            btnClass = "bg-teal-950/80 border-teal-500 text-teal-200 font-semibold shadow-md shadow-teal-900/30";
          }

          return (
            <button
              key={i}
              onClick={() => handleSelect(i)}
              disabled={isSubmitted}
              className={`w-full text-left p-3.5 rounded-xl border text-xs transition-all flex items-start gap-3 ${btnClass}`}
            >
              <span className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${
                isSubmitted && i === decision.correctOptionIndex
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : isThisSelected
                  ? "bg-teal-500 text-slate-950 border-teal-400"
                  : "border-slate-700 text-slate-400"
              }`}>
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 leading-relaxed">{opt}</span>
              {isSubmitted && i === decision.correctOptionIndex && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              {isSubmitted && isThisSelected && !isCorrect && (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
            </button>
          );
        })}
      </div>

      {!isSubmitted ? (
        <div className="flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={selectedOption === null}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              selectedOption !== null
                ? "bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-lg shadow-teal-500/20 cursor-pointer"
                : "bg-slate-800 text-slate-500 cursor-not-allowed"
            }`}
          >
            <span>Submit Decision</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-teal-500/30 space-y-2 animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-bold text-teal-300">
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span>Doctor's Actual Clinical Reasoning:</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed pl-6">
            {decision.explanation}
          </p>
        </div>
      )}
    </div>
  );
};
