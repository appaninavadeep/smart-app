import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Box,
  CalendarCheck2,
  Camera,
  CheckCheck,
  FolderLock,
  Globe2,
  Home,
  Layers,
  LogOut,
  Moon,
  Settings,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { FullscreenMenu } from '@/components/navigation/FullscreenMenu';
import {
  SoapBubbleButton,
  SoapBubbleIconButton,
  SoapBubbleSurface,
  SoapBubbleToggle,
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
  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const logout = useAppStore((s) => s.logout);
  const lastSyncError = useAppStore((s) => s.lastSyncError);
  const clearSyncError = useAppStore((s) => s.clearSyncError);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useAppStore((s) => s.clearNotifications);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const resolvedDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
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
              aria-label={`Notifications (${unreadCount} unread)`}
              onClick={() => setNotifOpen((v) => !v)}
              className="slh-mobile-target relative h-10 w-10 sm:h-9 sm:w-9 text-slate-700 dark:text-slate-200"
            >
              <Bell className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-cyan-400 px-1 text-[9px] font-bold text-slate-950">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </SoapBubbleIconButton>

            <SoapBubbleIconButton
              aria-label="Profile"
              title="Profile"
              onClick={() => navigate('/profile')}
              className="slh-mobile-target h-10 w-10 sm:h-9 sm:w-9 text-slate-700 dark:text-slate-200"
            >
              <User className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </SoapBubbleIconButton>

            <SoapBubbleIconButton
              aria-label="Settings"
              title="Settings"
              onClick={() => navigate('/settings')}
              className="slh-mobile-target h-10 w-10 sm:h-9 sm:w-9 text-slate-700 dark:text-slate-200"
            >
              <Settings className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </SoapBubbleIconButton>

            <SoapBubbleIconButton
              aria-label="Log out"
              title="Log out"
              onClick={handleLogout}
              className="slh-mobile-target h-10 w-10 sm:h-9 sm:w-9 text-rose-500 dark:text-rose-300"
            >
              <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </SoapBubbleIconButton>
          </SoapBubbleSurface>
        </div>
      </header>

      {/* Notification Slide-Over Panel */}
      {notifOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setNotifOpen(false)}
          />
          <SoapBubbleSurface
            as="aside"
            radius={22}
            className="fixed right-3 top-20 z-50 w-[min(92vw,380px)] overflow-hidden shadow-2xl"
          >
            <div className="relative z-10 flex items-center justify-between border-b border-slate-900/10 dark:border-white/15 px-4 py-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)]">Notifications</h2>
                <p className="text-[11px] text-[var(--fg-secondary)]">{unreadCount} unread updates</p>
              </div>
              <div className="flex items-center gap-1">
                <SoapBubbleIconButton
                  aria-label="Mark all read"
                  title="Mark all read"
                  onClick={markAllNotificationsRead}
                  className="h-8 w-8"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                </SoapBubbleIconButton>
                <SoapBubbleIconButton
                  aria-label="Clear all notifications"
                  title="Clear all"
                  onClick={clearNotifications}
                  className="h-8 w-8 text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </SoapBubbleIconButton>
                <SoapBubbleIconButton
                  aria-label="Close notifications"
                  onClick={() => setNotifOpen(false)}
                  className="h-8 w-8"
                >
                  <X className="h-3.5 w-3.5" />
                </SoapBubbleIconButton>
              </div>
            </div>
            <div className="relative z-10 max-h-80 overflow-y-auto divide-y divide-slate-900/5 dark:divide-white/10">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--fg-secondary)]">
                  All caught up! Goal reminders and challenge alerts appear here.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      if (n.link) {
                        setNotifOpen(false);
                        navigate(n.link);
                      }
                    }}
                    className={`w-full text-left px-4 py-3 transition hover:bg-slate-900/5 dark:hover:bg-white/10 ${
                      n.read ? 'opacity-65' : 'bg-cyan-500/8 dark:bg-cyan-400/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--fg-primary)]">{n.title}</span>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">{n.body}</p>
                  </button>
                ))
              )}
            </div>
          </SoapBubbleSurface>
        </>
      )}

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
      <div className="fixed inset-x-0 bottom-0 z-40 md:hidden pb-safe px-2.5">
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
              className={({ isActive }) =>
                `slh-mobile-target relative z-10 flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5 min-h-[46px] text-[10px] font-semibold transition ${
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
