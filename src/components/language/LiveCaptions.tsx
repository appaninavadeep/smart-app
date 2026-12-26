import React, { useMemo } from 'react';
import { Captions } from 'lucide-react';

interface LiveCaptionsProps {
  text: string;
  pronunciation?: string;
  languageLabel?: string;
  rtl?: boolean;
  isPlaying: boolean;
  progress: number; // 0..1
  visible: boolean;
  onToggleVisible: () => void;
}

export const LiveCaptions: React.FC<LiveCaptionsProps> = ({
  text,
  pronunciation,
  languageLabel,
  rtl = false,
  isPlaying,
  progress,
  visible,
  onToggleVisible,
}) => {
  const words = useMemo(
    () =>
      text
        .replace(/\n+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.trim().length > 0),
    [text]
  );

  const pronWords = useMemo(
    () =>
      (pronunciation ?? '')
        .replace(/\n+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.trim().length > 0),
    [pronunciation]
  );

  const activeWordIdx = useMemo(() => {
    if (!isPlaying || words.length === 0) return -1;
    const clamped = Math.max(0, Math.min(0.9999, progress));
    return Math.floor(clamped * words.length);
  }, [isPlaying, progress, words.length]);

  const activePronIdx = useMemo(() => {
    if (!isPlaying || pronWords.length === 0) return -1;
    const clamped = Math.max(0, Math.min(0.9999, progress));
    return Math.floor(clamped * pronWords.length);
  }, [isPlaying, progress, pronWords.length]);

  if (!text.trim()) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]">
          <Captions className="h-3.5 w-3.5" />
          Live Captions {languageLabel ? `· ${languageLabel}` : ''}
        </span>
        <button
          type="button"
          onClick={onToggleVisible}
          aria-pressed={visible}
          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider transition ${
            visible
              ? 'border-[#8B5CF6]/60 bg-[#1F3D2B] text-[#F4EFE6]'
              : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
          }`}
        >
          CC {visible ? 'ON' : 'OFF'}
        </button>
      </div>

      {visible && (
        <div
          aria-live="polite"
          className="rounded-xl border border-[rgba(232,220,196,0.18)] bg-[#0C0C0C] px-4 py-3 text-center space-y-2 shadow-lg"
        >
          {/* Native script live caption line */}
          <p
            dir={rtl ? 'rtl' : 'ltr'}
            className="text-base sm:text-lg leading-relaxed font-semibold tracking-wide text-[#F4EFE6]"
          >
            {words.map((word, idx) => {
              const isActive = idx === activeWordIdx;
              const isPast = activeWordIdx >= 0 && idx < activeWordIdx;
              return (
                <span
                  key={`${idx}-${word}`}
                  className={`inline-block mr-1.5 rounded px-1 transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#1F3D2B] text-[#E8DCC4] ring-1 ring-[#8B5CF6]/70'
                      : isPast
                      ? 'text-[#F4EFE6]'
                      : 'text-[#B5AC9D]'
                  }`}
                >
                  {word}
                </span>
              );
            })}
          </p>

          {/* English pronunciation caption line */}
          {pronWords.length > 0 && (
            <p className="text-xs sm:text-sm leading-relaxed text-[#E8DCC4]/90 border-t border-[rgba(232,220,196,0.14)] pt-2">
              {pronWords.map((word, idx) => {
                const isActive = idx === activePronIdx;
                return (
                  <span
                    key={`p-${idx}-${word}`}
                    className={`inline-block mr-1 rounded px-0.5 transition-colors duration-150 ${
                      isActive ? 'bg-[#8B5CF6]/30 text-[#F4EFE6] font-semibold' : ''
                    }`}
                  >
                    {word}
                  </span>
                );
              })}
            </p>
          )}

          {/* Subtle progress bar */}
          {isPlaying && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-[rgba(232,220,196,0.14)]">
              <div
                className="h-full bg-[#8B5CF6] transition-[width] duration-100"
                style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
