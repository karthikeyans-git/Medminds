import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, Stethoscope, ArrowRight, ShieldCheck, CheckCircle2 } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";

export const RoleSelectionPage = ({ currentUser, onUserChange, onResetData }) => {
  const navigate = useNavigate();

  return (
    <AuthLayout
      title="Join MediCase"
      subtitle="Select your primary medical role to begin registration."
      badgeText="Role Selection"
      currentUser={currentUser}
      onUserChange={onUserChange}
      onResetData={onResetData}
    >
      <div className="space-y-4">
        {/* Role Cards Container */}
        <div className="grid grid-cols-1 gap-4">
          
          {/* Student Role Card */}
          <div
            onClick={() => navigate("/auth/student/register")}
            className="group p-5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-blue-500/60 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-blue-500/10 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-300">
                <GraduationCap className="w-6 h-6" />
              </div>
              <span className="text-[10px] bg-blue-950 text-blue-300 font-extrabold px-2.5 py-0.5 rounded border border-blue-500/30">
                MBBS Student
              </span>
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-100 group-hover:text-blue-300 transition-colors">
                Register as Student
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Explore verified clinical cases, test diagnostic reasoning, and ask case-grounded questions to AI & doctors.
              </p>
            </div>

            <div className="flex items-center text-xs text-blue-400 font-bold group-hover:translate-x-1 transition-transform">
              <span>Continue Student Registration</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </div>
          </div>

          {/* Doctor Role Card */}
          <div
            onClick={() => navigate("/auth/doctor/register")}
            className="group p-5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-teal-500/60 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-teal-500/10 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300">
                <Stethoscope className="w-6 h-6" />
              </div>
              <span className="text-[10px] bg-teal-950 text-teal-300 font-extrabold px-2.5 py-0.5 rounded border border-teal-500/30">
                Medical Doctor
              </span>
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-100 group-hover:text-teal-300 transition-colors">
                Register as Doctor
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Share raw clinical experiences, review AI structuring, receive verified doctor credentials, and mentor medical students.
              </p>
            </div>

            <div className="flex items-center text-xs text-teal-400 font-bold group-hover:translate-x-1 transition-transform">
              <span>Continue Doctor Registration</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </div>
          </div>

        </div>

        <div className="pt-4 border-t border-slate-800 text-center text-xs text-slate-400">
          Already have an account?{" "}
          <Link to="/" className="text-teal-400 font-bold hover:underline">
            Log In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
