import React from 'react';
import { Anchor, LogOut } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';

const AppContent: React.FC = () => {
  const { user, profile, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300">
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center">
              <Anchor className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg text-white">InBoat</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              {profile?.avatar_url && (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || 'User'}
                  className="w-8 h-8 rounded-full border border-slate-700"
                />
              )}
              <div className="hidden sm:block text-right">
                <p className="text-xs font-semibold text-white">
                  {profile?.full_name || user.email}
                </p>
                <p className="text-[11px] text-slate-400">{user.email}</p>
              </div>
            </div>

            <button
              onClick={signOut}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
          <h2 className="text-xl font-bold text-white mb-2">
            Welcome aboard, {profile?.full_name || 'Captain'}!
          </h2>
          <p className="text-sm text-slate-400">
            Authentication and Supabase profile sync are working. Ready for Step 5: Boats &amp;
            Shared Opportunity Feed.
          </p>
        </div>
      </main>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;