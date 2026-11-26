import React from "react";
import { Check, X } from "lucide-react";

export const PasswordStrength = ({ password = "" }) => {
  if (!password) return null;

  const checks = [
    { label: "At least 8 characters", valid: password.length >= 8 },
    { label: "Includes uppercase letter", valid: /[A-Z]/.test(password) },
    { label: "Includes lowercase letter", valid: /[a-z]/.test(password) },
    { label: "Includes number", valid: /[0-9]/.test(password) },
    { label: "Includes special character (!@#$%^&*)", valid: /[^A-Za-z0-9]/.test(password) }
  ];

  const score = checks.filter((c) => c.valid).length;

  let scoreText = "Weak";
  let scoreColor = "bg-rose-500 text-rose-300";

  if (score >= 4) {
    scoreText = "Strong";
    scoreColor = "bg-emerald-500 text-emerald-300";
  } else if (score >= 2) {
    scoreText = "Medium";
    scoreColor = "bg-amber-500 text-amber-300";
  }

  return (
    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-[11px]">
      <div className="flex items-center justify-between font-semibold">
        <span className="text-slate-400">Password Strength:</span>
        <span className={`px-2 py-0.5 rounded font-bold text-[10px] text-slate-950 ${scoreColor}`}>
          {scoreText}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1 text-[10px]">
        {checks.map((c, i) => (
          <div
            key={i}
            className={`flex items-center gap-1 ${
              c.valid ? "text-emerald-400 font-semibold" : "text-slate-500"
            }`}
          >
            {c.valid ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-600" />}
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
