import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  FileText,
  Kanban,
  Lock,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Application, ApplicationStatus } from '../types/database';

const STAGES: ApplicationStatus[] = [
  'Saved',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
];

const STAGE_STYLES: Record<ApplicationStatus, string> = {
  Saved: 'bg-slate-800 text-slate-300 border-slate-700',
  Applied: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  Assessment: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  Interview: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Offer: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Rejected: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export const MyPipelineView: React.FC = () => {
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [stageFilter, setStageFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const loadMyApplications = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('applications')
      .select(
        `
        *,
        opportunities(
          *,
          boats(name)
        )
      `
      )
      .eq('user_id', userId)
      .order('applied_at', { ascending: false });

    if (!error && data) {
      const typed = data as Application[];
      setApplications(typed);
      const initialDrafts: Record<string, string> = {};
      typed.forEach((app) => {
        initialDrafts[app.id] = app.cv_version_note || '';
      });
      setNoteDrafts(initialDrafts);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    const initPipeline = async () => {
      const { data, error } = await supabase
        .from('applications')
        .select(
          `
          *,
          opportunities(
            *,
            boats(name)
          )
        `
        )
        .eq('user_id', user.id)
        .order('applied_at', { ascending: false });

      if (!isMounted) return;
      if (!error && data) {
        const typed = data as Application[];
        setApplications(typed);
        const initialDrafts: Record<string, string> = {};
        typed.forEach((app) => {
          initialDrafts[app.id] = app.cv_version_note || '';
        });
        setNoteDrafts(initialDrafts);
      }
      setLoading(false);
    };

    void initPipeline();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const handleStatusChange = async (appId: string, newStatus: ApplicationStatus) => {
    if (!user) return;
    const autoPublic = newStatus !== 'Saved' && newStatus !== 'Rejected';

    await supabase
      .from('applications')
      .update({
        status: newStatus,
        is_status_public: autoPublic,
      })
      .eq('id', appId);

    void loadMyApplications(user.id);
  };

  const handleTogglePublic = async (app: Application) => {
    if (!user) return;
    await supabase
      .from('applications')
      .update({ is_status_public: !app.is_status_public })
      .eq('id', app.id);

    void loadMyApplications(user.id);
  };

  const handleSaveNote = async (appId: string) => {
    if (!user) return;
    setSavingNoteId(appId);
    await supabase
      .from('applications')
      .update({ cv_version_note: noteDrafts[appId]?.trim() || null })
      .eq('id', appId);

    setSavingNoteId(null);
    void loadMyApplications(user.id);
  };

  const handleRemoveApplication = async (appId: string) => {
    if (!user) return;
    await supabase.from('applications').delete().eq('id', appId);
    void loadMyApplications(user.id);
  };

  const filteredApps =
    stageFilter === 'ALL'
      ? applications
      : applications.filter((app) => app.status === stageFilter);

  const countByStage = (stage: ApplicationStatus) =>
    applications.filter((a) => a.status === stage).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 mb-1.5">
          <Kanban className="w-3.5 h-3.5" />
          <span>Personal Career Deck</span>
        </div>
        <h1 className="text-2xl font-bold text-white">My Application Pipeline</h1>
        <p className="text-sm text-slate-400 mt-1">
          Track every internship and job you saved or applied to across all your Boats.
        </p>

        {/* Stats Row */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mt-5">
          {STAGES.map((stage) => (
            <button
              key={stage}
              onClick={() => setStageFilter(stageFilter === stage ? 'ALL' : stage)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                stageFilter === stage
                  ? 'bg-slate-800 border-sky-500/50 ring-1 ring-sky-500/30'
                  : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-400">{stage}</p>
              <p className="text-xl font-bold text-white mt-0.5">{countByStage(stage)}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setStageFilter('ALL')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            stageFilter === 'ALL'
              ? 'bg-sky-500/15 border-sky-500/30 text-sky-400'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          All ({applications.length})
        </button>
        {STAGES.map((stage) => (
          <button
            key={stage}
            onClick={() => setStageFilter(stage)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              stageFilter === stage
                ? STAGE_STYLES[stage]
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {stage} ({countByStage(stage)})
          </button>
        ))}
      </div>

      {/* Applications List */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500">Loading your pipeline...</div>
      ) : filteredApps.length === 0 ? (
        <div className="p-12 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-white">No applications in this stage</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click &ldquo;Save&rdquo; or &ldquo;I Applied&rdquo; on any opportunity in Public Harbor
            or your Boats to sync it here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredApps.map((app) => {
            const opp = app.opportunities;
            if (!opp) return null;

            return (
              <div
                key={app.id}
                className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/90 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                        {opp.boats?.name || 'Public Harbor'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        • Tracked since {new Date(app.applied_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {opp.role_title}{' '}
                      <span className="text-sky-400 font-semibold">@ {opp.company_name}</span>
                    </h3>
                  </div>

                  {/* Stage Selector & Link */}
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={app.status}
                      onChange={(e) =>
                        void handleStatusChange(app.id, e.target.value as ApplicationStatus)
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border focus:outline-none cursor-pointer ${
                        STAGE_STYLES[app.status]
                      }`}
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st} className="bg-slate-900 text-white">
                          {st}
                        </option>
                      ))}
                    </select>

                    <a
                      href={opp.job_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                      title="Open Application Link"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      onClick={() => void handleRemoveApplication(app.id)}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Remove from Pipeline"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* CV Version Note & Crew Visibility Row */}
                <div className="pt-3 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex-1 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      type="text"
                      placeholder="Add CV version or private note (e.g. FullStack_CV_v3.pdf)..."
                      value={noteDrafts[app.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      onClick={() => void handleSaveNote(app.id)}
                      disabled={savingNoteId === app.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-sky-400" />
                      <span>{savingNoteId === app.id ? 'Saving...' : 'Save Note'}</span>
                    </button>
                  </div>

                  <button
                    onClick={() => void handleTogglePublic(app)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors self-start lg:self-auto cursor-pointer ${
                      app.is_status_public
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {app.is_status_public ? (
                      <>
                        <Users className="w-3.5 h-3.5" />
                        <span>Visible on Crew Pulse</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Private to You</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};