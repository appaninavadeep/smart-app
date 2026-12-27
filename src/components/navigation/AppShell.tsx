import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  Camera,
  FolderLock,
  Globe2,
  Moon,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { FullscreenMenu } from '@/components/navigation/FullscreenMenu';
import { FooterNavBar } from '@/components/navigation/FooterNavBar';
import {
  SoapBubbleIconButton,
  SoapBubbleSurface,
} from '@/components/soap-bubble';

const NAV_ITEMS = [
  { to: '/language', label: 'Languages', icon: Globe2 },
  { to: '/planner', label: 'Planner', icon: CalendarCheck2 },
  { to: '/scanner', label: 'Scanner', icon: Camera },
  { to: '/vault', label: 'Vault', icon: FolderLock },
  { to: '/profile', label: 'Profile', icon: User },
];

interface AppShellProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({ children, fullBleed = false }) => {
  const lastSyncError = useAppStore((s) => s.lastSyncError);
  const clearSyncError = useAppStore((s) => s.clearSyncError);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const navigate = useNavigate();

  const resolvedLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);

  const toggleTheme = () => setTheme(resolvedLight ? 'dark' : 'light');

  const handleSectionHomeClick = (to: string) => {
    useStatusStore.getState().runPetGateNavigation(() => {
      navigate(to, { state: { resetHomeAt: Date.now() } });
      window.dispatchEvent(new CustomEvent('slh:section-home', { detail: { to } }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <div className="relative min-h-dvh flex flex-col bg-transparent text-[var(--fg-primary)]">
      {/* Persistent Top Editorial Navigation Bar */}
      <header className="fixed inset-x-0 top-0 z-50 pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex items-center gap-2 shrink-0">
            <FullscreenMenu
              buttonClassName="slh-mobile-target relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/95 text-[var(--fg-primary)] transition hover:border-[#1F3D2B] hover:text-[#1F3D2B] dark:hover:border-[#8B5CF6] dark:hover:text-[#E8DCC4] touch-manipulation"
            />
            <Link
              to="/"
              state={{ showLanding: true }}
              onClick={(e) => {
                e.preventDefault();
                useStatusStore.getState().runPetGateNavigation(() => {
                  navigate('/', { state: { showLanding: true } });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                });
              }}
              aria-label="Zenvora landing page"
              title="Zenvora Home"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/95 transition hover:border-[#1F3D2B]"
            >
              <img src="/icons/icon.svg" alt="Zenvora logo" className="h-6 w-6 rounded-md" />
            </Link>
          </div>

          {/* Desktop Center Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/95 p-1 shadow-sm"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                state={{ resetHomeAt: Date.now() }}
                onClick={(e) => {
                  e.preventDefault();
                  handleSectionHomeClick(to);
                }}
                className={({ isActive }) =>
                  `relative z-10 flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-[#1F3D2B] text-[#F4EFE6] shadow-[inset_0_-2px_0_#8B5CF6]'
                      : 'text-[var(--fg-secondary)] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--fg-primary)]'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls: Theme Switch & Settings */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/95 p-1 shadow-sm">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedLight ? 'Switch to Obsidian Dark theme' : 'Switch to Sand Beige Light theme'}
              title={resolvedLight ? 'Obsidian Dark' : 'Sand Beige Light'}
              className="slh-mobile-target inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--fg-primary)] touch-manipulation"
            >
              {resolvedLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-label="Settings"
              title="Settings"
              onClick={() => {
                useStatusStore.getState().runPetGateNavigation(() => navigate('/settings'));
              }}
              className="slh-mobile-target inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition hover:bg-[#1F3D2B] hover:text-[#F4EFE6] touch-manipulation"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={fullBleed ? 'flex-1 w-full pb-28 md:pb-24' : 'flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-20 pb-28 md:pb-24'}>
        {lastSyncError && (
          <div
            role="alert"
            className="zv-surface-alt mb-4 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200 border-rose-500/40"
          >
            <span>Backend sync issue: {lastSyncError}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={clearSyncError}
              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {children}
      </main>

      {/* Liquid-Notch Footer Navigation Bar (Responsive Desktop, Tablet & Mobile) */}
      <FooterNavBar items={NAV_ITEMS} onItemNavigate={handleSectionHomeClick} />
    </div>
  );
};
