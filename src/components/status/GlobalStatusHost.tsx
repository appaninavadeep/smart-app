import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, useReducedMotion } from 'framer-motion';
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
 * Global host that initializes singleton browser/API network monitoring,
 * prewarms `/media/status-bird.mp4` once per app launch so offline screens never
 * wait on a download, and displays at most one coordinated fullscreen overlay.
 */
export const GlobalStatusHost: React.FC<{ suppressFullscreen?: boolean }> = ({
  suppressFullscreen = false,
}) => {
  const prefersReduced = Boolean(useReducedMotion());
  const operations = useStatusStore((s) => s.operations);
  const navPetFlightId = useStatusStore((s) => s.navPetFlightId);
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
    // Prioritize auth / workspace operations over pure route transition visuals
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

  return (
    <>
      {/* Non-blocking 2-second Left -> Right transparent pet runner during section transitions */}
      {!suppressFullscreen && navPetFlightId > 0 && !showNetworkModal && !activeFullscreenOp && (
        <div
          key={`pet-nav-${navPetFlightId}`}
          aria-hidden="true"
          data-zv-nav-pet="true"
          className="pointer-events-none fixed inset-x-0 top-[72px] sm:top-[82px] z-[80] px-2 sm:px-6 bg-transparent"
        >
          <div className="zv-pet-lane mx-auto max-w-5xl h-20 sm:h-24 md:h-28 flex items-center">
            <div className="zv-pet-runner zv-pet-runner-once h-20 w-20 sm:h-24 sm:w-24 md:h-28 md:w-28">
              <TransparentPetSprite
                reducedMotion={prefersReduced}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!suppressFullscreen && showNetworkModal ? (
          <UniversalStatusAnimation
            key={`network-${networkState}`}
            variant="fullscreen"
            title={
              networkState === 'restored'
                ? 'Connection Restored'
                : networkState === 'unstable'
                ? 'Reconnecting...'
                : 'No Internet Connection'
            }
            messages={
              networkState === 'restored' ? RESTORED_MESSAGES : OFFLINE_MESSAGES
            }
            isOffline={networkState === 'offline' || networkState === 'unstable'}
            isRestored={networkState === 'restored'}
            onRetry={
              networkState === 'restored'
                ? undefined
                : () => {
                    void verifyConnectivity();
                  }
            }
            retryLabel="Retry Connection"
            onDismiss={
              networkState === 'restored' ? undefined : dismissOfflineOverlay
            }
            dismissLabel="Continue Offline"
          />
        ) : !suppressFullscreen && activeFullscreenOp ? (
          <UniversalStatusAnimation
            key={`op-${activeFullscreenOp.key}`}
            variant="fullscreen"
            title={activeFullscreenOp.title}
            messages={activeFullscreenOp.messages}
            error={activeFullscreenOp.error}
            onRetry={activeFullscreenOp.onRetry}
            onDismiss={activeFullscreenOp.onDismiss}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
};
