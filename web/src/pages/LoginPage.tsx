import React from 'react';
import {
  Anchor,
  CheckCircle2,
  Compass,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export const LoginPage: React.FC = () => {
  const { signInWithGoogle } = useAuth();

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Subtle Ambient Apple-Style Glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-sky-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[500px] h-[350px] rounded-full bg-blue-600/10 blur-[120px]" />

      {/* Top Glass Header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between relative z-10">
        <BrandLogo size="md" />

        <button
          onClick={signInWithGoogle}
          className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/10 text-xs font-medium text-white transition-all cursor-pointer"
        >
          Sign In
        </button>
      </header>

      {/* Main Split Hero + Apple Device Mockup */}
      <main className="w-full max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
        {/* Left Copy */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Built for University Batches &amp; Tech Crews</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] text-white leading-[1.08]">
            Land internships{' '}
            <span className="bg-gradient-to-r from-sky-400 via-blue-400 to-indigo-400 bg-clip-text text-transparent">
              together
            </span>
            , not alone.
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
            Create a private Boat for your batch, clip roles in one click, see who already applied,
            and crowdsource real interview intel.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
            <button
              onClick={signInWithGoogle}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm shadow-xl shadow-white/10 transition-all cursor-pointer active:scale-[0.99]"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Private Batch Circles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-sky-400" />
              Installable PWA + Chrome Clipper
            </span>
          </div>
        </div>

        {/* Right Apple Safari Window Mockup */}
        <div className="lg:col-span-6">
          <div className="rounded-[28px] bg-slate-900/70 backdrop-blur-2xl border border-white/10 shadow-[0_30px_80px_-15px_rgba(0,0,0,0.85)] overflow-hidden">
            {/* macOS Window Titlebar */}
            <div className="px-4 py-3 bg-white/[0.03] border-b border-white/[0.07] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FF5F56]" />
                <span className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                <span className="w-3 h-3 rounded-full bg-[#27C93F]" />
              </div>
              <div className="px-4 py-1 rounded-lg bg-black/40 border border-white/5 text-[11px] text-slate-400 font-medium">
                inboat.app / uwu-ict-22
              </div>
              <div className="w-10" />
            </div>

            {/* Mockup Body */}
            <div className="p-6 space-y-4">
              {/* Mock Boat Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-500/15 via-blue-500/10 to-transparent border border-sky-500/20 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                    Active Batch Boat
                  </span>
                  <h3 className="text-base font-bold text-white mt-0.5">UWU ICT 22 Crew</h3>
                </div>
                <div className="flex -space-x-2">
                  <div className="w-7 h-7 rounded-full bg-sky-500 text-[11px] font-bold flex items-center justify-center ring-2 ring-slate-900">
                    TM
                  </div>
                  <div className="w-7 h-7 rounded-full bg-emerald-500 text-[11px] font-bold flex items-center justify-center ring-2 ring-slate-900">
                    IK
                  </div>
                  <div className="w-7 h-7 rounded-full bg-purple-500 text-[11px] font-bold flex items-center justify-center ring-2 ring-slate-900">
                    +14
                  </div>
                </div>
              </div>

              {/* Mock Opportunity Card 1 */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300">
                      Internship
                    </span>
                    <h4 className="text-sm font-semibold text-white mt-1.5">
                      Software Engineering Intern <span className="text-sky-400">@ Coin Ceylon</span>
                    </h4>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Applied
                  </span>
                </div>

                <div className="pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-400 font-medium inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Thaksala + 4 friends applied
                  </span>
                  <span className="text-slate-400 inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 text-sky-400" />3 Intel tips
                  </span>
                </div>
              </div>

              {/* Mock Opportunity Card 2 */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-200">
                    Full-Stack Developer <span className="text-sky-400">@ Choreo Labs</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    “HackerRank assessment is 60 mins — SQL + React”
                  </p>
                </div>
                <Anchor className="w-4 h-4 text-sky-400/70 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-center text-xs text-slate-600 relative z-10">
        InBoat — Built for university students navigating their tech careers together.
      </footer>
    </div>
  );
};