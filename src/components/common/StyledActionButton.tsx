import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import './styled-buttons.css';

interface BaseProps {
  className?: string;
  title?: string;
  'aria-label'?: string;
  disabled?: boolean;
  /** Minimum ms between consecutive clicks to prevent accidental double-clicks. */
  clickLockMs?: number;
}

export interface TealGoldButtonProps extends BaseProps {
  variant: 'teal-gold';
  children: React.ReactNode;
  size?: 'md' | 'lg';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export interface CloverToggleProps extends BaseProps {
  variant: 'clover-toggle';
  checked: boolean;
  labelOff: string;
  labelOn: string;
  compact?: boolean;
  onToggle: (next: boolean) => void;
}

export type StyledActionButtonProps = TealGoldButtonProps | CloverToggleProps;

function CloverIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 10.2C10.5 7.5 11.4 4.2 12 4.2s1.5 3.3 0 6zm1.8 1.8c2.7-1.5 6-.6 6 0s-3.3 1.5-6 0zm-1.8 1.8c1.5 2.7.6 6 0 6s-1.5-3.3 0-6zm-1.8-1.8c-2.7 1.5-6 .6-6 0s3.3-1.5 6 0z" />
      <circle cx="9.2" cy="7.8" r="2.6" />
      <circle cx="14.8" cy="7.8" r="2.6" />
      <circle cx="9.2" cy="13.4" r="2.6" />
      <circle cx="14.8" cy="13.4" r="2.6" />
      <path d="M12 14.5c0 2.4-.5 4.4-1.5 5.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * Reusable CSS-driven button supporting:
 * - Style A (`variant="teal-gold"`): dark pill with travelling double teal rim, white label, glossy gold arrow circle.
 * - Style B (`variant="clover-toggle"`): dark green two-state toggle pill with sliding clover orb and faint particles.
 */
export const StyledActionButton: React.FC<StyledActionButtonProps> = (props) => {
  const ref = useRef<HTMLButtonElement>(null);
  const lockTimerRef = useRef<number | null>(null);
  const [inView, setInView] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.01 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
      }
    };
  }, []);

  const guardClick = (action: () => void, lockMs = 280) => {
    if (busy || props.disabled) return;
    action();
    if (lockMs > 0) {
      setBusy(true);
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => {
        setBusy(false);
        lockTimerRef.current = null;
      }, lockMs);
    }
  };

  if (props.variant === 'teal-gold') {
    const { children, size = 'md', onClick, className = '', title, disabled, clickLockMs = 300 } = props;
    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-busy={busy || undefined}
        aria-label={props['aria-label']}
        title={title}
        data-inview={inView ? 'true' : 'false'}
        onClick={(e) => {
          guardClick(() => onClick?.(e), clickLockMs);
        }}
        className={`sb-teal-gold ${size === 'lg' ? 'sb-teal-gold-lg' : ''} ${className}`}
      >
        <span className="sb-teal-gold-glow" aria-hidden="true" />
        <span className="sb-teal-gold-rim" aria-hidden="true" />
        <span className="sb-teal-gold-label">{children}</span>
        <span className="sb-teal-gold-orb" aria-hidden="true">
          <ArrowUpRight className={size === 'lg' ? 'sb-teal-gold-arrow h-6 w-6 stroke-[2.25]' : 'sb-teal-gold-arrow h-5 w-5 stroke-[2.25]'} />
        </span>
      </button>
    );
  }

  const {
    checked,
    labelOff,
    labelOn,
    compact = false,
    onToggle,
    className = '',
    title,
    disabled,
    clickLockMs = 180,
  } = props;

  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={props['aria-label'] ?? (checked ? labelOn : labelOff)}
      title={title}
      disabled={disabled}
      data-checked={checked ? 'true' : 'false'}
      data-inview={inView ? 'true' : 'false'}
      onClick={() => guardClick(() => onToggle(!checked), clickLockMs)}
      className={`sb-clover-toggle ${compact ? 'sb-clover-toggle-compact' : ''} ${className}`}
    >
      <span className="sb-clover-orb-wrap" aria-hidden="true">
        <span className="sb-clover-particle sb-clover-particle-1" />
        <span className="sb-clover-particle sb-clover-particle-2" />
        <span className="sb-clover-particle sb-clover-particle-3" />
        <span className="sb-clover-orb">
          <CloverIcon />
        </span>
      </span>
      <span className="sb-clover-label">{checked ? labelOn : labelOff}</span>
    </button>
  );
};
