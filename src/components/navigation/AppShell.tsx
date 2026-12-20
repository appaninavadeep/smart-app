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

const NAV_ITEMS = [
  { to: '/hub', label: 'Hub', icon: Home },
  { to: '/planner', label: 'Planner', icon: CalendarCheck2 },
  { to: '/language', label: 'Languages', icon: Globe2 },
  { to: '/scanner', label: 'Scanner', icon: Camera },
  { to: '/vault', label: 'Vault', icon: FolderLock },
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
    <div className="relative min-h-dvh flex flex-col bg-[var(--bg-base)] text-[var(--fg-primary)]">
      {/* Persistent Top Glass Navigation */}
      <header className="fixed inset-x-0 top-0 z-40 pt-safe">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="glass-panel flex items-center gap-3 rounded-2xl px-3 py-1.5">
            <Link to="/hub" className="flex items-center gap-2.5">
              <img src="/icons/icon.svg" alt="" className="h-7 w-7 rounded-lg" />
              <span className="font-display text-sm font-bold tracking-wide hidden sm:inline text-[var(--fg-primary)]">
                SMART LIFE <span className="text-sky-600 dark:text-cyan-400">HUB</span>
              </span>
            </Link>
            {user?.auth_mode === 'local' && (
              <span className="hidden lg:inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-amber-700 dark:text-amber-300">
                LOCAL
              </span>
            )}
          </div>

          {/* Desktop Center Nav */}
          <nav
            aria-label="Primary navigation"
            className="glass-panel hidden md:flex items-center gap-1 rounded-2xl p-1"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'bg-sky-500/15 dark:bg-cyan-500/20 text-sky-700 dark:text-cyan-300 border border-sky-500/35 dark:border-cyan-400/35 shadow-[0_0_16px_-6px_rgba(34,211,238,0.65)]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5 hover:text-slate-950 dark:hover:text-white border border-transparent'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="glass-panel flex items-center gap-1 rounded-2xl p-1">
            <button
              type="button"
              onClick={() => setTheme(resolvedDark ? 'light' : 'dark')}
              aria-label="Toggle light and dark theme"
              title={`Switch to ${resolvedDark ? 'Light' : 'Dark'} theme`}
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 transition hover:bg-sky-500/15 dark:hover:bg-cyan-500/15 hover:text-sky-700 dark:hover:text-cyan-400"
            >
              {resolvedDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
              title={`Switch to ${viewMode === '3d' ? '2D' : '3D'} mode`}
              className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono-tech text-[11px] font-medium text-sky-700 dark:text-cyan-300 transition hover:bg-sky-500/15 dark:hover:bg-cyan-500/15"
            >
              {viewMode === '3d' ? <Box className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative rounded-xl p-2 text-slate-600 dark:text-slate-300 transition hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-cyan-500 dark:bg-cyan-400 px-1 text-[9px] font-bold text-slate-950">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <Link
              to="/profile"
              aria-label="Profile"
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 transition hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white"
            >
              <User className="h-4 w-4" />
            </Link>

            <Link
              to="/settings"
              aria-label="Settings"
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 transition hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 transition hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Notification Slide-Over Panel */}
      {notifOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setNotifOpen(false)}
          />
          <aside className="fixed right-3 top-20 z-50 w-[min(92vw,380px)] glass-panel-strong rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 px-4 py-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)]">Notifications</h2>
                <p className="text-[11px] text-[var(--fg-secondary)]">{unreadCount} unread updates</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  title="Mark all read"
                  className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-sky-600 dark:hover:text-cyan-300"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={clearNotifications}
                  title="Clear all"
                  className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-rose-600 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-900/5 dark:divide-white/5">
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
                    className={`w-full text-left px-4 py-3 transition hover:bg-slate-900/5 dark:hover:bg-white/5 ${
                      n.read ? 'opacity-65' : 'bg-sky-500/8 dark:bg-cyan-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--fg-primary)]">{n.title}</span>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-cyan-400 shrink-0" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">{n.body}</p>
                  </button>
                ))
              )}
            </div>
          </aside>
        </>
      )}

      {/* Main Content */}
      <main className={fullBleed ? 'flex-1 w-full' : 'flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-22 pb-24 md:pb-10'}>
        {lastSyncError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200"
          >
            <span>Backend sync issue: {lastSyncError}</span>
            <button
              type="button"
              onClick={clearSyncError}
              className="rounded-lg p-1 hover:bg-white/10"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 md:hidden pb-safe px-3"
      >
        <div className="glass-panel-strong flex items-center justify-around rounded-2xl p-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[10px] font-medium transition ${
                  isActive
                    ? 'bg-sky-500/15 dark:bg-cyan-500/20 text-sky-700 dark:text-cyan-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
