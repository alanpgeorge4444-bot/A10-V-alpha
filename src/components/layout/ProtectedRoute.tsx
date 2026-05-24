import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { LoadingSpinner } from '@/components/ui/Loading';
import { logger } from '@/utils/logger';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, isHydrated } = useAuthStore();
  const location = useLocation();

  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  useEffect(() => {
    if (isLoading || !isHydrated) {
      logger.debug('AUTH', 'Verifying user auth session status in ProtectedRoute...');
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] ProtectedRoute: Verifying user auth session status...');
      }
    } else if (!isAuthenticated) {
      logger.warn('AUTH', `Access restricted: Path "${location.pathname}" requires authentication. Redirecting.`);
      if (isDev) {
        console.log(`[DEV-DIAGNOSTIC] ProtectedRoute: Access restricted for path "${location.pathname}". Redirecting to /login.`);
      }
    } else {
      logger.debug('AUTH', `Access granted: Active session. Path: "${location.pathname}"`);
      if (isDev) {
        console.log(`[DEV-DIAGNOSTIC] ProtectedRoute: Access granted for path "${location.pathname}".`);
      }
    }
  }, [isAuthenticated, isLoading, isHydrated, location.pathname, isDev]);

  // Handle loading and hydration state to avoid screen flickering
  if (isLoading || !isHydrated) {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] ProtectedRoute: Rendering security verification screen');
    }
    return (
      <div className="w-full h-dvh bg-slate-950 flex flex-col items-center justify-center gap-4 page-fade-in" role="status">
        <div className="relative">
          <div className="absolute w-12 h-12 rounded-full bg-emerald-500/10 blur-md animate-pulse" />
          <LoadingSpinner size="md" className="relative z-10" />
        </div>
        <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-mono font-semibold">
          Verifying security...
        </span>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirect to login page and preserve the navigation target in query parameters
    const redirectUrl = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;
    if (isDev) {
      console.log(`[DEV-DIAGNOSTIC] ProtectedRoute: Redirecting to ${redirectUrl}`);
    }
    return <Navigate to={redirectUrl} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
