import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Menu, X } from 'lucide-react';

export interface GlassSidebarSubItem {
  id: string;
  label: string;
  active?: boolean;
  badge?: React.ReactNode;
  onClick: () => void;
}

export interface GlassSidebarItem {
  id: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  iconColor?: string;
  iconClassName?: string;
  active?: boolean;
  badge?: React.ReactNode;
  onClick: () => void;
  subItems?: GlassSidebarSubItem[];
  defaultExpanded?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

interface GlassSidebarProps {
  scopeId: string;
  ariaLabel: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerAction?: React.ReactNode;
  items: GlassSidebarItem[];
  footer?: React.ReactNode;
  aboveItems?: React.ReactNode;
  /** Optional mobile drawer trigger label; keeps mobile strip untouched while adding drawer access */
  mobileTriggerLabel?: string;
  onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * Reusable Zenvora glassmorphic vertical sidebar with rounded container,
 * Light/Dark theme adaptation, animated active indicator pill, smooth collapsible mode,
 * animated expandable submenus (when provided), and responsive mobile slide-in drawer.
 */
export const GlassSidebar: React.FC<GlassSidebarProps> = ({
  scopeId,
  ariaLabel,
  title,
  subtitle,
  headerAction,
  items,
  footer,
  aboveItems,
  mobileTriggerLabel = 'Sections',
  onCollapsedChange,
}) => {
  const prefersReduced = useReducedMotion();
  const uid = useId();
  const pillScope = `${scopeId}-${uid}`;

  const [collapsed, setCollapsed] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      onCollapsedChange?.(next);
      return next;
    });
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [internalExpanded, setInternalExpanded] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    items.forEach((it) => {
      if (it.subItems?.length) init[it.id] = it.defaultExpanded ?? true;
    });
    return init;
  });

  // Lock body scroll & close on Escape while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const isGroupExpanded = (item: GlassSidebarItem) => {
    if (typeof item.expanded === 'boolean') return item.expanded;
    return internalExpanded[item.id] ?? true;
  };

  const toggleGroup = (item: GlassSidebarItem) => {
    if (item.onToggleExpand) {
      item.onToggleExpand();
      return;
    }
    setInternalExpanded((prev) => ({ ...prev, [item.id]: !(prev[item.id] ?? true) }));
  };

  const renderNavList = (isCollapsedMode: boolean, inDrawer = false) => (
    <div className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden pr-0.5 py-1">
      {!isCollapsedMode && aboveItems}

      {items.map((item) => {
        const Icon = item.icon;
        const hasChildren = Boolean(item.subItems && item.subItems.length > 0);
        const expanded = hasChildren && isGroupExpanded(item);
        const isActive = Boolean(item.active);

        return (
          <div key={item.id} className="space-y-0.5">
            <div className="relative flex items-center">
              <button
                type="button"
                title={item.hint || item.label}
                aria-current={isActive ? 'page' : undefined}
                aria-expanded={hasChildren ? expanded : undefined}
                onClick={() => {
                  item.onClick();
                  if (hasChildren && !isCollapsedMode) {
                    toggleGroup(item);
                  } else if (inDrawer) {
                    setMobileOpen(false);
                  }
                }}
                className={`zv-glass-item group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 min-h-[42px] text-left text-[13px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] active:scale-[0.985] ${
                  isCollapsedMode ? 'justify-center px-0' : 'justify-between'
                } ${isActive ? 'zv-glass-item-active font-semibold' : 'zv-glass-item-idle'}`}
              >
                {isActive && (
                  <motion.span
                    layoutId={inDrawer ? `${pillScope}-drawer` : `${pillScope}-desktop`}
                    transition={
                      prefersReduced
                        ? { duration: 0.08 }
                        : { type: 'spring', stiffness: 360, damping: 32 }
                    }
                    className="zv-glass-active-pill pointer-events-none absolute inset-0 rounded-xl"
                    aria-hidden="true"
                  />
                )}

                <span
                  className={`relative z-10 flex items-center min-w-0 ${
                    isCollapsedMode ? 'justify-center' : 'gap-3 flex-1'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      !isCollapsedMode ? 'group-hover:translate-x-0.5' : ''
                    } ${isActive ? 'text-current' : item.iconClassName || ''}`}
                    style={!isActive && item.iconColor ? { color: item.iconColor } : undefined}
                  />
                  {!isCollapsedMode && (
                    <span className="truncate leading-tight">{item.label}</span>
                  )}
                </span>

                {!isCollapsedMode && (item.badge || hasChildren) && (
                  <span className="relative z-10 flex items-center gap-1.5 shrink-0">
                    {item.badge}
                    {hasChildren && (
                      <motion.span
                        animate={{ rotate: expanded ? 180 : 0 }}
                        transition={{ duration: prefersReduced ? 0.05 : 0.22, ease: 'easeOut' }}
                        className="inline-flex opacity-70 group-hover:opacity-100"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </motion.span>
                    )}
                  </span>
                )}
              </button>
            </div>

            {/* Smooth Expandable Submenu */}
            {hasChildren && !isCollapsedMode && (
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    initial={prefersReduced ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: prefersReduced ? 0.06 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden pl-4"
                  >
                    <div className="space-y-0.5 border-l border-current/15 pl-3 py-1">
                      {item.subItems!.map((sub, subIdx) => (
                        <motion.button
                          key={sub.id}
                          type="button"
                          initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.18, delay: prefersReduced ? 0 : Math.min(subIdx * 0.03, 0.15) }}
                          onClick={() => {
                            sub.onClick();
                            if (inDrawer) setMobileOpen(false);
                          }}
                          className={`group/sub flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#8B5CF6] active:scale-[0.985] ${
                            sub.active ? 'zv-glass-sub-active font-semibold' : 'zv-glass-sub-idle'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-1.5 w-1.5 rounded-full transition-transform duration-150 ${
                                sub.active
                                  ? 'bg-[#8B5CF6] scale-125'
                                  : 'bg-current opacity-40 group-hover/sub:opacity-85'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </span>
                          {sub.badge && <span className="shrink-0">{sub.badge}</span>}
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* ==================== DESKTOP FLOATING GLASSMORPHISM SIDEBAR (lg+) ==================== */}
      <motion.aside
        aria-label={ariaLabel}
        initial={false}
        animate={{ width: collapsed ? 72 : 232 }}
        transition={
          prefersReduced
            ? { duration: 0.08 }
            : { type: 'spring', stiffness: 320, damping: 30 }
        }
        className="zv-glass-sidebar hidden lg:flex fixed left-3 top-[74px] bottom-[22px] z-30 flex-col rounded-[22px] p-3"
      >
        {/* Sidebar Header with Hamburger Collapse Toggle + Section Title */}
        <div
          className={`flex items-center border-b pb-3 mb-2 zv-glass-divider ${
            collapsed ? 'justify-center px-0' : 'justify-between gap-2 px-1'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="zv-glass-icon-btn grid h-9 w-9 shrink-0 place-items-center rounded-xl transition active:scale-95 focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
            >
              <Menu className="h-4 w-4" />
            </button>
            {!collapsed && (
              <div className="min-w-0">
                <div className="zv-glass-title truncate text-sm font-bold tracking-tight">
                  {title}
                </div>
                {subtitle && (
                  <div className="zv-glass-subtitle truncate text-[10px] font-medium uppercase tracking-widest">
                    {subtitle}
                  </div>
                )}
              </div>
            )}
          </div>
          {!collapsed && headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>

        {/* Navigation Links + Submenus */}
        {renderNavList(collapsed, false)}

        {/* Optional Preserved Footer Block */}
        {!collapsed && footer && (
          <div className="zv-glass-divider mt-2 border-t pt-2.5">{footer}</div>
        )}
      </motion.aside>

      {/* ==================== TABLET / MOBILE GLASS BAR + DRAWER (< lg) ==================== */}
      <div className="lg:hidden mb-4">
        <div className="zv-glass-mobile-bar flex items-center gap-2 rounded-2xl p-1.5">
          {/* Accessible Slide-in Glass Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={`Open ${mobileTriggerLabel} menu`}
            aria-expanded={mobileOpen}
            className="zv-glass-icon-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition active:scale-95 touch-manipulation"
          >
            <Menu className="h-4 w-4" />
            <span className="hidden sm:inline">{mobileTriggerLabel}</span>
          </button>

          {/* Preserved Horizontal Quick-Switch Strip (zero breaking changes on phones) */}
          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = Boolean(item.active);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 min-h-[40px] text-xs font-semibold transition whitespace-nowrap touch-manipulation active:scale-95 ${
                    isActive ? 'zv-glass-item-active' : 'zv-glass-item-idle'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${pillScope}-mobile`}
                      transition={prefersReduced ? { duration: 0.08 } : { type: 'spring', stiffness: 360, damping: 32 }}
                      className="zv-glass-active-pill pointer-events-none absolute inset-0 rounded-xl"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 ${isActive ? 'text-current' : item.iconClassName || ''}`}
                    style={!isActive && item.iconColor ? { color: item.iconColor } : undefined}
                  />
                  <span className="relative z-10">{item.label}</span>
                  {item.badge && <span className="relative z-10">{item.badge}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Slide-In Mobile Glassmorphic Drawer (portaled cleanly above fixed header/footer) */}
        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {mobileOpen && (
                <div className="fixed inset-0 z-[110] lg:hidden">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    onClick={() => setMobileOpen(false)}
                    className="fixed inset-0 bg-black/65 backdrop-blur-xs"
                  />
                  <motion.aside
                    aria-label={`${ariaLabel} drawer`}
                    initial={prefersReduced ? { opacity: 0 } : { x: '-100%' }}
                    animate={prefersReduced ? { opacity: 1 } : { x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { x: '-100%' }}
                    transition={
                      prefersReduced
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 320, damping: 32 }
                    }
                    className="zv-glass-sidebar fixed inset-y-3 left-3 z-10 flex w-[min(82vw,290px)] flex-col rounded-[24px] p-3.5 pt-safe pb-safe"
                  >
                    <div className="zv-glass-divider flex items-center justify-between gap-2 border-b pb-3 mb-2 px-1">
                      <div className="min-w-0">
                        <div className="zv-glass-title truncate text-sm font-bold">{title}</div>
                        {subtitle && (
                          <div className="zv-glass-subtitle truncate text-[10px] font-medium uppercase tracking-widest">
                            {subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {headerAction}
                        <button
                          type="button"
                          aria-label="Close sidebar drawer"
                          onClick={() => setMobileOpen(false)}
                          className="zv-glass-icon-btn grid h-9 w-9 place-items-center rounded-xl transition active:scale-95"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {renderNavList(false, true)}

                    {footer && <div className="zv-glass-divider mt-2 border-t pt-2.5">{footer}</div>}
                  </motion.aside>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}
      </div>
    </>
  );
};
