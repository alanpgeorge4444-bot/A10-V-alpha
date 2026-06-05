import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './routes';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { RouteLoadingFallback, NotFoundScreen } from '@/components/ui/Fallbacks';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRouteAnalytics } from '@/hooks/useRouteAnalytics';
import { profileService } from '@/services/profile/profileService';

// Lazy load screen pages to optimize initial bundle sizes
const Dashboard = lazy(() => import('@/pages/home'));
const Draw = lazy(() => import('@/pages/draw'));
const EventDraws = lazy(() => import('@/pages/draw/EventDraws'));
const Collection = lazy(() => import('@/pages/collection'));
const Squad = lazy(() => import('@/pages/squad'));
const Profile = lazy(() => import('@/pages/profile'));
const PublicProfile = lazy(() => import('@/pages/profile/PublicProfile'));
const DailyRewardsPage = lazy(() => import('@/pages/daily-rewards'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'));

// Admin pages and protection wrappers
const AdminProtectedRoute = lazy(() => import('@/components/layout/AdminProtectedRoute'));
const AdminLayout = lazy(() => import('@/components/layout/AdminLayout'));
const AdminDashboard = lazy(() => import('@/pages/admin'));
const AdminCardList = lazy(() => import('@/pages/admin/AdminCardList'));
const AdminCardCreate = lazy(() => import('@/pages/admin/AdminCardCreate'));
const AdminCardEdit = lazy(() => import('@/pages/admin/AdminCardEdit'));

/**
 * Route guard that prevents logged-in users from accessing authentication pages (LoginPage, SignupPage)
 */
const AuthRedirect: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading, isHydrated } = useAuthStore();

  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  if (isDev) {
    console.log('[DEV-DIAGNOSTIC] AuthRedirect check:', { isAuthenticated, isLoading, isHydrated });
  }

  if (isLoading || !isHydrated) {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] AuthRedirect: Auth state still hydrating/loading');
    }
    return <RouteLoadingFallback />;
  }

  if (isAuthenticated) {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] AuthRedirect: Already authenticated, redirecting to home');
    }
    return <Navigate to={ROUTES.HOME} replace />;
  }

  if (isDev) {
    console.log('[DEV-DIAGNOSTIC] AuthRedirect: Not authenticated, rendering child auth component');
  }
  return <>{children}</>;
};

export const AppRouter: React.FC = () => {
  const initializeAuth = useAuthStore((state) => state.initializeAuth);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.userId);

  // Invoke the page tracking analytics hook
  useRouteAnalytics();

  // Initialize authentication subscription on application mount
  useEffect(() => {
    const unsubscribe = initializeAuth();
    return () => {
      unsubscribe();
    };
  }, [initializeAuth]);

  // Periodically touch active timestamp for logged-in user
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    // Trigger immediately
    profileService.updateLastActive(userId);

    // Touch every 3 minutes
    const interval = setInterval(() => {
      profileService.updateLastActive(userId);
    }, 3 * 60 * 1000);

    return () => clearInterval(interval);
  }, [isAuthenticated, userId]);

  return (
    <AppLayout>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path={ROUTES.HOME} element={<Dashboard />} />
          <Route path={ROUTES.DRAW} element={<Draw />} />
          <Route path={ROUTES.EVENTS} element={<EventDraws />} />
          <Route path={ROUTES.COLLECTION} element={<Collection />} />
          
          {/* Public user card showcase links */}
          <Route path={ROUTES.PUBLIC_PROFILE} element={<PublicProfile />} />
          
          {/* Guest routes restricted to unauthenticated traffic */}
          <Route 
            path={ROUTES.LOGIN} 
            element={
              <AuthRedirect>
                <LoginPage />
              </AuthRedirect>
            } 
          />
          <Route 
            path={ROUTES.SIGNUP} 
            element={
              <AuthRedirect>
                <SignupPage />
              </AuthRedirect>
            } 
          />
          
          {/* Protected tactical and profile layers */}
          <Route 
            path={ROUTES.SQUAD} 
            element={
              <ProtectedRoute>
                <Squad />
              </ProtectedRoute>
            } 
          />
          <Route 
            path={ROUTES.PROFILE} 
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            } 
          />
          <Route 
            path={ROUTES.DAILY_REWARDS} 
            element={
              <ProtectedRoute>
                <DailyRewardsPage />
              </ProtectedRoute>
            } 
          />

          {/* Protected Admin Console and CRUD manager layout */}
          <Route
            path={ROUTES.ADMIN_DASHBOARD}
            element={
              <AdminProtectedRoute>
                <AdminLayout />
              </AdminProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="cards" element={<AdminCardList />} />
            <Route path="cards/create" element={<AdminCardCreate />} />
            <Route path="cards/:slug/edit" element={<AdminCardEdit />} />
          </Route>

          {/* Catch-all 404 Offside Screen */}
          <Route path="*" element={<NotFoundScreen />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
};
