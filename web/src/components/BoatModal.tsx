import React, { useState } from 'react';
import { Anchor, KeyRound, Plus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface BoatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (boatId: string) => void;
}

export const BoatModal: React.FC<BoatModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { user } = useAuth();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCreateBoat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;

    setLoading(true);
    setError(null);

    const { data: boat, error: boatError } = await supabase
      .from('boats')
      .insert({
        name: name.trim(),
        description: description.trim() || null,
        is_public: isPublic,
        created_by: user.id,
      })
      .select()
      .single();

    if (boatError || !boat) {
      setError(boatError?.message || 'Failed to create boat');
      setLoading(false);
      return;
    }

    const { error: memberError } = await supabase.from('boat_members').insert({
      boat_id: boat.id,
      user_id: user.id,
      role: 'captain',
    });

    if (memberError) {
      setError(memberError.message);
      setLoading(false);
      return;
    }

    setName('');
    setDescription('');
    setIsPublic(false);
    setLoading(false);
    onSuccess(boat.id);
    onClose();
  };

  const handleJoinBoat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;

    setLoading(true);
    setError(null);

    const { data: boatId, error: joinError } = await supabase.rpc('join_boat_by_code', {
      code: inviteCode.trim(),
    });

    if (joinError || !boatId) {
      setError('Invalid invite code. Please check with your crew.');
      setLoading(false);
      return;
    }

    setInviteCode('');
    setLoading(false);
    onSuccess(boatId as string);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Anchor className="w-5 h-5 text-sky-400" />
            <h3 className="font-bold text-white">Board a Boat</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-800 bg-slate-950/40">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError(null);
            }}
            className={`py-3 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'create'
                ? 'border-sky-400 text-sky-400 bg-sky-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Boat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setError(null);
            }}
            className={`py-3 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'join'
                ? 'border-sky-400 text-sky-400 bg-sky-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Join with Code</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
              {error}
            </div>
          )}

          {mode === 'create' ? (
            <form onSubmit={handleCreateBoat} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Boat Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. UWU ICT 22/23 Batch"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Sharing software engineering internships & part-time roles..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-0"
                />
                <span className="text-xs text-slate-400">
                  Make this Boat discoverable in Public Boats
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {loading ? 'Launching Boat...' : 'Launch Boat'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinBoat} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  8-Character Invite Code *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. a1b2c3d4"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {loading ? 'Joining Crew...' : 'Join Boat'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};