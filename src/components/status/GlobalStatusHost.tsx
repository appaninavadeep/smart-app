import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  TransparentPetSprite,
  UniversalStatusAnimation,
  preloadPetVideo,
} from '@/components/status/UniversalStatusAnimation';
import {
  OFFLINE_MESSAGES,
  RESTORED_MESSAGES,
  useStatusStore,
} from '@/stores/useStatusStore';

/**
 * Single centralized global host guaranteeing AT MOST ONE pet animation instance
 * runs smoothly left-to-right across navigation, lazy loading, and background tasks.
 */
export const GlobalStatusHost: React.FC<{ suppressFullscreen?: boolean }> = ({
  suppressFullscreen = false,
}) => {
  const prefersReduced = Boolean(useReducedMotion());
  const operations = useStatusStore((s) => s.operations);
  const navGateActive = useStatusStore((s) => s.navGateActive);
  const routeLoadingCount = useStatusStore((s) => s.routeLoadingCount);
  const networkState = useStatusStore((s) => s.networkState);
  const offlineOverlayDismissed = useStatusStore((s) => s.offlineOverlayDismissed);
  const initNetworkListeners = useStatusStore((s) => s.initNetworkListeners);
  const verifyConnectivity = useStatusStore((s) => s.verifyConnectivity);
  const dismissOfflineOverlay = useStatusStore((s) => s.dismissOfflineOverlay);

  useEffect(() => {
    void preloadPetVideo();
    return initNetworkListeners();
  }, [initNetworkListeners]);

  const activeFullscreenOp = useMemo(() => {
    const ops = Object.values(operations).filter((op) => op.mode === 'fullscreen');
    if (ops.length === 0) return null;
    const priority = { auth: 4, network: 3, workspace: 2, navigation: 1 };
    return ops.sort(
      (a, b) =>
        (priority[b.category as keyof typeof priority] ?? 0) -
        (priority[a.category as keyof typeof priority] ?? 0)
    )[0];
  }, [operations]);

  const showNetworkModal =
    !suppressFullscreen &&
    ((networkState === 'offline' && !offlineOverlayDismissed) ||
      (networkState === 'unstable' && !offlineOverlayDismissed) ||
      networkState === 'restored');

  const isSilentPetLoading =
    !suppressFullscreen &&
    !showNetworkModal &&
    (navGateActive || routeLoadingCount > 0 || Boolean(activeFullscreenOp?.silent && !activeFullscreenOp.error));

  const showFullStatusCard =
    !suppressFullscreen &&
    (showNetworkModal || Boolean(activeFullscreenOp && (!activeFullscreenOp.silent || activeFullscreenOp.error)));

  return (
    <AnimatePresence mode="wait">
      {showFullStatusCard ? (
        <UniversalStatusAnimation
          key={showNetworkModal ? `network-${networkState}` : `op-${activeFullscreenOp?.key}`}
          variant="fullscreen"
          title={
            showNetworkModal
              ? networkState === 'restored'
                ? 'Connection Restored'
                : networkState === 'unstable'
                ? 'Reconnecting...'
                : 'No Internet Connection'
              : activeFullscreenOp?.title
          }
          messages={
            showNetworkModal
              ? networkState === 'restored'
                ? RESTORED_MESSAGES
                : OFFLINE_MESSAGES
              : activeFullscreenOp?.messages ?? ['Please wait...']
          }
          isOffline={showNetworkModal && (networkState === 'offline' || networkState === 'unstable')}
          isRestored={showNetworkModal && networkState === 'restored'}
          error={!showNetworkModal ? activeFullscreenOp?.error : undefined}
          onRetry={
            showNetworkModal
              ? networkState === 'restored'
                ? undefined
                : () => {
                    void verifyConnectivity();
                  }
              : activeFullscreenOp?.onRetry
          }
          retryLabel={showNetworkModal ? 'Retry Connection' : 'Try Again'}
          onDismiss={
            showNetworkModal
              ? networkState === 'restored'
                ? undefined
                : dismissOfflineOverlay
              : activeFullscreenOp?.onDismiss
          }
          dismissLabel={showNetworkModal ? 'Continue Offline' : 'Dismiss'}
        />
      ) : isSilentPetLoading ? (
        /* Single Shared Continuous Left->Right Running Pet (navigation + background loading) */
        <motion.div
          key="global-pet-overlay"
          role="status"
          aria-live="polite"
          aria-label="Loading"
          data-zv-nav-pet="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.08 : 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-[150] flex items-center justify-center px-3 sm:px-6 bg-black/25 backdrop-blur-md pointer-events-none"
        >
          <div className="zv-pet-lane mx-auto max-w-4xl h-40 sm:h-52 md:h-60 flex items-center">
            <div className="zv-pet-runner zv-pet-runner-fullscreen h-40 w-40 sm:h-52 sm:w-52 md:h-60 md:w-60">
              <TransparentPetSprite
                reducedMotion={prefersReduced}
                className="h-full w-full"
              />
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
