import React, { useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useUiStore } from '@/stores/useUiStore';
import { useUserStore } from '@/stores/useUserStore';
import { BottomNav } from '../navigation/BottomNav';
import { AppHeader } from '../navigation/AppHeader';
import { RewardNotificationStack } from '../ui/RewardNotificationStack';
import { LevelUpOverlay } from '../progression/LevelUpOverlay';
import { DrawRevealOverlay } from '../progression/DrawRevealOverlay';
import { StarterOnboardingPopup } from '../progression/StarterOnboardingPopup';
import { BattleSimulationOverlay } from '../battle/BattleSimulationOverlay';
import { ROUTES, ROUTE_CONFIGS } from '@/constants';

interface LayoutProps {
  children: React.ReactNode;
}

// 1. MobileContainer: Constrains the viewport on desktop and acts as native screen on mobile
export const MobileContainer: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="w-full max-w-[480px] h-dvh mx-auto bg-slate-950 text-slate-100 flex flex-col justify-between overflow-hidden relative shadow-[0_0_50px_rgba(0,0,0,0.8)] border-x border-slate-900">
      {children}
    </div>
  );
};

// 2. PageContainer: Standardized padding structure inside pages supporting scrolls and scroll restoration
export const PageContainer: React.FC<{ children: React.ReactNode; className?: string }> = ({ 
  children, 
  className = '' 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const scrollPositions = useUiStore((state) => state.scrollPositions);
  const setScrollPosition = useUiStore((state) => state.setScrollPosition);

  // Restore scroll on page transition mount
  useEffect(() => {
    const savedScroll = scrollPositions[location.pathname] || 0;
    if (containerRef.current) {
      containerRef.current.scrollTop = savedScroll;
    }
  }, [location.pathname]);

  const handleScroll = () => {
    if (containerRef.current) {
      setScrollPosition(location.pathname, containerRef.current.scrollTop);
    }
  };

  return (
    <main 
      ref={containerRef}
      onScroll={handleScroll}
      data-page-scroll="true"
      className={`flex-1 overflow-y-auto px-4 pt-[calc(4.5rem+env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] scrollbar-none overscroll-contain select-none page-fade-in ${className}`}
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      {children}
    </main>
  );
};

// 3. AppLayout: coordinates static headers, navigation bars, and toast overlays
export const AppLayout: React.FC<LayoutProps> = ({ children }) => {
  const { toastMessage, toastType, drawRevealData, setDrawRevealData, setDrawAnimationPlaying, setRevealOverlayOpen, setNotificationsSuppressed } = useUiStore();
  const location = useLocation();
  const navigate = useNavigate();
  const profile = useUserStore((state) => state.profile);
  const checkReferralVerification = useUserStore((state) => state.checkReferralVerification);

  useEffect(() => {
    if (profile) {
      checkReferralVerification();
    }
  }, [profile, checkReferralVerification]);

  const currentRoute = Object.values(ROUTE_CONFIGS).find((cfg) => {
    if (cfg.path.includes(':')) {
      const basePattern = cfg.path.split('/:')[0];
      return location.pathname.startsWith(basePattern + '/');
    }
    return cfg.path === location.pathname;
  }) || {
    hideNav: false,
  };

  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';
  const hideNav = currentRoute.hideNav || isAuthPage;
  const isAdminPage = location.pathname.startsWith('/admin');

  if (isAdminPage) {
    return (
      <MobileContainer>
        {children}
        
        {/* Toast Overlay for admin alerts */}
        {toastMessage && (
          <div className="absolute left-4 right-4 z-50 top-6">
            <div className={`p-3.5 rounded-xl border backdrop-blur-md text-xs font-semibold shadow-lg text-center transition-all ${
              toastType === 'success' 
                ? 'bg-emerald-950/80 border-emerald-800 text-emerald-300' 
                : toastType === 'error'
                  ? 'bg-rose-950/80 border-rose-800 text-rose-300' 
                  : 'bg-slate-900/90 border-slate-700 text-slate-200'
            }`}>
              {toastMessage}
            </div>
          </div>
        )}
      </MobileContainer>
    );
  }

  return (
    <MobileContainer>
      {/* Centralized Dynamic Header */}
      <AppHeader />

      {/* Primary Page Canvas */}
      {children}

      {/* Global Bottom Navigation Tab bar */}
      {!hideNav && <BottomNav />}
      
      {/* Level Up Celebration Overlay */}
      <LevelUpOverlay />

      {/* Draw Recruit Reveal Overlay — rendered at layout level to preserve scroll position */}
      <DrawRevealOverlay
        step={drawRevealData?.step ?? 'idle' as any}
        card={drawRevealData?.card ?? null}
        isGoldRush={!!drawRevealData?.isGoldRush}
        onContinue={() => {
          setDrawRevealData(null);
          setDrawAnimationPlaying(false);
          setNotificationsSuppressed(false);
          setRevealOverlayOpen(false);
        }}
        onViewCollection={() => {
          setDrawRevealData(null);
          setDrawAnimationPlaying(false);
          setNotificationsSuppressed(false);
          setRevealOverlayOpen(false);
          navigate(ROUTES.COLLECTION);
        }}
      />

      {/* Starter Squad Onboarding Popup — shown once after claiming starter pack */}
      <StarterOnboardingPopup />

      {/* Battle Simulation Overlay — rendered at layout level (same as DrawRevealOverlay).
           Uses absolute inset-0 to stay contained inside MobileContainer (position:relative),
           preserving scroll context and preventing forced viewport reflow. */}
      <BattleSimulationOverlay />

      {/* Stage 8B: Reward Notification Stack (rarity-aware, queued, auto-dismiss) */}
      <RewardNotificationStack />

      {/* Legacy single-slot Toast Overlay (preserved for squad / system messages) */}
      {toastMessage && (
        <div className={`absolute left-4 right-4 z-50 ${isAuthPage ? 'top-6' : 'top-18'}`}>
          <div className={`p-3.5 rounded-xl border backdrop-blur-md text-xs font-semibold shadow-lg text-center transition-all ${
            toastType === 'success' 
              ? 'bg-emerald-950/80 border-emerald-800 text-emerald-300' 
              : toastType === 'error'
                ? 'bg-rose-950/80 border-rose-800 text-rose-300' 
                : 'bg-slate-900/90 border-slate-700 text-slate-200'
          }`}>
            {toastMessage}
          </div>
        </div>
      )}
    </MobileContainer>
  );
};
