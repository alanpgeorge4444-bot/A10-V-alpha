import React from 'react';
import { LoadingSpinner } from './Loading';
import { ShieldAlert, RefreshCw, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/**
 * Premium glassmorphic page-loading transition overlay
 */
export const RouteLoadingFallback: React.FC = () => {
  return (
    <div className="w-full h-dvh bg-slate-950 flex flex-col items-center justify-center gap-4 page-fade-in" role="status">
      <div className="relative flex items-center justify-center">
        {/* Soft radial aura glow */}
        <div className="absolute w-20 h-20 rounded-full bg-emerald-500/10 blur-xl animate-pulse" />
        <LoadingSpinner size="lg" className="relative z-10" />
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
          Loading Pitch
        </span>
        <span className="text-[10px] text-slate-400 font-mono animate-pulse">
          Syncing tactical parameters...
        </span>
      </div>
    </div>
  );
};

interface ErrorScreenProps {
  error?: Error;
  resetErrorBoundary?: () => void;
}

/**
 * Dynamic full-screen failure boundary when an unexpected crash occurs
 */
export const GlobalErrorScreen: React.FC<ErrorScreenProps> = ({
  error,
  resetErrorBoundary,
}) => {
  const handleReload = () => {
    if (resetErrorBoundary) {
      resetErrorBoundary();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="w-full min-h-dvh bg-slate-950 flex flex-col items-center justify-center p-6 text-center gap-6 page-fade-in">
      <div className="w-16 h-16 rounded-full bg-rose-950/40 border border-rose-800/40 flex items-center justify-center text-rose-500 shadow-lg shadow-rose-950/20">
        <ShieldAlert className="w-8 h-8 animate-bounce" />
      </div>

      <div className="flex flex-col gap-2 max-w-[280px]">
        <h2 className="text-lg font-black text-white uppercase tracking-tight">
          System Collision
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          An unexpected scripting exception crashed the tactical interface.
        </p>
      </div>

      {error && (
        <div className="w-full max-w-[320px] bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl font-mono text-[9px] text-rose-300 text-left overflow-x-auto max-h-[120px] scrollbar-none">
          {error.message || String(error)}
        </div>
      )}

      <button
        onClick={handleReload}
        className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white text-xs rounded-xl shadow-lg shadow-emerald-950/20 active:scale-95 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Re-simulate Client</span>
      </button>
    </div>
  );
};

export const NotFoundScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="w-full min-h-dvh bg-slate-950 flex flex-col items-center justify-center p-6 text-center gap-6 page-fade-in relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#064e3b_0%,#022c22_60%,#020617_100%)] opacity-40 pointer-events-none" />
      <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shadow-lg z-10">
        <Compass className="w-8 h-8 animate-pulse" />
      </div>
      <div className="flex flex-col gap-2 max-w-[280px] z-10">
        <h2 className="text-xl font-black text-white uppercase tracking-tight">
          OFFSIDE! (404)
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          The requested page is out of bounds or doesn't exist.
        </p>
      </div>
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white text-xs rounded-xl shadow-lg active:scale-95 transition-all duration-150 z-10 outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <span>Back to Pitch</span>
      </button>
    </div>
  );
};
