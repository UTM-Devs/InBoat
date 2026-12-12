import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Bell,
  BellOff,
  Compass,
  Globe,
  Kanban,
  LogOut,
  Plus,
  Send,
  Ship,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { supabase } from './lib/supabase';
import type { Boat, BoatMember, JobType, Opportunity } from './types/database';
import { BoatModal } from './components/BoatModal';
import { BoatHeader } from './components/BoatHeader';
import { DropOpportunityModal } from './components/DropOpportunityModal';
import { OpportunityCard } from './components/OpportunityCard';
import { MyPipelineView } from './components/MyPipelineView';
import { BrandLogo } from './components/BrandLogo';
import {
  requestCrewNotificationPermission,
  triggerCrewNotification,
} from './lib/notifications';

const Workspace: React.FC = () => {
  const { user, profile, loading, signOut } = useAuth();
  const [boats, setBoats] = useState<Boat[]>([]);
  const [selectedBoatId, setSelectedBoatId] = useState<string>('public');
  const [members, setMembers] = useState<BoatMember[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | JobType>('ALL');
  const [isBoatModalOpen, setIsBoatModalOpen] = useState(false);
  const [isDropModalOpen, setIsDropModalOpen] = useState(false);
  const [boatsLoading, setBoatsLoading] = useState(true);
  const [feedLoading, setFeedLoading] = useState(true);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );

  const userBoatsRef = useRef<Boat[]>([]);
  useEffect(() => {
    userBoatsRef.current = boats;
  }, [boats]);

  const handleEnableNotifications = async () => {
    const result = await requestCrewNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      void triggerCrewNotification(
        'InBoat Crew Alerts Active',
        'You will now receive instant notifications whenever your crew drops or updates roles.'
      );
    }
  };

  const loadUserBoats = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('boat_members')
      .select('boat_id, boats(*)')
      .eq('user_id', userId);

    if (!error && data) {
      const userBoats = data
        .map((row: { boats: Boat | Boat[] | null }) =>
          Array.isArray(row.boats) ? row.boats[0] : row.boats
        )
        .filter((b): b is Boat => Boolean(b));

      setBoats(userBoats);
    }
    setBoatsLoading(false);
  }, []);

  const refreshMembers = useCallback(async (boatId: string) => {
    if (boatId === 'public' || boatId === 'pipeline') {
      setMembers([]);
      return;
    }
    const { data } = await supabase
      .from('boat_members')
      .select('*, profiles(*)')
      .eq('boat_id', boatId);

    if (data) {
      setMembers(data as BoatMember[]);
    }
  }, []);

  const loadFeed = useCallback(async (boatId: string) => {
    if (boatId === 'pipeline') return;
    let query = supabase
      .from('opportunities')
      .select(
        `
        *,
        profiles:posted_by(*),
        applications(*, profiles(*)),
        intel_comments(*, profiles(*))
      `
      )
      .order('created_at', { ascending: false });

    if (boatId === 'public') {
      query = query.eq('is_public', true);
    } else {
      query = query.eq('boat_id', boatId);
    }

    const { data, error } = await query;
    if (!error && data) {
      setOpportunities(data as Opportunity[]);
    }
    setFeedLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    const initBoats = async () => {
      const { data, error } = await supabase
        .from('boat_members')
        .select('boat_id, boats(*)')
        .eq('user_id', user.id);

      if (!isMounted) return;
      if (!error && data) {
        const userBoats = data
          .map((row: { boats: Boat | Boat[] | null }) =>
            Array.isArray(row.boats) ? row.boats[0] : row.boats
          )
          .filter((b): b is Boat => Boolean(b));

        setBoats(userBoats);
      }
      setBoatsLoading(false);
    };

    void initBoats();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Global Crew Notifications Listener across all Boats the user belongs to
  useEffect(() => {
    if (!user) return;

    const crewNotifyChannel = supabase
      .channel(`inboat-crew-alerts-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'opportunities' },
        (payload) => {
          const newOpp = payload.new as {
            posted_by: string;
            boat_id: string | null;
            company_name: string;
            role_title: string;
            is_public: boolean;
          };
          if (newOpp.posted_by === user.id) return;

          const matchedBoat = userBoatsRef.current.find((b) => b.id === newOpp.boat_id);
          if (matchedBoat || newOpp.is_public) {
            const sourceName = matchedBoat ? matchedBoat.name : 'Public Harbor';
            void triggerCrewNotification(
              `New Role in ${sourceName}`,
              `${newOpp.role_title} @ ${newOpp.company_name} was just dropped by your crew!`
            );
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'applications' },
        async (payload) => {
          const appRow = payload.new as {
            user_id?: string;
            opportunity_id?: string;
            status?: string;
            is_status_public?: boolean;
          };
          if (!appRow?.user_id || appRow.user_id === user.id || !appRow.is_status_public) return;

          const { data: opp } = await supabase
            .from('opportunities')
            .select('boat_id, company_name, role_title')
            .eq('id', appRow.opportunity_id)
            .maybeSingle();

          const matchedBoat = userBoatsRef.current.find((b) => b.id === opp?.boat_id);
          if (matchedBoat && opp) {
            void triggerCrewNotification(
              `Crew Pulse • ${matchedBoat.name}`,
              `A crew member updated status to "${appRow.status}" for ${opp.role_title} @ ${opp.company_name}`
            );
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'intel_comments' },
        async (payload) => {
          const commentRow = payload.new as {
            user_id: string;
            opportunity_id: string;
            content: string;
          };
          if (commentRow.user_id === user.id) return;

          const { data: opp } = await supabase
            .from('opportunities')
            .select('boat_id, company_name, role_title')
            .eq('id', commentRow.opportunity_id)
            .maybeSingle();

          const matchedBoat = userBoatsRef.current.find((b) => b.id === opp?.boat_id);
          if (matchedBoat && opp) {
            void triggerCrewNotification(
              `New Intel • ${opp.company_name}`,
              `${opp.role_title}: "${commentRow.content.slice(0, 70)}"`
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(crewNotifyChannel);
    };
  }, [user]);

  useEffect(() => {
    if (!user || selectedBoatId === 'pipeline') return;
    let isMounted = true;

    const initBoatData = async () => {
      if (selectedBoatId === 'public') {
        if (isMounted) setMembers([]);
      } else {
        const { data: memberData } = await supabase
          .from('boat_members')
          .select('*, profiles(*)')
          .eq('boat_id', selectedBoatId);

        if (isMounted && memberData) {
          setMembers(memberData as BoatMember[]);
        }
      }

      if (isMounted) setFeedLoading(true);
      let query = supabase
        .from('opportunities')
        .select(
          `
          *,
          profiles:posted_by(*),
          applications(*, profiles(*)),
          intel_comments(*, profiles(*))
        `
        )
        .order('created_at', { ascending: false });

      if (selectedBoatId === 'public') {
        query = query.eq('is_public', true);
      } else {
        query = query.eq('boat_id', selectedBoatId);
      }

      const { data: oppData } = await query;
      if (isMounted) {
        if (oppData) setOpportunities(oppData as Opportunity[]);
        setFeedLoading(false);
      }
    };

    void initBoatData();

    const channel = supabase
      .channel(`inboat-live-${selectedBoatId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'opportunities' },
        () => void loadFeed(selectedBoatId)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'applications' },
        () => void loadFeed(selectedBoatId)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'intel_comments' },
        () => void loadFeed(selectedBoatId)
      )
      .subscribe();

    return () => {
      isMounted = false;
      void supabase.removeChannel(channel);
    };
  }, [user, selectedBoatId, loadFeed]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center text-slate-300">
        <div className="flex items-center gap-3">
          <Anchor className="w-6 h-6 text-sky-400 animate-bounce" />
          <span className="text-sm font-medium">Boarding InBoat...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const activeBoat = boats.find((b) => b.id === selectedBoatId) || null;
  const filteredOpportunities =
    typeFilter === 'ALL'
      ? opportunities
      : opportunities.filter((opp) => opp.job_type === typeFilter);

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col md:flex-row">
      {/* Apple-Inspired Frosted Glass Sidebar */}
      <aside className="w-full md:w-68 border-b md:border-b-0 md:border-r border-white/[0.07] bg-white/[0.02] backdrop-blur-2xl flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Header */}
          <div className="px-5 h-16 border-b border-white/[0.06] flex items-center justify-between">
            <BrandLogo size="md" />

            <button
              onClick={() => void handleEnableNotifications()}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                notifPermission === 'granted'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-sky-400'
              }`}
              title={
                notifPermission === 'granted'
                  ? 'Crew Notifications Enabled'
                  : 'Enable Crew Push Notifications'
              }
            >
              {notifPermission === 'granted' ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation */}
          <div className="p-4 space-y-6">
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Workspace
              </p>
              <button
                onClick={() => setSelectedBoatId('pipeline')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  selectedBoatId === 'pipeline'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Kanban className="w-4 h-4" />
                <span>My Pipeline</span>
              </button>

              <button
                onClick={() => setSelectedBoatId('public')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  selectedBoatId === 'public'
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/20 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Public Harbor</span>
              </button>
            </div>

            {/* User Boats */}
            <div>
              <div className="px-2.5 flex items-center justify-between mb-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Your Boats
                </p>
                <button
                  onClick={() => setIsBoatModalOpen(true)}
                  className="p-1 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
                  title="Create or Join a Boat"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {boatsLoading ? (
                <p className="px-3 text-xs text-slate-500">Loading crew...</p>
              ) : boats.length === 0 ? (
                <button
                  onClick={() => setIsBoatModalOpen(true)}
                  className="w-full p-3 rounded-xl border border-dashed border-white/10 hover:border-sky-500/40 text-xs text-slate-400 hover:text-sky-400 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create or Join a Boat</span>
                </button>
              ) : (
                <div className="space-y-1">
                  {boats.map((boat) => (
                    <button
                      key={boat.id}
                      onClick={() => setSelectedBoatId(boat.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                        selectedBoatId === boat.id
                          ? 'bg-sky-500/15 text-sky-300 border border-sky-500/20 shadow-sm'
                          : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <Ship className="w-4 h-4 shrink-0" />
                      <span className="truncate">{boat.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={
                profile?.avatar_url ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  profile?.full_name || 'User'
                )}&background=0ea5e9&color=fff`
              }
              alt={profile?.full_name || 'User'}
              className="w-8 h-8 rounded-full border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {profile?.full_name || user.email}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <button
            onClick={signOut}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/[0.05] transition-colors shrink-0 cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8 space-y-6">
        {selectedBoatId === 'pipeline' ? (
          <MyPipelineView />
        ) : (
          <>
            <BoatHeader
              boat={activeBoat}
              members={members}
              isPublicFeed={selectedBoatId === 'public'}
              onMemberAdded={() => void refreshMembers(selectedBoatId)}
            />

            {/* Feed Action Bar & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5 bg-white/[0.03] p-1 rounded-2xl border border-white/[0.07]">
                {(['ALL', 'Internship', 'Part-Time', 'Full-Time', 'Freelance'] as const).map(
                  (tab) => (
                    <button
                      key={tab}
                      onClick={() => setTypeFilter(tab)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        typeFilter === tab
                          ? 'bg-white/10 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab === 'ALL' ? 'All Roles' : tab}
                    </button>
                  )
                )}
              </div>

              <button
                onClick={() => setIsDropModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-all shadow-lg shadow-sky-500/20 cursor-pointer active:scale-[0.98]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Drop Opportunity</span>
              </button>
            </div>

            {/* Feed List */}
            {feedLoading ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Loading opportunities...
              </div>
            ) : filteredOpportunities.length === 0 ? (
              <div className="p-12 rounded-[24px] bg-white/[0.02] border border-dashed border-white/10 text-center space-y-3">
                <Compass className="w-8 h-8 text-sky-400 mx-auto opacity-80" />
                <h3 className="text-base font-semibold text-white">No opportunities dropped yet</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Found a great internship or part-time opening? Drop it here so your crew can apply
                  together!
                </p>
                <button
                  onClick={() => setIsDropModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500/15 text-sky-300 border border-sky-500/20 text-xs font-semibold hover:bg-sky-500/25 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Drop the First Opportunity</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOpportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    onRefresh={() => void loadFeed(selectedBoatId)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <BoatModal
        isOpen={isBoatModalOpen}
        onClose={() => setIsBoatModalOpen(false)}
        onSuccess={(newBoatId) => {
          void loadUserBoats(user.id);
          setSelectedBoatId(newBoatId);
        }}
      />

      <DropOpportunityModal
        key={selectedBoatId}
        isOpen={isDropModalOpen}
        onClose={() => setIsDropModalOpen(false)}
        boats={boats}
        defaultBoatId={selectedBoatId === 'pipeline' ? 'public' : selectedBoatId}
        onSuccess={() => void loadFeed(selectedBoatId)}
      />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <Workspace />
    </AuthProvider>
  );
}

export default App;