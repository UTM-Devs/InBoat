import React, { useState } from 'react';
import { Check, Copy, Globe, Lock, Users } from 'lucide-react';
import type { Boat, BoatMember } from '../types/database';

interface BoatHeaderProps {
  boat: Boat | null;
  members: BoatMember[];
  isPublicFeed: boolean;
}

export const BoatHeader: React.FC<BoatHeaderProps> = ({ boat, members, isPublicFeed }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (!boat) return;
    navigator.clipboard.writeText(boat.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isPublicFeed || !boat) {
    return (
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/40 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 mb-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Community Harbor</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Public Opportunities Feed</h1>
          <p className="text-sm text-slate-400 mt-1">
            Internships and part-time roles shared openly across all university crews.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
            {boat.is_public ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {boat.is_public ? 'Public Boat' : 'Private Boat'}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Users className="w-3.5 h-3.5" />
            {members.length} {members.length === 1 ? 'Crew Member' : 'Crew Members'}
          </span>
        </div>

        <h1 className="text-2xl font-bold text-white">{boat.name}</h1>
        {boat.description && <p className="text-sm text-slate-400 mt-1">{boat.description}</p>}
      </div>

      {/* Crew Avatars & Invite Code */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex -space-x-2">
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
              title={m.profiles?.full_name || 'Crew'}
              className="w-8 h-8 rounded-full border-2 border-slate-900 object-cover"
            />
          ))}
        </div>

        <button
          onClick={handleCopyCode}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-slate-300 transition-colors cursor-pointer"
          title="Copy Invite Code to share with friends"
        >
          <span className="text-slate-500">Invite:</span>
          <span className="font-bold text-sky-400">{boat.invite_code}</span>
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
      </div>
    </div>
  );
};