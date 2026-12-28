import React from "react";
import { CheckCircle2, Clock } from "lucide-react";

export const VerifiedBadge = ({ size = "sm", isVerified = false, showText = true, className = "" }) => {
  if (isVerified) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-teal-400 font-semibold bg-teal-950/60 border border-teal-500/30 rounded-full px-2 py-0.5 text-xs shadow-sm ${className}`}
        title="✓ Verified Doctor — License Verified"
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 fill-teal-950" />
        {showText && <span>✓ Verified Doctor</span>}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-amber-300 font-semibold bg-amber-950/60 border border-amber-500/30 rounded-full px-2 py-0.5 text-xs shadow-sm ${className}`}
      title="Pending Verification — License verification pending admin review"
    >
      <Clock className="w-3.5 h-3.5 text-amber-400" />
      {showText && <span>Pending Verification</span>}
    </span>
  );
};
