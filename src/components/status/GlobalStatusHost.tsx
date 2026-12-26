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
 * Global host that guarantees AT MOST ONE centered pet animation instance renders
 * at any time in the exact middle of the webpage (network, async ops, or 2s nav gate).
 */
export const GlobalStatusHost: React.FC<{ suppressFullscreen?: boolean }> = ({
  suppressFullscreen = false,
}) => {
  const prefersReduced = Boolean(useReducedMotion());
  const operations = useStatusStore((s) => s.operations);
  const navGateActive = useStatusStore((s) => s.navGateActive);
  const navGateKey = useStatusStore((s) => s.navGateKey);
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

  return (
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
      ) : !suppressFullscreen && navGateActive ? (
        /* Single Bigger Centered Left -> Right Pet Gate (1s, blurred transparent backdrop) */
        <motion.div
          key={`nav-gate-${navGateKey}`}
          role="status"
          aria-live="polite"
          aria-label="Opening section"
          data-zv-nav-pet="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.1 : 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-[150] flex items-center justify-center px-3 sm:px-6 bg-[#070c14]/25 backdrop-blur-md"
        >
          <div className="zv-pet-lane mx-auto max-w-4xl h-40 sm:h-52 md:h-60 flex items-center">
            <div className="zv-pet-runner zv-pet-runner-once h-40 w-40 sm:h-52 sm:w-52 md:h-60 md:w-60">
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
