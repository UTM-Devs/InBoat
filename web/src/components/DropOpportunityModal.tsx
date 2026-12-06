import React, { useState } from 'react';
import { Briefcase, Calendar, Globe, Link2, Send, Ship, Tag, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Boat, JobType } from '../types/database';

interface DropOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  boats: Boat[];
  defaultBoatId: string;
  onSuccess: () => void;
}

export const DropOpportunityModal: React.FC<DropOpportunityModalProps> = ({
  isOpen,
  onClose,
  boats,
  defaultBoatId,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [jobType, setJobType] = useState<JobType>('Internship');
  const [deadline, setDeadline] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');
  const [targetDestination, setTargetDestination] = useState<string>(defaultBoatId);
  const [alsoSharePublic, setAlsoSharePublic] = useState(false);
  const [markAsApplied, setMarkAsApplied] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !companyName.trim() || !roleTitle.trim() || !jobUrl.trim()) return;

    setLoading(true);
    setError(null);

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const isPublicTarget = targetDestination === 'public' || alsoSharePublic;
    const boatId = targetDestination === 'public' ? null : targetDestination;

    const { data: opportunity, error: oppError } = await supabase
      .from('opportunities')
      .insert({
        boat_id: boatId,
        posted_by: user.id,
        company_name: companyName.trim(),
        role_title: roleTitle.trim(),
        job_url: jobUrl.trim(),
        job_type: jobType,
        deadline: deadline || null,
        tags: parsedTags,
        notes: notes.trim() || null,
        is_public: isPublicTarget,
      })
      .select()
      .single();

    if (oppError || !opportunity) {
      setError(oppError?.message || 'Failed to drop opportunity');
      setLoading(false);
      return;
    }

    if (markAsApplied) {
      await supabase.from('applications').insert({
        opportunity_id: opportunity.id,
        user_id: user.id,
        status: 'Applied',
        is_status_public: true,
      });
    }

    setCompanyName('');
    setRoleTitle('');
    setJobUrl('');
    setJobType('Internship');
    setDeadline('');
    setTagsInput('');
    setNotes('');
    setAlsoSharePublic(false);
    setMarkAsApplied(true);
    setLoading(false);
    onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-sky-400" />
            <h3 className="font-bold text-white">Drop an Opportunity</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
              {error}
            </div>
          )}

          {/* Destination Boat */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Drop Destination
            </label>
            <div className="relative">
              <select
                value={targetDestination}
                onChange={(e) => setTargetDestination(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-500"
              >
                <option value="public">Public Harbor (All Students)</option>
                {boats.map((b) => (
                  <option key={b.id} value={b.id}>
                    Boat: {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Company Name *
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="e.g. WSO2"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Role Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Software Engineering Intern"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Application / Job Post URL *
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="url"
                required
                placeholder="https://linkedin.com/jobs/..."
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Opportunity Type
              </label>
              <select
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-500"
              >
                <option value="Internship">Internship</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Full-Time">Full-Time</option>
                <option value="Freelance">Freelance</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Deadline (Optional)
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tech Stack / Tags (comma separated)
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="React, Node.js, Remote, Paid"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Quick Note for Crew (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Referrals open, apply before Friday!"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Toggles */}
          <div className="pt-2 space-y-2.5 border-t border-slate-800/80">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={markAsApplied}
                onChange={(e) => setMarkAsApplied(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-0"
              />
              <span className="text-xs text-slate-300 flex items-center gap-1.5">
                <Ship className="w-3.5 h-3.5 text-emerald-400" />I already applied (adds to my
                tracker &amp; shows on pulse)
              </span>
            </label>

            {targetDestination !== 'public' && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={alsoSharePublic}
                  onChange={(e) => setAlsoSharePublic(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-0"
                />
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  Also cross-post to Public Harbor
                </span>
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            {loading ? 'Dropping Opportunity...' : 'Drop Opportunity'}
          </button>
        </form>
      </div>
    </div>
  );
};