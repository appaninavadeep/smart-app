import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  Globe2,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { SUPPORTED_LANGUAGES } from '@/types';
import { getNotificationPermissionState } from '@/utils/notifications';

type MenuSubPanel = null | 'notifications' | 'profile' | 'settings';

interface FullscreenMenuProps {
  buttonClassName?: string;
  label?: string;
}

export const FullscreenMenu: React.FC<FullscreenMenuProps> = ({
  buttonClassName = '',
  label = 'Open navigation menu',
}) => {
  const [open, setOpen] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [subPanel, setSubPanel] = useState<MenuSubPanel>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useAppStore((s) => s.clearNotifications);
  const logout = useAppStore((s) => s.logout);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const resolvedDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const closeMenu = () => {
    setOpen(false);
    setHoveredKey(null);
    setSubPanel(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  // Close cleanly on route change
  useEffect(() => {
    setOpen(false);
    setHoveredKey(null);
    setSubPanel(null);
  }, [location.pathname]);

  // Escape key handling & body scroll lock
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (subPanel) {
          setSubPanel(null);
        } else {
          closeMenu();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, subPanel]);

  const handleGoHome = () => {
    closeMenu();
    if (location.pathname !== '/') {
      navigate('/');
    }
  };

  const handleAuthAction = async () => {
    if (user) {
      await logout();
      closeMenu();
      navigate('/login', { replace: true });
    } else {
      closeMenu();
      navigate('/login');
    }
  };

  const handleNavigateSubRoute = (to: string) => {
    closeMenu();
    navigate(to);
  };

  const selectedLanguageLabels = (user?.selected_languages ?? [])
    .map((code) => SUPPORTED_LANGUAGES.find((l) => l.code === code)?.name ?? code.toUpperCase())
    .slice(0, 6);

  const notifPermission = getNotificationPermissionState();

  const menuItems = [
    {
      key: 'home',
      label: 'Home',
      hint: 'Overview & landing page',
      icon: Home,
      onSelect: handleGoHome,
      active: location.pathname === '/' && !subPanel,
      badge: 0,
    },
    {
      key: 'notifications',
      label: 'Notifications',
      hint: unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up',
      icon: Bell,
      onSelect: () => setSubPanel((cur) => (cur === 'notifications' ? null : 'notifications')),
      active: subPanel === 'notifications',
      badge: unreadCount,
    },
    {
      key: 'profile',
      label: 'Profile',
      hint: user ? user.full_name || 'Your account' : 'Sign in to view profile',
      icon: User,
      onSelect: () => setSubPanel((cur) => (cur === 'profile' ? null : 'profile')),
      active: subPanel === 'profile' || (location.pathname === '/profile' && !subPanel),
      badge: 0,
    },
    {
      key: 'settings',
      label: 'Settings',
      hint: 'Theme, language & reminders',
      icon: Settings,
      onSelect: () => setSubPanel((cur) => (cur === 'settings' ? null : 'settings')),
      active: subPanel === 'settings' || (location.pathname === '/settings' && !subPanel),
      badge: 0,
    },
    {
      key: 'auth',
      label: user ? 'Logout' : 'Login',
      hint: user ? 'End current session safely' : 'Sign in or create workspace',
      icon: user ? LogOut : LogIn,
      onSelect: () => void handleAuthAction(),
      active: !user && (location.pathname === '/login' || location.pathname === '/register'),
      badge: 0,
    },
  ];

  const overlay =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Site navigation menu"
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, clipPath: 'circle(0% at 92% 4%)' }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 1, clipPath: 'circle(150% at 92% 4%)' }
                }
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, clipPath: 'circle(0% at 92% 4%)' }
                }
                transition={{ duration: prefersReduced ? 0.12 : 0.42, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeMenu();
                }}
                className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-[#070c14]/92 backdrop-blur-2xl text-[#e6ebf2]"
              >
                {/* Existing-theme ambient glow & subtle dot grid */}
                <div className="topo-dot-grid opacity-20" />
                <div
                  className="pointer-events-none fixed -top-28 -right-24 h-80 w-80 rounded-full blur-3xl opacity-30"
                  style={{
                    background: 'radial-gradient(circle, rgba(97,220,163,0.35), transparent 70%)',
                  }}
                />
                <div
                  className="pointer-events-none fixed -bottom-28 -left-24 h-80 w-80 rounded-full blur-3xl opacity-25"
                  style={{
                    background: 'radial-gradient(circle, rgba(34,211,238,0.3), transparent 70%)',
                  }}
                />

                {/* Top Overlay Header */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 sm:px-8 pt-5 pb-4"
                >
                  <button
                    type="button"
                    onClick={handleGoHome}
                    className="inline-flex items-center gap-2.5 min-h-[44px]"
                  >
                    <img src="/icons/icon.svg" alt="" className="h-7 w-7 rounded-md" />
                    <span className="font-display text-sm font-bold tracking-[0.14em] text-white">
                      SMART <span className="text-[#61dca3]">LIFE</span> HUB
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={closeMenu}
                    aria-label="Close navigation menu"
                    className="slh-mobile-target inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(83,93,125,0.45)] bg-[#0f1b31]/80 text-white transition hover:border-[#61dca3]/70 hover:text-[#61dca3] hover:rotate-90"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Main Split Menu Canvas */}
                <div
                  onClick={(e) => {
                    if (e.target === e.currentTarget) closeMenu();
                  }}
                  className="relative z-10 mx-auto my-auto grid w-full max-w-6xl grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-8 lg:gap-12 px-5 sm:px-8 py-6 sm:py-10 items-center"
                >
                  {/* Vertical Focus-Dim Menu List (Reference Video Style) */}
                  <nav
                    aria-label="Full-screen menu"
                    onMouseLeave={() => setHoveredKey(null)}
                    className="flex flex-col space-y-2 sm:space-y-3"
                  >
                    {menuItems.map((item, idx) => {
                      const Icon = item.icon;
                      const isDimmed = hoveredKey !== null && hoveredKey !== item.key;
                      const isHighlighted = hoveredKey === item.key || item.active;
                      const isDanger = item.key === 'auth' && Boolean(user);

                      return (
                        <motion.button
                          key={item.key}
                          type="button"
                          initial={prefersReduced ? false : { opacity: 0, x: -16 }}
                          animate={{ opacity: isDimmed ? 0.36 : 1, x: 0 }}
                          transition={{
                            opacity: { duration: 0.2 },
                            x: { duration: 0.3, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] },
                          }}
                          onMouseEnter={() => setHoveredKey(item.key)}
                          onFocus={() => setHoveredKey(item.key)}
                          onClick={item.onSelect}
                          aria-expanded={
                            item.key === 'notifications' ||
                            item.key === 'profile' ||
                            item.key === 'settings'
                              ? subPanel === item.key
                              : undefined
                          }
                          className="group slh-mobile-target flex w-full items-center justify-between gap-4 rounded-2xl px-3 sm:px-5 py-3 sm:py-3.5 text-left transition-transform duration-200 hover:translate-x-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61dca3]"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span
                              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-all duration-200 group-hover:scale-105 ${
                                isDanger
                                  ? 'border-rose-400/35 bg-rose-500/12 text-rose-300 group-hover:border-rose-400/70'
                                  : isHighlighted
                                  ? 'border-[#61dca3]/60 bg-[#61dca3]/15 text-[#61dca3]'
                                  : 'border-[rgba(83,93,125,0.38)] bg-[#0f1b31]/75 text-[#b3b8d4] group-hover:border-[#61dca3]/50 group-hover:text-white'
                              }`}
                            >
                              <Icon className="h-5 w-5" />
                            </span>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`font-display text-2xl sm:text-3xl font-bold tracking-tight transition-colors ${
                                    isDanger
                                      ? 'text-rose-200 group-hover:text-rose-100'
                                      : isHighlighted
                                      ? 'text-white'
                                      : 'text-[#e6ebf2] group-hover:text-white'
                                  }`}
                                >
                                  {item.label}
                                </span>
                                {item.badge > 0 && (
                                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#61dca3] px-2 text-xs font-bold text-[#070c14]">
                                    {item.badge > 9 ? '9+' : item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-xs text-[#b3b8d4]">{item.hint}</p>
                            </div>
                          </div>

                          <ArrowRight
                            className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                              isHighlighted
                                ? 'translate-x-0 opacity-100 text-[#61dca3]'
                                : '-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 text-cyan-300'
                            }`}
                          />
                        </motion.button>
                      );
                    })}
                  </nav>

                  {/* Contextual Sub-Panel: Notifications / Profile / Settings */}
                  <AnimatePresence mode="wait">
                    {subPanel === 'notifications' && (
                      <motion.section
                        key="panel-notifications"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-3xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/90 p-5 sm:p-6 shadow-2xl"
                      >
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(83,93,125,0.3)]">
                          <div>
                            <h2 className="font-display text-base font-bold text-white">
                              Notifications
                            </h2>
                            <p className="text-xs text-[#b3b8d4]">{unreadCount} unread updates</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              disabled={unreadCount === 0}
                              title="Mark all as read"
                              className="inline-flex items-center gap-1 rounded-lg border border-[rgba(83,93,125,0.45)] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#61dca3]/60 disabled:opacity-45"
                            >
                              <CheckCheck className="h-3.5 w-3.5 text-[#61dca3]" /> Mark all
                            </button>
                            <button
                              type="button"
                              onClick={clearNotifications}
                              disabled={notifications.length === 0}
                              title="Clear notifications"
                              aria-label="Clear notifications"
                              className="inline-flex items-center justify-center rounded-lg border border-[rgba(83,93,125,0.45)] p-1.5 text-rose-300 hover:bg-rose-500/15 disabled:opacity-45"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 max-h-72 overflow-y-auto space-y-2 pr-1">
                          {notifications.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#b3b8d4]">
                              All caught up! Goal reminders and activity alerts appear here.
                            </p>
                          ) : (
                            notifications.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => {
                                  markNotificationRead(n.id);
                                  if (n.link) {
                                    handleNavigateSubRoute(n.link);
                                  }
                                }}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition ${
                                  n.read
                                    ? 'border-[rgba(83,93,125,0.25)] bg-[#070c14]/40 opacity-70'
                                    : 'border-[#61dca3]/40 bg-[#61dca3]/10'
                                } hover:border-cyan-400/60`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-white">{n.title}</span>
                                  {!n.read && (
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#61dca3]" />
                                  )}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#b3b8d4]">
                                  {n.body}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      </motion.section>
                    )}

                    {subPanel === 'profile' && (
                      <motion.section
                        key="panel-profile"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-3xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/90 p-5 sm:p-6 shadow-2xl"
                      >
                        <h2 className="font-display text-base font-bold text-white">Profile</h2>
                        {user ? (
                          <div className="mt-4 space-y-4">
                            <div className="flex items-center gap-3.5">
                              {user.avatar_url ? (
                                <img
                                  src={user.avatar_url}
                                  alt={user.full_name}
                                  className="h-14 w-14 rounded-2xl object-cover border border-[#61dca3]/50"
                                />
                              ) : (
                                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#61dca3] to-[#22d3ee] font-display text-xl font-bold text-[#070c14]">
                                  {user.full_name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-display text-base font-bold text-white">
                                  {user.full_name}
                                </p>
                                <p className="truncate text-xs text-[#b3b8d4]">
                                  {user.auth_mode === 'local' ? 'Local Guest Session' : user.email}
                                </p>
                                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#61dca3]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {user.auth_mode === 'local' ? 'Local browser session' : 'Authenticated account'}
                                </span>
                              </div>
                            </div>

                            {selectedLanguageLabels.length > 0 && (
                              <div className="rounded-xl border border-[rgba(83,93,125,0.3)] bg-[#070c14]/50 p-3">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b3b8d4] mb-1.5">
                                  Active Languages
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedLanguageLabels.map((langName) => (
                                    <span
                                      key={langName}
                                      className="rounded-full border border-[rgba(83,93,125,0.4)] bg-[#0f1b31] px-2.5 py-0.5 text-[11px] text-white"
                                    >
                                      {langName}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => handleNavigateSubRoute('/profile')}
                              className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#61dca3] to-[#22d3ee] py-2.5 text-xs font-bold text-[#070c14] transition hover:brightness-110"
                            >
                              Open Profile &amp; Edit <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-4 space-y-4">
                            <p className="text-xs leading-relaxed text-[#b3b8d4]">
                              Sign in to view your profile details, upload an avatar, and sync your
                              progress across devices.
                            </p>
                            <button
                              type="button"
                              onClick={() => handleNavigateSubRoute('/login')}
                              className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#61dca3] to-[#22d3ee] py-2.5 text-xs font-bold text-[#070c14] transition hover:brightness-110"
                            >
                              <LogIn className="h-4 w-4" /> Sign In to Profile
                            </button>
                          </div>
                        )}
                      </motion.section>
                    )}

                    {subPanel === 'settings' && (
                      <motion.section
                        key="panel-settings"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-3xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/90 p-5 sm:p-6 shadow-2xl space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="font-display text-base font-bold text-white">Settings</h2>
                          <SlidersHorizontal className="h-4 w-4 text-[#61dca3]" />
                        </div>

                        {/* Theme Switcher */}
                        <div className="rounded-xl border border-[rgba(83,93,125,0.3)] bg-[#070c14]/50 p-3">
                          <p className="text-xs font-semibold text-white mb-2">Appearance Theme</p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setTheme('dark')}
                              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                                resolvedDark
                                  ? 'bg-[#61dca3] text-[#070c14]'
                                  : 'border border-[rgba(83,93,125,0.4)] text-[#b3b8d4] hover:text-white'
                              }`}
                            >
                              <Moon className="h-3.5 w-3.5" /> Dark
                            </button>
                            <button
                              type="button"
                              onClick={() => setTheme('light')}
                              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                                !resolvedDark
                                  ? 'bg-[#61dca3] text-[#070c14]'
                                  : 'border border-[rgba(83,93,125,0.4)] text-[#b3b8d4] hover:text-white'
                              }`}
                            >
                              <Sun className="h-3.5 w-3.5" /> Light
                            </button>
                          </div>
                        </div>

                        {/* Notification & Language Status */}
                        <div className="rounded-xl border border-[rgba(83,93,125,0.3)] bg-[#070c14]/50 p-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between text-[#b3b8d4]">
                            <span className="inline-flex items-center gap-1.5">
                              <Bell className="h-3.5 w-3.5 text-cyan-300" /> Browser alerts
                            </span>
                            <span className="font-semibold text-white capitalize">{notifPermission}</span>
                          </div>
                          <div className="flex items-center justify-between text-[#b3b8d4]">
                            <span className="inline-flex items-center gap-1.5">
                              <Globe2 className="h-3.5 w-3.5 text-[#61dca3]" /> Languages synced
                            </span>
                            <span className="font-semibold text-white">
                              {user ? `${user.selected_languages.length} selected` : 'Sign in required'}
                            </span>
                          </div>
                        </div>

                        {user ? (
                          <button
                            type="button"
                            onClick={() => handleNavigateSubRoute('/settings')}
                            className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#61dca3] to-[#22d3ee] py-2.5 text-xs font-bold text-[#070c14] transition hover:brightness-110"
                          >
                            Open Full Settings Page <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleNavigateSubRoute('/login')}
                            className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-xl border border-[#61dca3]/50 bg-[#61dca3]/15 py-2.5 text-xs font-bold text-[#61dca3] transition hover:bg-[#61dca3]/25"
                          >
                            Sign in for Account Settings
                          </button>
                        )}
                      </motion.section>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close navigation menu' : label}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={
          buttonClassName ||
          'slh-mobile-target relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(83,93,125,0.45)] bg-[#0f1b31]/75 text-white transition hover:border-[#61dca3]/60 hover:text-[#61dca3]'
        }
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        {!open && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#61dca3] px-1 text-[9px] font-bold text-[#070c14]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {overlay}
    </>
  );
};
