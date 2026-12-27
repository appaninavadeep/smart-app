import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarCheck2,
  Camera,
  CheckCheck,
  FolderLock,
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
import { useStatusStore } from '@/stores/useStatusStore';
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
  const [revealOrigin, setRevealOrigin] = useState<{
    x: number;
    y: number;
    r: number;
    isLeft: boolean;
  }>({ x: 32, y: 28, r: 1200, isLeft: true });

  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notifications = useAppStore((s) => s.notifications);
  const resolvedLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useAppStore((s) => s.clearNotifications);
  const logout = useAppStore((s) => s.logout);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setHoveredKey(null);
    setSubPanel(null);
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  const toggleMenu = () => {
    if (open) {
      closeMenu(true);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const x = rect ? Math.round(rect.left + rect.width / 2) : Math.round(vw / 2);
    const y = rect ? Math.round(rect.top + rect.height / 2) : 28;
    const r = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)));
    setRevealOrigin({ x, y, r, isLeft: x < vw / 2 });
    setHoveredKey(null);
    setOpen(true);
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
          setHoveredKey(null);
        } else {
          closeMenu(true);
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
    closeMenu(false);
    if (location.pathname !== '/') {
      useStatusStore.getState().runPetGateNavigation(() => {
        navigate('/', { state: { showLanding: true } });
      });
    }
  };

  const handleAuthAction = async () => {
    if (user) {
      closeMenu(false);
      await logout();
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        useStatusStore.getState().runPetGateNavigation(() => {
          navigate('/login', { replace: true });
        });
      }
    } else {
      closeMenu(false);
      useStatusStore.getState().runPetGateNavigation(() => {
        navigate('/login');
      });
    }
  };

  const handleNavigateSubRoute = (to: string, requireWorkspace = false) => {
    closeMenu(false);
    useStatusStore.getState().runPetGateNavigation(() => {
      if (requireWorkspace && (!user || user.id === 'guest-local')) {
        navigate('/login', { state: { from: to } });
        return;
      }
      navigate(to);
    });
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
      onSelect: () => {
        if (subPanel === 'settings') {
          setSubPanel(null);
          return;
        }
        useStatusStore.getState().runPetGateNavigation(() => {
          setSubPanel('settings');
        });
      },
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
                    : { opacity: 0, scale: 0.94 }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1 }
                }
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.97 }
                }
                transition={{ duration: prefersReduced ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  transformOrigin: `${revealOrigin.x}px ${revealOrigin.y}px`,
                  WebkitTapHighlightColor: 'transparent',
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeMenu(true);
                }}
                className="fixed inset-0 z-[120] flex flex-col overflow-y-auto overscroll-contain bg-[#0C0C0C]/[0.98] text-[#F4EFE6] touch-manipulation"
              >
                <div
                  className="pointer-events-none fixed inset-0 opacity-75"
                  style={{
                    background:
                      'radial-gradient(circle at 86% 12%, rgba(31,61,43,0.34), transparent 46%), radial-gradient(circle at 12% 88%, rgba(139,92,246,0.12), transparent 44%)',
                  }}
                />

                {/* Top Overlay Header (matches exact button side: left or right) */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`relative z-10 mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between px-4 sm:px-8 pt-safe pt-4 pb-3 ${
                    revealOrigin.isLeft ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleGoHome}
                    aria-label="Zenvora home"
                    className="inline-flex items-center gap-2.5 min-h-[44px] touch-manipulation"
                  >
                    <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-md" />
                    {location.pathname === '/' && (
                      <span className="font-display text-sm font-bold tracking-[0.14em] text-[#F4EFE6]">
                        ZEN<span className="text-[#E8DCC4]">VORA</span>
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => closeMenu(true)}
                    aria-label="Close navigation menu"
                    className="slh-mobile-target inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[rgba(232,220,196,0.22)] bg-[#141414] text-[#F4EFE6] transition active:scale-95 hover:border-[#8B5CF6] hover:text-[#E8DCC4] touch-manipulation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Main Split Menu Canvas */}
                <div
                  onClick={(e) => {
                    if (e.target === e.currentTarget) closeMenu(true);
                  }}
                  className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6 lg:gap-12 px-4 sm:px-8 py-4 sm:py-8 items-start lg:items-center"
                >
                  {/* Vertical Focus-Dim Menu List (Hidden on <lg when mobile sub-panel is active so sub-panel stays at top of phone screen) */}
                  <nav
                    aria-label="Full-screen menu"
                    onPointerLeave={() => setHoveredKey(null)}
                    className={`${
                      subPanel ? 'hidden lg:flex' : 'flex'
                    } flex-col space-y-1.5 sm:space-y-3`}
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
                          initial={prefersReduced ? false : { opacity: 0, x: -10 }}
                          animate={{ opacity: isDimmed ? 0.36 : 1, x: 0 }}
                          transition={{
                            opacity: { duration: 0.16 },
                            x: { duration: 0.2, delay: idx * 0.025, ease: [0.22, 1, 0.36, 1] },
                          }}
                          onPointerEnter={(e) => {
                            if (e.pointerType !== 'touch') setHoveredKey(item.key);
                          }}
                          onPointerLeave={() => setHoveredKey(null)}
                          onClick={item.onSelect}
                          aria-expanded={
                            item.key === 'notifications' ||
                            item.key === 'profile' ||
                            item.key === 'settings'
                              ? subPanel === item.key
                              : undefined
                          }
                          className="group slh-mobile-target flex w-full items-center justify-between gap-3 sm:gap-4 rounded-xl px-2.5 sm:px-5 py-2.5 sm:py-3.5 text-left transition-transform duration-150 active:scale-[0.98] [@media(hover:hover)]:hover:translate-x-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] touch-manipulation"
                        >
                          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                            <span
                              className={`grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl border transition-all duration-200 group-hover:scale-105 ${
                                isDanger
                                  ? 'border-rose-400/35 bg-rose-500/12 text-rose-300 group-hover:border-rose-400/70'
                                  : isHighlighted
                                  ? 'border-[#E8DCC4]/35 bg-[#1F3D2B] text-[#E8DCC4]'
                                  : 'border-[rgba(232,220,196,0.16)] bg-[#141414] text-[#B5AC9D] group-hover:border-[#1F3D2B] group-hover:text-[#F4EFE6]'
                              }`}
                            >
                              <Icon className="h-5 w-5" />
                            </span>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`font-display text-xl sm:text-3xl font-semibold tracking-tight transition-colors ${
                                    isDanger
                                      ? 'text-rose-200 group-hover:text-rose-100'
                                      : isHighlighted
                                      ? 'text-[#F4EFE6]'
                                      : 'text-[#DCD3C2] group-hover:text-[#F4EFE6]'
                                  }`}
                                >
                                  {item.label}
                                </span>
                                {item.badge > 0 && (
                                  <span className="inline-flex h-5 sm:h-6 min-w-5 sm:min-w-6 items-center justify-center rounded-full bg-[#8B5CF6] px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold text-white">
                                    {item.badge > 9 ? '9+' : item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-xs text-[#A39A8B]">{item.hint}</p>
                            </div>
                          </div>

                          <ArrowRight
                            className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 transition-all duration-200 ${
                              isHighlighted
                                ? 'translate-x-0 opacity-100 text-[#8B5CF6]'
                                : '-translate-x-2 opacity-45 sm:opacity-0 group-hover:translate-x-0 group-hover:opacity-100 text-[#E8DCC4]'
                            }`}
                          />
                        </motion.button>
                      );
                    })}

                    {/* Quick Section Shortcuts for Mobile & Desktop */}
                    <div className="pt-3 mt-2 border-t border-[rgba(232,220,196,0.14)]">
                      <p className="px-2.5 sm:px-5 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#A39A8B]">
                        Workspaces
                      </p>
                      <div className="flex flex-wrap gap-2 px-2.5 sm:px-5">
                        {[
                          { to: '/language', label: 'Languages', icon: Globe2 },
                          { to: '/planner', label: 'Planner', icon: CalendarCheck2 },
                          { to: '/scanner', label: 'Scanner', icon: Camera },
                          { to: '/vault', label: 'Vault', icon: FolderLock },
                        ].map(({ to, label: itemLabel, icon: NavIcon }) => (
                          <button
                            key={to}
                            type="button"
                            onClick={() => handleNavigateSubRoute(to, true)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[rgba(232,220,196,0.16)] bg-[#141414] px-3 py-1.5 text-xs font-semibold text-[#F4EFE6] transition hover:border-[#1F3D2B] hover:bg-[#1F3D2B] touch-manipulation"
                          >
                            <NavIcon className="h-3.5 w-3.5 text-[#E8DCC4]" />
                            {itemLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  </nav>

                  {/* Contextual Sub-Panel: Notifications / Profile / Settings */}
                  {subPanel !== null && (
                    <div className="w-full space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSubPanel(null);
                          setHoveredKey(null);
                        }}
                        className="lg:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[rgba(232,220,196,0.2)] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-[#F4EFE6] active:scale-95 hover:border-[#1F3D2B] touch-manipulation"
                      >
                        <ArrowLeft className="h-4 w-4 text-[#E8DCC4]" /> Back to Menu
                      </button>

                      <AnimatePresence mode="wait">
                        {subPanel === 'notifications' && (
                      <motion.section
                        key="panel-notifications"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-2xl border border-[rgba(232,220,196,0.16)] bg-[#141414] p-5 sm:p-6 shadow-2xl"
                      >
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(232,220,196,0.14)]">
                          <div>
                            <h2 className="font-display text-base font-semibold text-[#F4EFE6]">
                              Notifications
                            </h2>
                            <p className="text-xs text-[#A39A8B]">{unreadCount} unread updates</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              disabled={unreadCount === 0}
                              title="Mark all as read"
                              className="inline-flex items-center gap-1 rounded-lg border border-[rgba(232,220,196,0.2)] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4EFE6] hover:bg-[#1F3D2B] disabled:opacity-45"
                            >
                              <CheckCheck className="h-3.5 w-3.5 text-[#8B5CF6]" /> Mark all
                            </button>
                            <button
                              type="button"
                              onClick={clearNotifications}
                              disabled={notifications.length === 0}
                              title="Clear notifications"
                              aria-label="Clear notifications"
                              className="inline-flex items-center justify-center rounded-lg border border-[rgba(232,220,196,0.2)] p-1.5 text-rose-300 hover:bg-rose-500/15 disabled:opacity-45"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 max-h-72 overflow-y-auto space-y-2 pr-1">
                          {notifications.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#A39A8B]">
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
                                    handleNavigateSubRoute(n.link, true);
                                  }
                                }}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition ${
                                  n.read
                                    ? 'border-[rgba(232,220,196,0.12)] bg-[#0C0C0C]/60 opacity-70'
                                    : 'border-[#8B5CF6]/45 bg-[#1F3D2B]/45'
                                } hover:border-[#E8DCC4]/45`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#F4EFE6]">{n.title}</span>
                                  {!n.read && (
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#8B5CF6]" />
                                  )}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#B5AC9D]">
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
                        className="rounded-2xl border border-[rgba(232,220,196,0.16)] bg-[#141414] p-5 sm:p-6 shadow-2xl"
                      >
                        <h2 className="font-display text-base font-semibold text-[#F4EFE6]">Profile</h2>
                        {user ? (
                          <div className="mt-4 space-y-4">
                            <div className="flex items-center gap-3.5">
                              {user.avatar_url ? (
                                <img
                                  src={user.avatar_url}
                                  alt={user.full_name}
                                  className="h-14 w-14 rounded-xl object-cover border border-[#E8DCC4]/35"
                                />
                              ) : (
                                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#1F3D2B] border border-[#E8DCC4]/25 font-display text-xl font-bold text-[#E8DCC4]">
                                  {user.full_name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-display text-base font-semibold text-[#F4EFE6]">
                                  {user.full_name}
                                </p>
                                <p className="truncate text-xs text-[#A39A8B]">
                                  {user.auth_mode === 'local' ? user.email || 'Local Account Session' : user.email}
                                </p>
                                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#62AD80]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {user.auth_mode === 'local' ? 'Local account session' : 'Authenticated account'}
                                </span>
                              </div>
                            </div>

                            {selectedLanguageLabels.length > 0 && (
                              <div className="rounded-xl border border-[rgba(232,220,196,0.14)] bg-[#0C0C0C]/70 p-3">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A39A8B] mb-1.5">
                                  Active Languages
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedLanguageLabels.map((langName) => (
                                    <span
                                      key={langName}
                                      className="rounded-md border border-[rgba(232,220,196,0.18)] bg-[#1B1B1B] px-2.5 py-0.5 text-[11px] text-[#E8DCC4]"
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
                              className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F3D2B] border border-[#E8DCC4]/20 py-2.5 text-xs font-semibold text-[#F4EFE6] transition hover:bg-[#295039]"
                            >
                              Open Profile &amp; Edit <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-4 space-y-4">
                            <p className="text-xs leading-relaxed text-[#A39A8B]">
                              Sign in to view your profile details, upload an avatar, and sync your
                              progress across devices.
                            </p>
                            <button
                              type="button"
                              onClick={() => handleNavigateSubRoute('/login')}
                              className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F3D2B] border border-[#E8DCC4]/20 py-2.5 text-xs font-semibold text-[#F4EFE6] transition hover:bg-[#295039]"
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
                        className="rounded-2xl border border-[rgba(232,220,196,0.16)] bg-[#141414] p-5 sm:p-6 shadow-2xl space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="font-display text-base font-semibold text-[#F4EFE6]">Settings</h2>
                          <SlidersHorizontal className="h-4 w-4 text-[#8B5CF6]" />
                        </div>

                        {/* Surface Theme Switch (Sand Beige Light / Obsidian Dark) */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setTheme('light')}
                            className={`flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-semibold transition ${
                              resolvedLight
                                ? 'border-[#8B5CF6] bg-[#E8DCC4] text-[#0C0C0C]'
                                : 'border-[rgba(232,220,196,0.16)] bg-[#0C0C0C]/70 text-[#B5AC9D] hover:text-[#F4EFE6]'
                            }`}
                          >
                            <Sun className="h-3.5 w-3.5" /> Sand Beige
                          </button>
                          <button
                            type="button"
                            onClick={() => setTheme('dark')}
                            className={`flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-semibold transition ${
                              !resolvedLight
                                ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                                : 'border-[rgba(232,220,196,0.16)] bg-[#0C0C0C]/70 text-[#B5AC9D] hover:text-[#F4EFE6]'
                            }`}
                          >
                            <Moon className="h-3.5 w-3.5" /> Obsidian
                          </button>
                        </div>

                        {/* Notification & Language Status */}
                        <div className="rounded-xl border border-[rgba(232,220,196,0.14)] bg-[#0C0C0C]/70 p-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between text-[#B5AC9D]">
                            <span className="inline-flex items-center gap-1.5">
                              <Bell className="h-3.5 w-3.5 text-[#8B5CF6]" /> Browser alerts
                            </span>
                            <span className="font-semibold text-[#F4EFE6] capitalize">{notifPermission}</span>
                          </div>
                          <div className="flex items-center justify-between text-[#B5AC9D]">
                            <span className="inline-flex items-center gap-1.5">
                              <Globe2 className="h-3.5 w-3.5 text-[#62AD80]" /> Languages synced
                            </span>
                            <span className="font-semibold text-[#F4EFE6]">
                              {user ? `${user.selected_languages.length} selected` : 'Sign in required'}
                            </span>
                          </div>
                        </div>

                        {user ? (
                          <button
                            type="button"
                            onClick={() => handleNavigateSubRoute('/settings')}
                            className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F3D2B] border border-[#E8DCC4]/20 py-2.5 text-xs font-semibold text-[#F4EFE6] transition hover:bg-[#295039]"
                          >
                            Open Full Settings Page <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleNavigateSubRoute('/login')}
                            className="slh-mobile-target flex w-full items-center justify-center gap-2 rounded-lg border border-[#8B5CF6]/50 bg-[#1F3D2B]/40 py-2.5 text-xs font-semibold text-[#E8DCC4] transition hover:bg-[#1F3D2B]"
                          >
                            Sign in for Account Settings
                          </button>
                        )}
                      </motion.section>
                    )}
                      </AnimatePresence>
                    </div>
                  )}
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
        onClick={toggleMenu}
        aria-label={open ? 'Close navigation menu' : label}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={
          buttonClassName ||
          'slh-mobile-target relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)]/90 text-[var(--fg-primary)] transition hover:border-[#1F3D2B] hover:text-[#1F3D2B] dark:hover:text-[#E8DCC4] touch-manipulation'
        }
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        {!open && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#8B5CF6] px-1 text-[9px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {overlay}
    </>
  );
};
