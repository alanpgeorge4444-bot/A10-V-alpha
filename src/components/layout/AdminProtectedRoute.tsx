import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUserStore } from '@/stores/useUserStore';
import { LoadingSpinner } from '@/components/ui/Loading';
import { logger } from '@/utils/logger';

interface AdminProtectedRouteProps {
  children: React.ReactNode;
}

export const AdminProtectedRoute: React.FC<AdminProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading, isHydrated } = useAuthStore();
  const { profile, isLoading: userLoading } = useUserStore();
  const location = useLocation();

  const isLoading = authLoading || userLoading || !isHydrated;

  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Admin route accessed', { path: location.pathname });
    }

    if (!isAuthenticated) {
      logger.warn('AUTH', `Admin access restricted: Path "${location.pathname}" requires authentication. Redirecting.`);
      if (isDev) {
        console.log(`[DEV-DIAGNOSTIC] Admin access denied: unauthenticated user trying to access ${location.pathname}`);
      }
    } else if (!profile || profile.role !== 'admin') {
      logger.warn('AUTH', `Admin access denied: User "${profile?.username}" has role "${profile?.role}". Access denied.`);
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Admin access denied', { username: profile?.username, role: profile?.role });
      }
    } else {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Admin role verified', { username: profile.username });
      }
    }
  }, [isAuthenticated, isLoading, profile, location.pathname, isDev]);

  if (isLoading) {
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
    const redirectUrl = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;
    return <Navigate to={redirectUrl} replace />;
  }

  if (profile?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default AdminProtectedRoute;
