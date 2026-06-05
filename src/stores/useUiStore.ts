import { create } from 'zustand';
import type { RewardNotification, RewardNotificationType, CardRarity } from '@/types';
import type { Card } from '@/types';

// ─── Max visible notification stack depth ────────────────────────────────────
const MAX_NOTIFICATIONS = 4;

export interface LevelUpAnimationData {
  oldLevel: number;
  newLevel: number;
  rewards: string[];
  rewardCard: any | null;
}

export interface DrawRevealData {
  step: 'suspense' | 'revealed';
  card: Card | null;
  isGoldRush?: boolean;
}

interface UiState {
  // ── Navigation ──────────────────────────────────────────────────────────────
  activeTab: string;
  setActiveTab: (tab: string) => void;
  
  // ── Level Up Overlay ────────────────────────────────────────────────────────
  levelUpAnimationData: LevelUpAnimationData | null;
  setLevelUpAnimationData: (data: LevelUpAnimationData | null) => void;

  // ── Overlay Priority & Queuing ──────────────────────────────────────────────
  activeOverlay: string | null;
  overlayQueue: Array<{ type: string; data: any }>;
  setDetailModalOpen: (open: boolean) => void;
  setRevealOverlayOpen: (open: boolean) => void;
  processNextOverlay: () => void;

  // ── Draw Reveal Overlay (lifted to layout level) ───────────────────────────
  drawRevealData: DrawRevealData | null;
  setDrawRevealData: (data: DrawRevealData | null) => void;

  // ── Draw animation guard ─────────────────────────────────────────────────────
  isDrawAnimationPlaying: boolean;
  setDrawAnimationPlaying: (isPlaying: boolean) => void;

  // ── Scroll restoration ───────────────────────────────────────────────────────
  scrollPositions: Record<string, number>;
  setScrollPosition: (path: string, position: number) => void;

  // ── Legacy single-toast (preserved for backward compatibility) ───────────────
  toastMessage: string | null;
  toastType: 'success' | 'error' | 'info' | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;

  // ── Stage 8B: Notification Queue ─────────────────────────────────────────────
  /**
   * Active notification stack. Max MAX_NOTIFICATIONS items visible at once.
   * Items are ordered oldest-first (index 0 is oldest / bottom of visual stack).
   *
   * Future compatibility:
   *   - battle rewards
   *   - event rewards
   *   - daily bonuses
   *   - referral bonuses
   *   - level-up celebrations
   */
  notifications: RewardNotification[];

  /**
   * Suppression mode — when true, showNotification silently discards new items.
   * Activate during cinematic reveals so the reveal itself becomes the feedback.
   *
   * Future compatibility:
   *   - multi-draw reveal sequences
   *   - battle result cinematics
   *   - event spotlight reveals
   *   - silent reward inbox delivery
   */
  notificationsSuppressed: boolean;
  setNotificationsSuppressed: (suppressed: boolean) => void;

  showNotification: (
    type: RewardNotificationType,
    title: string,
    options?: {
      subtitle?: string;
      rarity?: CardRarity;
      amount?: number;
      duration?: number;
    }
  ) => string;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
}

let _notifCounter = 0;
const genId = () => `notif-${Date.now()}-${++_notifCounter}`;

export const useUiStore = create<UiState>((set, get) => ({
  // ── Navigation ──────────────────────────────────────────────────────────────
  activeTab: 'home',
  setActiveTab: (tab) => set({ activeTab: tab }),

  // ── Level Up Overlay ────────────────────────────────────────────────────────
  levelUpAnimationData: null,
  setLevelUpAnimationData: (data) => {
    if (data === null) {
      set({ levelUpAnimationData: null });
      if (get().activeOverlay === 'levelup') {
        set({ activeOverlay: null });
        get().processNextOverlay();
      }
      return;
    }

    const currentActive = get().activeOverlay;
    if (currentActive !== null && currentActive !== 'levelup') {
      // Something else is open, queue it!
      set((state) => ({
        overlayQueue: [...state.overlayQueue, { type: 'levelup', data }]
      }));
    } else {
      // Clear to show immediately
      set({ 
        activeOverlay: 'levelup',
        levelUpAnimationData: data 
      });
    }
  },

  // ── Overlay Priority & Queuing ──────────────────────────────────────────────
  activeOverlay: null,
  overlayQueue: [],

  setDetailModalOpen: (open) => {
    if (open) {
      set({ activeOverlay: 'detail' });
    } else {
      if (get().activeOverlay === 'detail') {
        set({ activeOverlay: null });
        get().processNextOverlay();
      }
    }
  },

  setRevealOverlayOpen: (open) => {
    if (open) {
      set({ activeOverlay: 'reveal' });
    } else {
      if (get().activeOverlay === 'reveal') {
        set({ activeOverlay: null });
        get().processNextOverlay();
      }
    }
  },

  processNextOverlay: () => {
    const queue = get().overlayQueue;
    if (queue.length === 0) return;

    const [next, ...remaining] = queue;
    set({ overlayQueue: remaining });

    if (next.type === 'levelup') {
      set({
        activeOverlay: 'levelup',
        levelUpAnimationData: next.data
      });
    }
  },

  // ── Draw Reveal Overlay ──────────────────────────────────────────────────────
  drawRevealData: null,
  setDrawRevealData: (data) => set({ drawRevealData: data }),

  // ── Draw animation guard ─────────────────────────────────────────────────────
  isDrawAnimationPlaying: false,
  setDrawAnimationPlaying: (isPlaying) => set({ isDrawAnimationPlaying: isPlaying }),

  // ── Scroll restoration ───────────────────────────────────────────────────────
  scrollPositions: {},
  setScrollPosition: (path, position) =>
    set((state) => ({
      scrollPositions: { ...state.scrollPositions, [path]: position },
    })),

  // ── Legacy single-toast (backward compatibility shim) ────────────────────────
  toastMessage: null,
  toastType: null,
  showToast: (message, type = 'info') => {
    set({ toastMessage: message, toastType: type });
    setTimeout(() => {
      set({ toastMessage: null, toastType: null });
    }, 3000);
  },
  clearToast: () => set({ toastMessage: null, toastType: null }),

  // ── Stage 8B: Notification Queue ─────────────────────────────────────────────
  notifications: [],
  notificationsSuppressed: false,

  setNotificationsSuppressed: (suppressed) => set({ notificationsSuppressed: suppressed }),

  showNotification: (type, title, options = {}) => {
    // Silently discard during suppression mode (e.g. recruitment reveal cinematics).
    // Notifications are NOT queued for later replay — the reveal is the feedback.
    if (get().notificationsSuppressed) return '';

    const id = genId();
    const duration = options.duration ?? 3500;

    const notification: RewardNotification = {
      id,
      type,
      title,
      subtitle: options.subtitle,
      rarity: options.rarity,
      amount: options.amount,
      duration,
      createdAt: Date.now(),
    };

    set((state) => {
      const current = state.notifications;
      // Enforce max stack depth — drop oldest if at cap
      const trimmed = current.length >= MAX_NOTIFICATIONS ? current.slice(1) : current;
      return { notifications: [...trimmed, notification] };
    });

    // Auto-dismiss after duration
    setTimeout(() => {
      get().dismissNotification(id);
    }, duration);

    return id;
  },

  dismissNotification: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    })),

  clearNotifications: () => set({ notifications: [] }),
}));
