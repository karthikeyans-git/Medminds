import React from "react";
import { AlertTriangle, Heart, ShieldCheck } from "lucide-react";

export const Footer = () => {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-slate-950 text-slate-400 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* MANDATORY MEDICAL DISCLAIMER BANNER */}
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200/90 leading-relaxed">
            <span className="font-bold text-amber-300 block mb-0.5">MANDATORY MEDICAL DISCLAIMER</span>
            MediCase is an educational platform for medical learning. It is not intended to diagnose, treat, or provide personalized medical advice for real patients. All clinical cases are anonymized educational scenarios submitted by doctors for MBBS medical student learning.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg text-teal-400">MediCase</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Human-in-the-Loop AI Clinical Learning Platform connecting doctors and medical students through real, anonymized case studies.
            </p>
            <div className="text-[11px] text-teal-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Team Medminds
            </div>
          </div>

          <div>
            <h4 className="font-bold text-slate-200 mb-3 text-xs uppercase tracking-wider">Tracks</h4>
            <ul className="space-y-2 text-slate-400">
              <li className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-teal-400"></span> Primary: AI for Healthcare & Well-being</li>
              <li className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Secondary: EdTech & Smart Education</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-200 mb-3 text-xs uppercase tracking-wider">Specialties Supported</h4>
            <ul className="space-y-2 text-slate-400">
              <li>• Cardiology</li>
              <li>• Orthopedics</li>
              <li>• Neurology</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-200 mb-3 text-xs uppercase tracking-wider">Core Principle</h4>
            <blockquote className="italic border-l-2 border-teal-500 pl-3 py-1 text-slate-300 text-xs">
              "AI handles scale. Doctors handle medical authority and depth."
            </blockquote>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500">
          <div>© {new Date().getFullYear()} MediCase (Team Medminds). All rights reserved.</div>
          <div className="flex items-center gap-1 mt-2 sm:mt-0">
            Built with <Heart className="w-3 h-3 text-rose-500 fill-rose-500 inline mx-0.5" /> for Medical Education
          </div>
        </div>
      </div>
    </footer>
  );
};
