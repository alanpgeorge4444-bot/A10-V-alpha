import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { LoadingSpinner } from './Loading';
import { Database, ShieldCheck, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';

export const DevConnectionPanel: React.FC = () => {
  const isDev = import.meta.env.DEV;
  const [isOpen, setIsOpen] = React.useState(isDev);

  // TanStack Query executing connection checks
  const { data, isLoading, error } = useQuery({
    queryKey: ['supabase-connection-check'],
    queryFn: async () => {
      // 1. Fetching session verifies connection to Auth/REST gateways
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      // 2. Perform a head-query on profiles table to verify PostgreSQL REST routing.
      // Even if table doesn't exist yet, reaching the gateway is a valid connection!
      const { error: dbError } = await supabase
        .from('profiles')
        .select('*', { head: true, count: 'exact' });

      // If we got a network/CORS error, throw it. 
      // PostgreSQL relation errors (42P01) show the connection is successful but tables are empty.
      if (dbError && dbError.code === 'PGRST116') {
        // Single item mismatch is fine
      } else if (dbError && dbError.code !== '42P01') {
        throw dbError;
      }

      return {
        url: import.meta.env.VITE_SUPABASE_URL || 'Placeholder URL',
        authenticated: !!sessionData?.session,
      };
    },
    enabled: import.meta.env.DEV && isOpen,
  });

  if (!import.meta.env.DEV) return null;

  return (
    <div className="bg-slate-950/90 border border-slate-900 rounded-2xl shadow-xl overflow-hidden transition-all duration-300">
      {/* Header bar */}
      <button
        onClick={() => isDev && setIsOpen(!isOpen)}
        disabled={!isDev}
        className={`w-full px-4 py-3 flex items-center justify-between text-slate-350 ${
          isDev ? 'hover:text-slate-100 cursor-pointer' : 'cursor-not-allowed opacity-50'
        }`}
      >
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-500" />
          <span className="text-xs font-bold tracking-wide uppercase">
            Backend Dev Console {!isDev && '(Production Locked)'}
          </span>
        </div>
        {isDev && (isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />)}
      </button>

      {/* Main Body */}
      {isOpen && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-900/60 flex flex-col gap-3">
          {isLoading ? (
            <div className="flex items-center gap-3 py-1">
              <LoadingSpinner size="sm" />
              <span className="text-xs font-semibold text-slate-400">
                Checking Supabase Connection...
              </span>
            </div>
          ) : error ? (
            <div className="flex flex-col gap-2 p-3 bg-rose-950/20 border border-rose-900/40 rounded-xl">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Connection Failed
                </span>
              </div>
              <p className="text-[10px] font-mono text-rose-300 break-all leading-relaxed">
                {error instanceof Error ? error.message : JSON.stringify(error)}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 p-3 bg-emerald-950/20 border border-emerald-900/40 rounded-xl text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-xs font-black uppercase tracking-wider">
                  Supabase Connected Successfully
                </span>
              </div>

              {/* Dev specs */}
              <div className="flex flex-col gap-1 bg-slate-900/30 p-2.5 rounded-xl border border-slate-800/40 text-[9px] font-mono text-slate-400">
                <div className="flex justify-between">
                  <span>ENDPOINT:</span>
                  <span className="truncate max-w-[200px]">{data?.url}</span>
                </div>
                <div className="flex justify-between">
                  <span>SESSION STACK:</span>
                  <span>{data?.authenticated ? 'AUTHENTICATED' : 'ANONYMOUS'}</span>
                </div>
                <div className="flex justify-between">
                  <span>CLIENT INSTANCE:</span>
                  <span className="text-emerald-500">SINGLETON ACTIVE</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
