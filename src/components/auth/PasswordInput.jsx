import React, { useState } from "react";
import { Lock, Eye, EyeOff } from "lucide-react";

export const PasswordInput = ({
  value,
  onChange,
  label = "Password",
  placeholder = "••••••••",
  required = true,
  name = "password",
  id = "password",
  error = ""
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-300">
          {label} {required && <span className="text-teal-400">*</span>}
        </label>
      </div>

      <div className="relative">
        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type={showPassword ? "text" : "password"}
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className={`w-full bg-slate-950 text-slate-100 text-xs rounded-xl pl-10 pr-10 py-2.5 border transition-all ${
            error
              ? "border-rose-500 focus:border-rose-400"
              : "border-slate-800 focus:border-teal-500"
          } focus:outline-none placeholder:text-slate-600`}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-all focus:outline-none"
          title={showPassword ? "Hide password" : "Show password"}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {error && <span className="text-[11px] text-rose-400 mt-1 block">{error}</span>}
    </div>
  );
};
