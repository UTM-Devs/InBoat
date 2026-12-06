import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  Anchor,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Link2,
  LogOut,
  RefreshCw,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { parseJobFromTab } from './lib/tabParser';

interface Boat {
  id: string;
  name: string;
}

interface ExistingOpportunity {
  id: string;
  company_name: string;
  role_title: string;
  job_url: string;
  boats?: { name: string } | null;
  applications?: {
    id: string;
    user_id: string;
    status: string;
    profiles?: { full_name: string | null } | null;
  }[];
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [boats, setBoats] = useState<Boat[]>([]);
  const [selectedBoatId, setSelectedBoatId] = useState<string>('public');

  // Clipped Tab Form State
  const [jobUrl, setJobUrl] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [jobType, setJobType] = useState<'Internship' | 'Part-Time' | 'Full-Time' | 'Freelance'>(
    'Internship'
  );
  const [notes, setNotes] = useState('');
  const [existingMatch, setExistingMatch] = useState<ExistingOpportunity | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const checkExistingOpportunity = useCallback(async (urlToCheck: string) => {
    if (!urlToCheck.startsWith('http')) {
      setExistingMatch(null);
      return;
    }

    const { data } = await supabase
      .from('opportunities')
      .select(
        `
        id,
        company_name,
        role_title,
        job_url,
        boats(name),
        applications(id, user_id, status, profiles(full_name))
      `
      )
      .eq('job_url', urlToCheck)
      .limit(1)
      .maybeSingle();

    setExistingMatch((data as unknown as ExistingOpportunity) || null);
  }, []);

  const readCurrentBrowserTab = useCallback(() => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab?.url) {
          const parsed = parseJobFromTab(activeTab.url, activeTab.title || '');
          setJobUrl(parsed.url);
          if (parsed.roleTitle) setRoleTitle(parsed.roleTitle);
          if (parsed.companyName) setCompanyName(parsed.companyName);
          void checkExistingOpportunity(parsed.url);
        }
      });
    }
  }, [checkExistingOpportunity]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    const initExtensionData = async () => {
      const { data } = await supabase
        .from('boat_members')
        .select('boat_id, boats(id, name)')
        .eq('user_id', user.id);

      if (isMounted && data) {
        const userBoats = data
          .map((row: { boats: Boat | Boat[] | null }) =>
            Array.isArray(row.boats) ? row.boats[0] : row.boats
          )
          .filter((b): b is Boat => Boolean(b));

        setBoats(userBoats);
        if (userBoats.length > 0) {
          setSelectedBoatId(userBoats[0].id);
        }
      }
      readCurrentBrowserTab();
    };

    void initExtensionData();
    return () => {
      isMounted = false;
    };
  }, [user, readCurrentBrowserTab]);

  const handleGoogleLogin = async () => {
    const redirectUrl = chrome.identity.getRedirectURL();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data?.url) return;

    chrome.identity.launchWebAuthFlow(
      {
        url: data.url,
        interactive: true,
      },
      async (callbackUrl) => {
        if (chrome.runtime.lastError || !callbackUrl) {
          console.error('Auth error:', chrome.runtime.lastError?.message);
          return;
        }

        const urlObj = new URL(callbackUrl);
        const hashParams = new URLSearchParams(urlObj.hash.substring(1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (accessToken && refreshToken) {
          await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
        }
      }
    );
  };

  const handleQuickActionExisting = async (status: 'Saved' | 'Applied') => {
    if (!user || !existingMatch || submitting) return;
    setSubmitting(true);

    const existingApp = existingMatch.applications?.find((a) => a.user_id === user.id);
    if (existingApp) {
      await supabase
        .from('applications')
        .update({ status, is_status_public: status === 'Applied' })
        .eq('id', existingApp.id);
    } else {
      await supabase.from('applications').insert({
        opportunity_id: existingMatch.id,
        user_id: user.id,
        status,
        is_status_public: status === 'Applied',
      });
    }

    setSubmitting(false);
    showToast(`Marked as ${status} in your pipeline!`);
    void checkExistingOpportunity(jobUrl);
  };

  const handleClipAndDrop = async (initialStatus: 'Saved' | 'Applied') => {
    if (!user || !companyName.trim() || !roleTitle.trim() || !jobUrl.trim() || submitting) return;
    setSubmitting(true);

    const isPublic = selectedBoatId === 'public';
    const boatId = isPublic ? null : selectedBoatId;

    const { data: opp, error } = await supabase
      .from('opportunities')
      .insert({
        boat_id: boatId,
        posted_by: user.id,
        company_name: companyName.trim(),
        role_title: roleTitle.trim(),
        job_url: jobUrl.trim(),
        job_type: jobType,
        notes: notes.trim() || null,
        is_public: isPublic,
      })
      .select()
      .single();

    if (!error && opp) {
      await supabase.from('applications').insert({
        opportunity_id: opp.id,
        user_id: user.id,
        status: initialStatus,
        is_status_public: initialStatus === 'Applied',
      });

      setNotes('');
      showToast(`Dropped to crew & marked ${initialStatus}!`);
      void checkExistingOpportunity(jobUrl);
    }

    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        <Anchor className="w-6 h-6 text-sky-400 animate-bounce" />
      </div>
    );
  }

  if (!session || !user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/20 mb-4">
          <Anchor className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-xl font-bold text-white mb-1">InBoat Clipper</h1>
        <p className="text-xs text-slate-400 max-w-xs mb-6 leading-relaxed">
          Sign in to 1-click clip internships into your batch Boat and see which friends already
          applied.
        </p>
        <button
          onClick={() => void handleGoogleLogin()}
          className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const appliedCount =
    existingMatch?.applications?.filter((a) => a.status !== 'Saved').length || 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="px-4 h-14 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center">
            <Anchor className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm text-white">InBoat Clipper</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={readCurrentBrowserTab}
            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition-colors cursor-pointer"
            title="Re-scan Current Tab"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <a
            href="http://localhost:5173"
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Open Full InBoat Web App"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            onClick={() => void supabase.auth.signOut()}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 space-y-4 overflow-y-auto">
        {toast && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Live Duplicate / Crew Pulse Alert */}
        {existingMatch && (
          <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 space-y-2.5">
            <div className="flex items-start gap-2">
              <Users className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-sky-300">
                  Already in {existingMatch.boats?.name || 'Public Harbor'}!
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {appliedCount > 0
                    ? `${appliedCount} crew member(s) already applied to this role.`
                    : 'Shared by your crew — no one applied yet.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => void handleQuickActionExisting('Saved')}
                disabled={submitting}
                className="py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-amber-400 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Bookmark className="w-3 h-3" />
                <span>Save Role</span>
              </button>
              <button
                onClick={() => void handleQuickActionExisting('Applied')}
                disabled={submitting}
                className="py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-semibold text-slate-950 flex items-center justify-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>I Applied</span>
              </button>
            </div>
          </div>
        )}

        {/* Clip Form */}
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Target Boat
            </label>
            <select
              value={selectedBoatId}
              onChange={(e) => setSelectedBoatId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              {boats.map((b) => (
                <option key={b.id} value={b.id}>
                  Boat: {b.name}
                </option>
              ))}
              <option value="public">Public Harbor</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Company Name *
            </label>
            <div className="relative">
              <Briefcase className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="e.g. IFS / WSO2"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Role Title *
            </label>
            <input
              type="text"
              placeholder="e.g. Full-Stack Intern"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Clipped URL *
            </label>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="url"
                placeholder="https://..."
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">Role Type</label>
            <select
              value={jobType}
              onChange={(e) =>
                setJobType(
                  e.target.value as 'Internship' | 'Part-Time' | 'Full-Time' | 'Freelance'
                )
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="Internship">Internship</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Freelance">Freelance</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Note for Crew (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Any referral tips or deadline notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* 1-Click Drop Buttons */}
          <div className="pt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => void handleClipAndDrop('Saved')}
              disabled={submitting || !companyName.trim() || !roleTitle.trim()}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-amber-400" />
              <span>Drop &amp; Save</span>
            </button>

            <button
              onClick={() => void handleClipAndDrop('Applied')}
              disabled={submitting || !companyName.trim() || !roleTitle.trim()}
              className="py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Drop &amp; Applied</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;