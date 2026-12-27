import { create } from 'zustand';

export type StatusMode = 'fullscreen' | 'inline' | 'button';

export type NetworkConnectivityState = 'online' | 'offline' | 'unstable' | 'restored';

export interface StatusOperation {
  key: string;
  mode: StatusMode;
  category:
    | 'auth'
    | 'navigation'
    | 'network'
    | 'translation'
    | 'scanner'
    | 'vault'
    | 'settings'
    | 'workspace';
  title: string;
  messages: string[];
  startedAt: number;
  silent?: boolean;
  error?: string | null;
  retryable?: boolean;
  onRetry?: () => void;
  onDismiss?: () => void;
}

interface SafeRetryEntry {
  key: string;
  fn: () => void | Promise<void>;
}

const OFFLINE_MESSAGES = [
  "Oops! Looks like you've lost your connection.",
  'Your internet connection seems to be taking a break.',
  'Waiting for your network...',
  'Trying to reconnect...',
];

const RESTORED_MESSAGES = ['Connection restored!', 'Checking pending workspace sync...'];

let navGateTimerId: number | null = null;
let navSafetyTimerId: number | null = null;
let restoredTimerId: number | null = null;
let offlineProbeTimerId: number | null = null;
let listenersBound = false;
let connectivityCheckInFlight: Promise<boolean> | null = null;

function ensureOfflineProbe(verifyFn: () => Promise<boolean>, active: boolean) {
  if (typeof window === 'undefined') return;
  if (!active) {
    if (offlineProbeTimerId !== null) {
      window.clearInterval(offlineProbeTimerId);
      offlineProbeTimerId = null;
    }
    return;
  }
  if (offlineProbeTimerId === null) {
    offlineProbeTimerId = window.setInterval(() => {
      void verifyFn();
    }, 4500);
  }
}

interface StatusStoreState {
  operations: Record<string, StatusOperation>;
  navGateActive: boolean;
  navMinPending: boolean;
  navGateKey: number;
  routeLoadingCount: number;
  networkState: NetworkConnectivityState;
  networkMessage: string | null;
  networkIssueCount: number;
  safeRetryQueue: SafeRetryEntry[];
  offlineOverlayDismissed: boolean;

  startOperation: (op: Omit<StatusOperation, 'startedAt'>) => void;
  updateOperation: (key: string, patch: Partial<Omit<StatusOperation, 'key'>>) => void;
  finishOperation: (key: string) => void;
  incrementRouteLoading: () => void;
  decrementRouteLoading: () => void;
  runPetGateNavigation: (onComplete: () => void) => void;
  cancelPetGateNavigation: () => void;

  setNetworkState: (state: NetworkConnectivityState, message?: string | null) => void;
  dismissOfflineOverlay: () => void;
  verifyConnectivity: () => Promise<boolean>;
  reportNetworkFailure: (err: unknown, safeRetryKey?: string, safeRetryFn?: () => void | Promise<void>) => boolean;
  reportNetworkSuccess: () => void;
  initNetworkListeners: () => () => void;
}

function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!err) return false;
  const msg = (
    err instanceof Error ? `${err.name} ${err.message}` : String(err)
  ).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('err_internet_disconnected') ||
    msg.includes('err_name_not_resolved') ||
    msg.includes('dns') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('net::') ||
    msg.includes('fetch') && msg.includes('network')
  );
}

const ROUTE_TRANSITION_META: Record<string, { title: string; messages: string[] }> = {
  '/language': {
    title: 'Opening Language Matrix',
    messages: ['Preparing your Language Matrix...', 'Loading units & voice studio...'],
  },
  '/planner': {
    title: 'Opening Smart Planner',
    messages: ['Loading your goals & schedule...', 'Almost ready...'],
  },
  '/scanner': {
    title: 'Opening Document Scanner',
    messages: ['Preparing camera & OCR engine...', 'Setting up document workspace...'],
  },
  '/vault': {
    title: 'Opening Document Vault',
    messages: ['Unlocking your document folders...', 'Fetching stored files...'],
  },
  '/profile': {
    title: 'Opening Profile',
    messages: ['Loading your streaks & progress...', 'Preparing profile summary...'],
  },
  '/settings': {
    title: 'Opening Settings',
    messages: ['Applying your preferences...'],
  },
};

export const useStatusStore = create<StatusStoreState>((set, get) => ({
  operations: {},
  navGateActive: false,
  navMinPending: false,
  navGateKey: 0,
  routeLoadingCount: 0,
  networkState:
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online',
  networkMessage:
    typeof navigator !== 'undefined' && navigator.onLine === false
      ? OFFLINE_MESSAGES[0]
      : null,
  networkIssueCount: 0,
  safeRetryQueue: [],
  offlineOverlayDismissed: false,

  startOperation: (op) =>
    set((state) => ({
      operations: {
        ...state.operations,
        [op.key]: {
          ...op,
          startedAt: Date.now(),
        },
      },
    })),

  updateOperation: (key, patch) =>
    set((state) => {
      const existing = state.operations[key];
      if (!existing) return state;
      return {
        operations: {
          ...state.operations,
          [key]: { ...existing, ...patch },
        },
      };
    }),

  finishOperation: (key) =>
    set((state) => {
      if (!(key in state.operations)) return state;
      const next = { ...state.operations };
      delete next[key];
      return { operations: next };
    }),

  incrementRouteLoading: () =>
    set((state) => ({
      routeLoadingCount: state.routeLoadingCount + 1,
    })),

  decrementRouteLoading: () =>
    set((state) => {
      const nextCount = Math.max(0, state.routeLoadingCount - 1);
      if (nextCount === 0 && state.navGateActive && !state.navMinPending) {
        if (navSafetyTimerId !== null && typeof window !== 'undefined') {
          window.clearTimeout(navSafetyTimerId);
          navSafetyTimerId = null;
        }
        return { routeLoadingCount: 0, navGateActive: false };
      }
      return { routeLoadingCount: nextCount };
    }),

  runPetGateNavigation: (onComplete) => {
    if (typeof window === 'undefined') {
      onComplete();
      return;
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const minPassMs = reduced ? 160 : 720;

    // Clear previous timers on rapid clicks so the single running pet keeps gliding seamlessly
    if (navGateTimerId !== null) {
      window.clearTimeout(navGateTimerId);
      navGateTimerId = null;
    }
    if (navSafetyTimerId !== null) {
      window.clearTimeout(navSafetyTimerId);
      navSafetyTimerId = null;
    }

    set((s) => ({
      navGateActive: true,
      navMinPending: true,
      // Only increment key on initial activation so rapid clicks reuse the exact same pet DOM node
      navGateKey: s.navGateActive ? s.navGateKey : s.navGateKey + 1,
    }));

    // Trigger route navigation / lazy import immediately in background with zero artificial delay
    queueMicrotask(() => {
      try {
        onComplete();
      } catch (err) {
        console.error('Navigation callback error:', err);
        get().cancelPetGateNavigation();
      }
    });

    navGateTimerId = window.setTimeout(() => {
      navGateTimerId = null;
      const state = get();
      if (state.routeLoadingCount === 0) {
        if (navSafetyTimerId !== null) {
          window.clearTimeout(navSafetyTimerId);
          navSafetyTimerId = null;
        }
        set({ navMinPending: false, navGateActive: false });
      } else {
        set({ navMinPending: false });
      }
    }, minPassMs);

    // Safety guard prevents indefinite running if a route load stalls unexpectedly
    navSafetyTimerId = window.setTimeout(() => {
      navSafetyTimerId = null;
      if (navGateTimerId !== null) {
        window.clearTimeout(navGateTimerId);
        navGateTimerId = null;
      }
      set({ navMinPending: false, navGateActive: false, routeLoadingCount: 0 });
    }, 15000);
  },

  cancelPetGateNavigation: () => {
    if (typeof window !== 'undefined') {
      if (navGateTimerId !== null) {
        window.clearTimeout(navGateTimerId);
        navGateTimerId = null;
      }
      if (navSafetyTimerId !== null) {
        window.clearTimeout(navSafetyTimerId);
        navSafetyTimerId = null;
      }
    }
    set({ navMinPending: false, navGateActive: false });
  },

  setNetworkState: (networkState, networkMessage = null) => {
    set((state) => ({
      networkState,
      networkMessage,
      offlineOverlayDismissed:
        networkState === 'offline' ? false : state.offlineOverlayDismissed,
    }));
    ensureOfflineProbe(
      get().verifyConnectivity,
      networkState === 'offline' || networkState === 'unstable'
    );
  },

  dismissOfflineOverlay: () => set({ offlineOverlayDismissed: true }),

  verifyConnectivity: async () => {
    if (connectivityCheckInFlight) return connectivityCheckInFlight;

    connectivityCheckInFlight = (async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4000);
      try {
        // Bypass SW & HTTP cache via query param so connectivity test probes the live network
        const res = await fetch(`/manifest.webmanifest?ping=${Date.now()}`, {
          method: 'HEAD',
          cache: 'no-store',
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (!res.ok && res.status >= 500) {
          set({
            networkState: 'unstable',
            networkMessage: 'Server seems temporarily unreachable. Trying to reconnect...',
            offlineOverlayDismissed: false,
          });
          ensureOfflineProbe(get().verifyConnectivity, true);
          return false;
        }

        const wasOfflineOrUnstable =
          get().networkState === 'offline' || get().networkState === 'unstable';
        const retriesToRun = [...get().safeRetryQueue];
        ensureOfflineProbe(get().verifyConnectivity, false);

        if (wasOfflineOrUnstable) {
          set({
            networkState: 'restored',
            networkMessage: RESTORED_MESSAGES[0],
            safeRetryQueue: [],
            offlineOverlayDismissed: false,
          });

          if (restoredTimerId !== null) window.clearTimeout(restoredTimerId);
          restoredTimerId = window.setTimeout(() => {
            restoredTimerId = null;
            if (get().networkState === 'restored') {
              set({ networkState: 'online', networkMessage: null, networkIssueCount: 0 });
            }
          }, 2600);

          // Automatically retry ONLY explicitly flagged idempotent read/sync operations
          for (const item of retriesToRun) {
            try {
              await item.fn();
            } catch {
              // Individual retry errors stay isolated
            }
          }
        } else {
          set({
            networkState: 'online',
            networkMessage: null,
            networkIssueCount: 0,
          });
        }
        return true;
      } catch {
        window.clearTimeout(timeout);
        set((s) => ({
          networkState: navigator.onLine === false ? 'offline' : 'unstable',
          networkMessage:
            navigator.onLine === false
              ? OFFLINE_MESSAGES[0]
              : 'Your connection is unavailable or unstable. Trying to reconnect...',
          networkIssueCount: s.networkIssueCount + 1,
          offlineOverlayDismissed: false,
        }));
        ensureOfflineProbe(get().verifyConnectivity, true);
        return false;
      } finally {
        connectivityCheckInFlight = null;
      }
    })();

    return connectivityCheckInFlight;
  },

  reportNetworkFailure: (err, safeRetryKey, safeRetryFn) => {
    const networkFailure = isLikelyNetworkError(err);
    if (!networkFailure) return false;

    set((state) => {
      const nextQueue = [...state.safeRetryQueue];
      if (
        safeRetryKey &&
        safeRetryFn &&
        !nextQueue.some((entry) => entry.key === safeRetryKey)
      ) {
        nextQueue.push({ key: safeRetryKey, fn: safeRetryFn });
      }
      const isOff = typeof navigator !== 'undefined' && navigator.onLine === false;
      return {
        networkState: isOff ? 'offline' : 'unstable',
        networkMessage: isOff
          ? OFFLINE_MESSAGES[0]
          : 'Having trouble reaching the server. Trying to reconnect...',
        networkIssueCount: state.networkIssueCount + 1,
        safeRetryQueue: nextQueue,
        offlineOverlayDismissed: false,
      };
    });
    ensureOfflineProbe(get().verifyConnectivity, true);
    return true;
  },

  reportNetworkSuccess: () => {
    const current = get().networkState;
    if (current === 'online') return;
    ensureOfflineProbe(get().verifyConnectivity, false);
    if (current === 'offline' || current === 'unstable') {
      set({
        networkState: 'restored',
        networkMessage: RESTORED_MESSAGES[0],
        safeRetryQueue: [],
        offlineOverlayDismissed: false,
      });
      if (restoredTimerId !== null) window.clearTimeout(restoredTimerId);
      restoredTimerId = window.setTimeout(() => {
        restoredTimerId = null;
        if (get().networkState === 'restored') {
          set({ networkState: 'online', networkMessage: null, networkIssueCount: 0 });
        }
      }, 2400);
    }
  },

  initNetworkListeners: () => {
    if (typeof window === 'undefined' || listenersBound) return () => {};
    listenersBound = true;

    const handleOffline = () => {
      get().setNetworkState('offline', OFFLINE_MESSAGES[0]);
    };

    const handleOnline = () => {
      void get().verifyConnectivity();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    const conn = (navigator as Navigator & {
      connection?: { addEventListener?: (t: string, cb: () => void) => void; removeEventListener?: (t: string, cb: () => void) => void };
    }).connection;
    conn?.addEventListener?.('change', handleOnline);

    // Light check on boot only when browser thinks it might be offline or after initial delay
    if (navigator.onLine === false) {
      handleOffline();
    }

    return () => {
      listenersBound = false;
      ensureOfflineProbe(get().verifyConnectivity, false);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      conn?.removeEventListener?.('change', handleOnline);
    };
  },
}));

export { OFFLINE_MESSAGES, RESTORED_MESSAGES };
