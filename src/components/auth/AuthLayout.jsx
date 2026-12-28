import React from "react";
import { Stethoscope, ShieldCheck, BookOpen, Sparkles, Lock, Users } from "lucide-react";
import { Link } from "react-router-dom";

export const AuthLayout = ({
  children,
  title,
  subtitle,
  badgeText = "Medical Education Platform",
  showAdminFooterLink = true
}) => {
  return (
    <div className="min-h-screen bg-[#f3f2ef] font-sans flex flex-col">

      {/* Minimal Auth Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white">
              <Stethoscope className="w-5 h-5" />
            </div>
            <span className="font-bold text-xl text-blue-700 tracking-tight">MediCase</span>
          </Link>

          {showAdminFooterLink && (
            <Link
              to="/admin/login"
              className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Admin Portal
            </Link>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row">

        {/* Left Side — Hero Panel (hidden on mobile) */}
        <div className="hidden lg:flex flex-col justify-between bg-blue-700 text-white lg:w-[45%] xl:w-[40%] p-12 xl:p-16 relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/5" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-white/5" />

          <div className="relative space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                {badgeText}
              </div>

              <h1 className="text-3xl xl:text-4xl font-bold leading-tight text-white">
                Real Cases.<br />
                <span className="text-blue-200">Real Doctors.</span><br />
                Real Learning.
              </h1>

              <p className="text-blue-100 text-sm leading-relaxed max-w-sm">
                A professional medical learning network where verified physicians share authentic clinical cases with the next generation of doctors.
              </p>
            </div>

            {/* Feature Points */}
            <div className="space-y-4">
              {[
                {
                  icon: ShieldCheck,
                  title: "Verified Medical Professionals",
                  desc: "Doctors verified against state medical council records"
                },
                {
                  icon: BookOpen,
                  title: "AI-Structured Clinical Cases",
                  desc: "Human-in-the-loop AI with mandatory doctor review"
                },
                {
                  icon: Users,
                  title: "Learning Community",
                  desc: "Ask questions, discuss cases, learn from real decisions"
                }
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4.5 h-4.5 w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-white">{title}</div>
                    <div className="text-blue-200 text-xs mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative text-blue-200 text-xs">
            MediCase © {new Date().getFullYear()} — Team Medminds
          </div>
        </div>

        {/* Right Side — Auth Card */}
        <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
          <div className="w-full max-w-md space-y-6">

            {/* Mobile Brand */}
            <div className="lg:hidden text-center space-y-1">
              <h2 className="text-2xl font-bold text-blue-700">MediCase</h2>
              <p className="text-gray-500 text-sm">Real Cases. Real Doctors. Real Learning.</p>
            </div>

            {/* Auth Form Card */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
                {subtitle && (
                  <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">{subtitle}</p>
                )}
              </div>

              {children}
            </div>

            {/* Mobile Admin Link */}
            {showAdminFooterLink && (
              <div className="text-center text-xs text-gray-400 lg:hidden">
                <Link to="/admin/login" className="hover:text-gray-600 transition-colors inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Admin Portal Login
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
