import React, { useState } from 'react';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  MessageSquare,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { ApplicationStatus, Opportunity } from '../types/database';

interface OpportunityCardProps {
  opportunity: Opportunity;
  onRefresh: () => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({ opportunity, onRefresh }) => {
  const { user } = useAuth();
  const [showIntel, setShowIntel] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const applications = opportunity.applications || [];
  const comments = opportunity.intel_comments || [];

  const myApplication = applications.find((a) => a.user_id === user?.id);
  const appliedCrew = applications.filter((a) => a.status !== 'Saved');

  const handleToggleApplication = async (targetStatus: ApplicationStatus) => {
    if (!user || updatingStatus) return;
    setUpdatingStatus(true);

    if (myApplication) {
      if (myApplication.status === targetStatus) {
        await supabase.from('applications').delete().eq('id', myApplication.id);
      } else {
        await supabase
          .from('applications')
          .update({ status: targetStatus, is_status_public: targetStatus !== 'Saved' })
          .eq('id', myApplication.id);
      }
    } else {
      await supabase.from('applications').insert({
        opportunity_id: opportunity.id,
        user_id: user.id,
        status: targetStatus,
        is_status_public: targetStatus !== 'Saved',
      });
    }

    setUpdatingStatus(false);
    onRefresh();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !commentText.trim() || submittingComment) return;

    setSubmittingComment(true);
    await supabase.from('intel_comments').insert({
      opportunity_id: opportunity.id,
      user_id: user.id,
      content: commentText.trim(),
      is_anonymous: isAnonymous,
    });

    setCommentText('');
    setSubmittingComment(false);
    onRefresh();
  };

  const handleDeleteOpportunity = async () => {
    if (!user || opportunity.posted_by !== user.id) return;
    await supabase.from('opportunities').delete().eq('id', opportunity.id);
    onRefresh();
  };

  const badgeColors: Record<string, string> = {
    Internship: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    'Part-Time': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    'Full-Time': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    Freelance: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  };

  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800/90 hover:border-slate-700/90 transition-all overflow-hidden">
      <div className="p-5 sm:p-6">
        {/* Top Row: Company, Role & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  badgeColors[opportunity.job_type] || badgeColors.Internship
                }`}
              >
                {opportunity.job_type}
              </span>

              {opportunity.deadline && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-rose-400" />
                  Due {new Date(opportunity.deadline).toLocaleDateString()}
                </span>
              )}

              <span className="text-xs text-slate-500">
                • Dropped by {opportunity.profiles?.full_name || 'Crew Member'}
              </span>
            </div>

            <h3 className="text-lg font-bold text-white leading-snug">
              {opportunity.role_title}{' '}
              <span className="text-sky-400 font-semibold">@ {opportunity.company_name}</span>
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={opportunity.job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors"
            >
              <span>Open Link</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {opportunity.posted_by === user?.id && (
              <button
                onClick={handleDeleteOpportunity}
                className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                title="Delete Opportunity"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Crew Note */}
        {opportunity.notes && (
          <p className="mt-3 text-sm text-slate-300 bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5">
            {opportunity.notes}
          </p>
        )}

        {/* Tags */}
        {opportunity.tags && opportunity.tags.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {opportunity.tags.map((tag, idx) => (
              <span
                key={idx}
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-slate-800/90 text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Bottom Bar: Live Applicant Pulse + Quick Actions */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Live Pulse */}
          <div className="flex items-center gap-2.5">
            {appliedCrew.length > 0 ? (
              <>
                <div className="flex -space-x-2">
                  {appliedCrew.slice(0, 4).map((app) => (
                    <img
                      key={app.id}
                      src={
                        app.profiles?.avatar_url ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          app.profiles?.full_name || 'Crew'
                        )}&background=0ea5e9&color=fff`
                      }
                      alt={app.profiles?.full_name || 'Applicant'}
                      title={`${app.profiles?.full_name || 'Crew'} (${app.status})`}
                      className="w-6 h-6 rounded-full border-2 border-slate-900 object-cover"
                    />
                  ))}
                </div>
                <span className="text-xs font-medium text-emerald-400">
                  {appliedCrew.length === 1
                    ? `${appliedCrew[0].profiles?.full_name || '1 crew member'} applied`
                    : `${appliedCrew[0].profiles?.full_name || '1 crew member'} + ${
                        appliedCrew.length - 1
                      } others applied`}
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                No crew applications yet — be the first!
              </span>
            )}
          </div>

          {/* Interactive Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleToggleApplication('Saved')}
              disabled={updatingStatus}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                myApplication?.status === 'Saved'
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{myApplication?.status === 'Saved' ? 'Saved' : 'Save'}</span>
            </button>

            <button
              onClick={() => handleToggleApplication('Applied')}
              disabled={updatingStatus}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                myApplication && myApplication.status !== 'Saved'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-sky-500 hover:bg-sky-400 border-transparent text-slate-950'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {myApplication && myApplication.status !== 'Saved'
                  ? `Status: ${myApplication.status}`
                  : 'I Applied'}
              </span>
            </button>

            <button
              onClick={() => setShowIntel(!showIntel)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                showIntel
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-400'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Intel ({comments.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Crowdsourced Intel Thread */}
      {showIntel && (
        <div className="px-5 sm:px-6 py-4 bg-slate-950/70 border-t border-slate-800/90 space-y-4">
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-2">
                No interview intel or updates yet. Share assessment details, HR timelines, or
                tips!
              </p>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-900 border border-slate-800/80 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-semibold text-slate-200">
                      {c.is_anonymous
                        ? 'Anonymous Crew'
                        : c.profiles?.full_name || 'Crew Member'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {new Date(c.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{c.content}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddComment} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Share interview questions, test links, or response time..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-900 text-sky-500"
              />
              <EyeOff className="w-3 h-3" />
              <span>Post anonymously</span>
            </label>
          </form>
        </div>
      )}
    </div>
  );
};