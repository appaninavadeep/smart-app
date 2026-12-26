import React, { useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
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
  const operations = useStatusStore((s) => s.operations);
  const networkState = useStatusStore((s) => s.networkState);
  const offlineOverlayDismissed = useStatusStore((s) => s.offlineOverlayDismissed);
  const initNetworkListeners = useStatusStore((s) => s.initNetworkListeners);
  const verifyConnectivity = useStatusStore((s) => s.verifyConnectivity);
  const dismissOfflineOverlay = useStatusStore((s) => s.dismissOfflineOverlay);

  useEffect(() => {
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
      {/* Hidden preloader keeps video decoded in browser cache even if internet disconnects later */}
      <video
        src="/media/status-bird.mp4"
        preload="auto"
        muted
        playsInline
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 opacity-0"
      />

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
