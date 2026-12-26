import React, { useMemo, useState } from 'react';
import { Check, Info, Search } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode, type LanguageRegion } from '@/types';

export const MAX_ACTIVE_LANGUAGES = 6;

const REGIONS: Array<'All' | LanguageRegion> = [
  'All',
  'Popular',
  'South',
  'North',
  'East',
  'West',
  'North-East',
  'Classical',
];

interface LanguagePickerProps {
  selected: LanguageCode[];
  onChange: (next: LanguageCode[]) => void;
  compact?: boolean;
  maxSelected?: number;
}

export const LanguagePicker: React.FC<LanguagePickerProps> = ({
  selected,
  onChange,
  compact = false,
  maxSelected = MAX_ACTIVE_LANGUAGES,
}) => {
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<'All' | LanguageRegion>('All');

  const atLimit = selected.length >= maxSelected;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SUPPORTED_LANGUAGES.filter((l) => {
      const regionOk =
        region === 'All' || (region === 'Popular' ? Boolean(l.popular) : l.region === region);
      const queryOk =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.script.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q);
      return regionOk && queryOk;
    });
  }, [search, region]);

  const toggle = (code: LanguageCode) => {
    if (selected.includes(code)) {
      if (selected.length > 1) onChange(selected.filter((c) => c !== code));
      return;
    }
    if (selected.length >= maxSelected) return;
    onChange([...selected, code]);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--fg-secondary)]">
          <strong className={atLimit ? 'text-amber-600 dark:text-amber-300' : 'text-[#8B5CF6]'}>
            {selected.length} / {maxSelected}
          </strong>{' '}
          languages selected (learn up to {maxSelected} together from {SUPPORTED_LANGUAGES.length} Indian languages)
        </span>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onChange((['en', 'hi', 'kn', 'ml', 'ta', 'te'] as LanguageCode[]).slice(0, maxSelected))}
            className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-editorial)] px-2 py-0.5 font-medium text-[#1F3D2B] dark:text-[#62AD80] hover:border-[#1F3D2B]"
          >
            Popular 6
          </button>
          <button
            type="button"
            onClick={() => onChange((['en', 'kn', 'ml', 'ta', 'te'] as LanguageCode[]).slice(0, maxSelected))}
            className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-editorial)] px-2 py-0.5 font-medium text-[#8B5CF6] hover:border-[#8B5CF6]"
          >
            South 5
          </button>
          <button
            type="button"
            onClick={() => onChange((['en', 'hi', 'bn', 'mr', 'gu', 'pa'] as LanguageCode[]).slice(0, maxSelected))}
            className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-editorial)] px-2 py-0.5 font-medium text-[var(--fg-primary)] hover:border-[#1F3D2B]"
          >
            North/West 6
          </button>
          <button
            type="button"
            onClick={() => onChange(['en', 'hi', 'kn', 'ml'])}
            className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-editorial)] px-2 py-0.5 font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          >
            Reset 4
          </button>
        </div>
      </div>

      {atLimit && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-600/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>Maximum of {maxSelected} languages selected. Unselect one to swap in another language.</span>
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fg-secondary)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search 23 Indian languages (Tamil, Telugu, Urdu, Santali, Meitei...)"
          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-1.5 pl-9 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {REGIONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRegion(r)}
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium border transition ${
              region === r
                ? 'border-[#1F3D2B] bg-[#1F3D2B] text-[#F4EFE6]'
                : 'border-[var(--border-editorial)] bg-[var(--bg-card)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div
        className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 overflow-y-auto pr-1 ${
          compact ? 'max-h-44' : 'max-h-64'
        }`}
      >
        {filtered.map((lang) => {
          const active = selected.includes(lang.code);
          const disabled = !active && atLimit;
          return (
            <button
              key={lang.code}
              type="button"
              disabled={disabled}
              onClick={() => toggle(lang.code)}
              aria-pressed={active}
              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                active
                  ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                  : disabled
                  ? 'border-[var(--border-editorial)] bg-[var(--bg-card)]/40 text-[var(--fg-placeholder)] cursor-not-allowed opacity-55'
                  : 'border-[var(--border-editorial)] bg-[var(--bg-card)] text-[var(--fg-secondary)] hover:border-[#1F3D2B] hover:text-[var(--fg-primary)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold truncate">{lang.name}</span>
                {active && <Check className="h-3 w-3 shrink-0 text-[#8B5CF6]" />}
              </div>
              <span
                dir={lang.dir ?? 'ltr'}
                className={`block text-xs truncate mt-0.5 ${active ? 'text-[#E8DCC4]' : 'opacity-90'}`}
              >
                {lang.nativeName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
