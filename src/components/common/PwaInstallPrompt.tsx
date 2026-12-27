import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password', '/auth/callback'];

export const PwaInstallPrompt: React.FC = () => {
  const { pathname } = useLocation();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferred || dismissed || AUTH_ROUTES.includes(pathname)) return null;

  const isLanding = pathname === '/';
  const posClass = isLanding
    ? 'bottom-3 left-3 right-3 md:top-[4.75rem] md:bottom-auto md:left-auto md:right-5'
    : 'bottom-[6.75rem] left-3 right-3 md:bottom-5 md:top-auto md:left-auto md:right-5';

  return (
    <div className={`fixed z-40 mx-auto max-w-sm ${posClass}`}>
      <div className="glass-panel-strong flex items-center gap-3 rounded-xl p-2.5 sm:p-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#1F3D2B] text-[#E8DCC4]">
          <Download className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--fg-primary)]">Install Zenvora</p>
          <p className="truncate text-xs text-[var(--fg-secondary)]">Fast offline access &amp; home-screen launch</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await deferred.prompt();
            const choice = await deferred.userChoice;
            if (choice.outcome === 'accepted') setDeferred(null);
            else setDismissed(true);
          }}
          className="zv-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold"
        >
          Install
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install prompt"
          className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-black/10 dark:hover:bg-white/10 hover:text-[var(--fg-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
