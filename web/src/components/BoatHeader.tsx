import React, { useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Boat, BoatMember } from '../types/database';

interface BoatHeaderProps {
  boat: Boat | null;
  members: BoatMember[];
  isPublicFeed: boolean;
  onMemberAdded?: () => void;
}

export const BoatHeader: React.FC<BoatHeaderProps> = ({
  boat,
  members,
  isPublicFeed,
  onMemberAdded,
}) => {
  const [copied, setCopied] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const handleCopyCode = () => {
    if (!boat) return;
    void navigator.clipboard.writeText(boat.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boat || !inviteEmail.trim() || inviting) return;

    setInviting(true);
    setInviteError(null);
    setInviteSuccess(null);

    const { data, error } = await supabase.rpc('add_boat_member_by_email', {
      target_boat_id: boat.id,
      member_email: inviteEmail.trim(),
    });

    if (error) {
      setInviteError(error.message);
    } else {
      const addedName = (data as { full_name?: string })?.full_name || inviteEmail.trim();
      setInviteSuccess(`${addedName} added to ${boat.name}!`);
      setInviteEmail('');
      onMemberAdded?.();
    }

    setInviting(false);
  };

  if (isPublicFeed) {
    return (
      <div className="p-6 sm:p-7 rounded-[24px] bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-sky-950/30 backdrop-blur-xl border border-white/[0.08] shadow-xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-xs font-medium text-sky-300 mb-2.5">
          <Globe className="w-3.5 h-3.5" />
          <span>Open Student Community</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Public Harbor</h1>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">
          Open internships, part-time dev roles, and interview intel shared across all university
          crews.
        </p>
      </div>
    );
  }

  if (!boat) return null;

  return (
    <>
      <div className="p-6 sm:p-7 rounded-[24px] bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/20">
              {boat.is_public ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {boat.is_public ? 'Public Boat' : 'Private Boat'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              {members.length} {members.length === 1 ? 'Crew Member' : 'Crew Members'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">{boat.name}</h1>
          {boat.description && <p className="text-sm text-slate-400">{boat.description}</p>}
        </div>

        {/* Crew Avatars + Add by Email + Invite Code */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Avatars */}
          <div className="flex -space-x-2 mr-1">
            {members.slice(0, 6).map((m) => (
              <img
                key={m.id}
                src={
                  m.profiles?.avatar_url ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    m.profiles?.full_name || 'Crew'
                  )}&background=0ea5e9&color=fff`
                }
                alt={m.profiles?.full_name || 'Crew'}
                title={`${m.profiles?.full_name || 'Member'} (${m.profiles?.email || ''})`}
                className="w-8 h-8 rounded-full border-2 border-[#030712] object-cover"
              />
            ))}
          </div>

          {/* Invite by Email Button */}
          <button
            onClick={() => {
              setInviteError(null);
              setInviteSuccess(null);
              setShowInviteModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs shadow-lg shadow-sky-500/15 transition-all cursor-pointer active:scale-[0.98]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add by Email</span>
          </button>

          {/* Invite Code Pill */}
          <button
            onClick={handleCopyCode}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-mono text-slate-300 transition-colors cursor-pointer"
            title="Copy Boat Invite Code"
          >
            <span className="text-slate-500">Code:</span>
            <span className="text-sky-400 font-semibold">{boat.invite_code}</span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      {/* Add Crew by Email Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[24px] bg-[#0B1120] border border-white/10 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-sky-400" />
                <h3 className="font-semibold text-white text-sm">Add Crew to {boat.name}</h3>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddByEmail} className="p-6 space-y-4">
              {inviteError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs leading-relaxed">
                  {inviteError}
                </div>
              )}

              {inviteSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{inviteSuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Friend&apos;s Google Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="friend@gmail.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  They will immediately see <strong className="text-slate-300">{boat.name}</strong> in
                  their sidebar next time they open InBoat.
                </p>
              </div>

              <button
                type="submit"
                disabled={inviting || !inviteEmail.trim()}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {inviting ? 'Adding Crew Member...' : 'Add to Boat'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};