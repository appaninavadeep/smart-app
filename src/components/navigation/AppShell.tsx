import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  Camera,
  FolderLock,
  Globe2,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { FullscreenMenu } from '@/components/navigation/FullscreenMenu';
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
  const navigate = useNavigate();

  const handleSectionHomeClick = (to: string) => {
    window.dispatchEvent(new CustomEvent('slh:section-home', { detail: { to } }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-dvh flex flex-col bg-transparent text-[var(--fg-primary)]">
      {/* Persistent Top Soap Bubble Navigation */}
      <header className="fixed inset-x-0 top-0 z-50 pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex items-center gap-2 shrink-0">
            <FullscreenMenu
              buttonClassName="slh-mobile-target relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-900/15 dark:border-white/15 bg-white/60 dark:bg-[#0f1b31]/80 text-slate-800 dark:text-white transition hover:border-cyan-400/60 hover:text-cyan-400 touch-manipulation"
            />
            <SoapBubbleSurface
              radius={9999}
              interactive={0.35}
              className="flex items-center gap-2 px-3 py-1.5"
            >
            <Link to="/" className="relative z-10 flex items-center gap-2 min-h-[32px]">
              <img src="/icons/icon.svg" alt="" className="h-6 w-6 rounded-md" />
              <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-[var(--fg-primary)]">
                <span className="sm:hidden">SLH</span>
                <span className="hidden sm:inline">
                  Smart Life <span className="text-sky-600 dark:text-cyan-400">Hub</span>
                </span>
              </span>
            </Link>
          </SoapBubbleSurface>
          </div>

          {/* Desktop Center Nav */}
          <SoapBubbleSurface
            as="nav"
            aria-label="Primary navigation"
            radius={9999}
            className="hidden md:flex items-center gap-1 p-1"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                state={{ resetHomeAt: Date.now() }}
                onClick={() => handleSectionHomeClick(to)}
                className={({ isActive }) =>
                  `relative z-10 flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-sky-500/20 dark:bg-cyan-400/20 text-sky-700 dark:text-cyan-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.45)]'
                      : 'text-slate-700 dark:text-slate-200/85 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </SoapBubbleSurface>

          {/* Right Controls */}
          <SoapBubbleSurface
            radius={9999}
            className="flex items-center gap-1 p-1"
          >
            <SoapBubbleIconButton
              aria-label="Settings"
              title="Settings"
              onClick={() => navigate('/settings')}
              className="slh-mobile-target h-10 w-10 sm:h-9 sm:w-9 text-slate-700 dark:text-slate-200"
            >
              <Settings className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </SoapBubbleIconButton>
          </SoapBubbleSurface>
        </div>
      </header>

      {/* Main Content */}
      <main className={fullBleed ? 'flex-1 w-full' : 'flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-20 pb-24 md:pb-10'}>
        {lastSyncError && (
          <SoapBubbleSurface
            role="alert"
            radius={14}
            className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 text-xs text-rose-200 border border-rose-500/40"
          >
            <span className="relative z-10">Backend sync issue: {lastSyncError}</span>
            <SoapBubbleIconButton
              aria-label="Dismiss error"
              onClick={clearSyncError}
              className="relative z-10 h-7 w-7"
            >
              <X className="h-3.5 w-3.5" />
            </SoapBubbleIconButton>
          </SoapBubbleSurface>
        )}
        {children}
      </main>

      {/* Mobile Bottom Soap Bubble Navigation */}
      <div className="fixed inset-x-0 bottom-0 z-50 md:hidden pb-safe px-2.5">
        <SoapBubbleSurface
          as="nav"
          aria-label="Mobile navigation"
          radius={9999}
          className="flex items-center justify-between gap-1 p-1.5"
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              state={{ resetHomeAt: Date.now() }}
              onClick={() => handleSectionHomeClick(to)}
              style={{ WebkitTapHighlightColor: 'transparent' }}
              className={({ isActive }) =>
                `slh-mobile-target relative z-10 flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5 min-h-[46px] text-[10px] font-semibold transition active:scale-95 touch-manipulation ${
                  isActive
                    ? 'bg-sky-500/20 dark:bg-cyan-400/20 text-sky-700 dark:text-cyan-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.35)]'
                    : 'text-slate-800 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </SoapBubbleSurface>
      </div>
    </div>
  );
};
