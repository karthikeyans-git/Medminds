import React from "react";
import { AlertCircle } from "lucide-react";

export const FormError = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2.5 animate-fadeIn"
    >
      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
      <span className="leading-relaxed font-medium">{message}</span>
    </div>
  );
};
