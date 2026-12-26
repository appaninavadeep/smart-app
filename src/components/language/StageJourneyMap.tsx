import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Headphones,
  Infinity as InfinityIcon,
  Lock,
  MessageSquareText,
  Mic,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { PandaMascot, type PandaMood } from './PandaMascot';
import {
  getLearningLevel,
  getTenStageItems,
  getTierForLevel,
  LEVEL_TIERS,
  SENTENCE_START_LEVEL,
  STAGES_PER_LEVEL,
  type LearningLevel,
} from '@/data/levels';
import type { LanguageCode, LanguageMeta, VocabEntry } from '@/types';

const UNIT_COLORS = [
  { bg: '#58cc02', skirt: '#3d8f01', ring: 'rgba(88, 204, 2, 0.45)' },
  { bg: '#1cb0f6', skirt: '#117eb3', ring: 'rgba(28, 176, 246, 0.45)' },
  { bg: '#ce82ff', skirt: '#8d3ec9', ring: 'rgba(206, 130, 255, 0.45)' },
  { bg: '#ff9600', skirt: '#c26c00', ring: 'rgba(255, 150, 0, 0.45)' },
  { bg: '#61dca3', skirt: '#2a9d6d', ring: 'rgba(97, 220, 163, 0.45)' },
  { bg: '#22d3ee', skirt: '#0b879c', ring: 'rgba(34, 211, 238, 0.45)' },
];

// Gentle S-curve mobile/winding path x-positions inside a 140px SVG track
const CURVE_X = [70, 108, 118, 86, 40, 24, 52, 98];

interface StageOrbitViewProps {
  level: LearningLevel;
  done: boolean;
  doneStages: number;
  completedLevelsCount: number;
  unlockedLevel: number;
  previewLang?: LanguageMeta;
  speakingKey: string | null;
  getTranslation: (
    word: VocabEntry,
    code: LanguageCode
  ) => { native_script: string; transliteration: string } | undefined;
  onSpeak: (text: string, lang: LanguageMeta['code'], key: string, rate?: number, translit?: string) => void;
  onBack: () => void;
  onSelectLevel: (lvl: LearningLevel) => void;
  onOpenNotes: (lvl: LearningLevel) => void;
  onStartStage: (lvl: LearningLevel, stageNum: number) => void;
}

export const StageOrbitView: React.FC<StageOrbitViewProps> = ({
  level,
  done,
  doneStages,
  completedLevelsCount,
  unlockedLevel,
  previewLang,
  speakingKey,
  getTranslation,
  onSpeak,
  onBack,
  onSelectLevel,
  onOpenNotes,
  onStartStage,
}) => {
  const color = UNIT_COLORS[(level.level - 1) % UNIT_COLORS.length];
  const tenStages = useMemo(() => getTenStageItems(level), [level]);
  const isLevelLocked = level.level > unlockedLevel && !done;
  const activeStageNum = done ? STAGES_PER_LEVEL : Math.min(STAGES_PER_LEVEL, doneStages + 1);

  const [focusedStage, setFocusedStage] = useState<number>(activeStageNum);
  const [pandaOverride, setPandaOverride] = useState<{ mood: PandaMood; caption: string } | null>(null);

  const pandaMood: PandaMood = useMemo(() => {
    if (pandaOverride) return pandaOverride.mood;
    if (isLevelLocked) return 'waiting';
    if (done && completedLevelsCount >= 2) return 'ecstatic';
    if (done) return 'happy';
    if (doneStages > 0) return 'encouraging';
    if (completedLevelsCount >= 1) return 'welcoming';
    return 'curious';
  }, [pandaOverride, isLevelLocked, done, completedLevelsCount, doneStages]);

  const focusedEntry = tenStages[focusedStage - 1] ?? tenStages[0];
  const focusedTr = focusedEntry && previewLang ? getTranslation(focusedEntry.item, previewLang.code) : undefined;
  const focusedDone = focusedStage <= doneStages;
  const focusedLocked = isLevelLocked || (!done && focusedStage > doneStages + 1);

  const getStageIcon = (idx: number, stageDone: boolean, stageLocked: boolean) => {
    if (stageDone) return Check;
    if (idx === STAGES_PER_LEVEL - 1) return Trophy;
    if (idx === 4) return Gift;
    if (stageLocked && idx > 1) return idx % 2 === 1 ? Mic : Headphones;
    return idx % 2 === 1 ? Zap : BookOpen;
  };

  const pct = Math.round((doneStages / STAGES_PER_LEVEL) * 100);
  const ringCircumference = 2 * Math.PI * 44;

  const handleNodeSelect = (stageNum: number, stageDone: boolean, stageLocked: boolean) => {
    setFocusedStage(stageNum);
    if (stageLocked) {
      setPandaOverride({
        mood: 'waiting',
        caption: `Stage ${stageNum} awaits — tap Start to jump ahead or clear earlier stages!`,
      });
    } else if (stageDone) {
      setPandaOverride({
        mood: 'happy',
        caption: `Stage ${stageNum} mastered! Replay anytime for extra XP.`,
      });
    } else {
      setPandaOverride({
        mood: 'encouraging',
        caption: `Stage ${stageNum} is ready — let's learn together!`,
      });
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Top Unit Banner matching reference screenshot */}
      <div
        className="rounded-3xl border p-4 sm:p-5 space-y-3 shadow-lg"
        style={{
          background: `linear-gradient(135deg, ${color.bg}22, rgba(15, 27, 49, 0.94))`,
          borderColor: `${color.bg}55`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="slh-mobile-target inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#070c14]/70 px-3.5 py-1.5 text-xs font-bold text-white hover:border-[#61dca3]/60"
          >
            <ChevronLeft className="h-4 w-4" /> Back to Levels
          </button>
          <div className="flex items-center gap-1.5">
            {level.level > 1 && (
              <button
                type="button"
                onClick={() => onSelectLevel(getLearningLevel(level.level - 1))}
                className="rounded-full border border-white/15 bg-[#070c14]/70 px-3 py-1.5 text-[11px] font-bold text-white"
              >
                ← Lv {level.level - 1}
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectLevel(getLearningLevel(level.level + 1))}
              className="rounded-full border border-white/15 bg-[#070c14]/70 px-3 py-1.5 text-[11px] font-bold text-white"
            >
              Lv {level.level + 1} →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-[#e6ebf2]/85">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: color.bg, boxShadow: `0 0 10px ${color.bg}` }}
              />
              Level {level.level} · {doneStages}/{STAGES_PER_LEVEL} Stages Complete
            </p>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white truncate">
              {level.title}
            </h1>
            <p className="text-xs text-[#b3b8d4] mt-0.5">{level.grammarFocus}</p>
          </div>

          <button
            type="button"
            onClick={() => onOpenNotes(level)}
            className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border border-b-4 px-4 py-2 text-xs font-extrabold text-white transition active:translate-y-0.5"
            style={{
              backgroundColor: color.bg,
              borderColor: color.skirt,
            }}
          >
            <BookOpen className="h-4 w-4" /> Notes
          </button>
        </div>
      </div>

      {/* ================= DESKTOP ORBITAL CIRCULAR LEARNING WORLD (md+) ================= */}
      <div className="hidden md:grid lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-center rounded-3xl border lm-card p-6 lg:p-8 relative overflow-hidden">
        {/* Decorative background rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20"
          style={{ background: `radial-gradient(circle, ${color.bg}, transparent 70%)` }}
        />

        {/* Circular Orbital Stage Arena */}
        <div className="relative mx-auto w-[500px] h-[500px] lg:w-[540px] lg:h-[540px] flex items-center justify-center">
          {/* Circular Dashed Track & Progress Arc SVG */}
          <svg
            viewBox="0 0 540 540"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="270"
              cy="270"
              r="196"
              fill="none"
              stroke="rgba(148,163,184,0.18)"
              strokeWidth="18"
            />
            <circle
              cx="270"
              cy="270"
              r="196"
              fill="none"
              stroke={color.bg}
              strokeOpacity="0.45"
              strokeWidth="3"
              strokeDasharray="8 10"
            />
            {doneStages > 0 && (
              <circle
                cx="270"
                cy="270"
                r="196"
                fill="none"
                stroke="#34d399"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 196}
                strokeDashoffset={2 * Math.PI * 196 * (1 - doneStages / STAGES_PER_LEVEL)}
                transform="rotate(-90 270 270)"
              />
            )}
            {/* Decorative stars/sparkles */}
            <circle cx="88" cy="116" r="3" fill="#61dca3" opacity="0.55" />
            <circle cx="456" cy="134" r="3.5" fill="#22d3ee" opacity="0.55" />
            <circle cx="96" cy="412" r="3" fill="#fbbf24" opacity="0.5" />
            <circle cx="446" cy="402" r="3.5" fill={color.bg} opacity="0.55" />
          </svg>

          {/* Central Circular Panda Sanctuary */}
          <div className="relative z-10 flex h-56 w-56 flex-col items-center justify-center rounded-full border-2 border-[#61dca3]/35 bg-gradient-to-b from-[#132340]/95 to-[#0b1428]/98 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] p-3">
            <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="4" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#61dca3"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - pct / 100)}
              />
            </svg>
            <PandaMascot
              mood={pandaMood}
              size="md"
              caption={pandaOverride?.caption}
              onTap={() =>
                setPandaOverride({
                  mood: done ? 'ecstatic' : 'encouraging',
                  caption: `Level ${level.level}: ${doneStages}/${STAGES_PER_LEVEL} complete!`,
                })
              }
            />
          </div>

          {/* 10 Orbital Raised 3D Circular Stage Platforms */}
          {tenStages.map((_, sIdx) => {
            const stageNum = sIdx + 1;
            const angle = -Math.PI / 2 + (sIdx * 2 * Math.PI) / STAGES_PER_LEVEL;
            const radiusPct = 36.5; // matches 196 / 540
            const leftPct = 50 + radiusPct * Math.cos(angle);
            const topPct = 50 + radiusPct * Math.sin(angle);

            const stageDone = stageNum <= doneStages;
            const stageActive = stageNum === activeStageNum && !done && !isLevelLocked;
            const stageLocked = isLevelLocked || (!done && stageNum > activeStageNum);
            const isSelected = stageNum === focusedStage;
            const StageIcon = getStageIcon(sIdx, stageDone, stageLocked);

            return (
              <div
                key={stageNum}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
              >
                {stageActive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2.5 rounded-full border-[3px] border-dashed animate-spin"
                    style={{ borderColor: color.bg, animationDuration: '9s' }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleNodeSelect(stageNum, stageDone, stageLocked)}
                  onDoubleClick={() => onStartStage(level, stageNum)}
                  aria-label={`Level ${level.level} Stage ${stageNum}`}
                  style={{
                    backgroundColor: stageDone
                      ? '#58cc02'
                      : stageActive
                      ? color.bg
                      : '#283548',
                    boxShadow: stageDone
                      ? '0 6px 0 #3d8f01, 0 12px 20px rgba(0,0,0,0.45)'
                      : stageActive
                      ? `0 6px 0 ${color.skirt}, 0 0 22px ${color.ring}`
                      : '0 6px 0 #161f2c, 0 8px 14px rgba(0,0,0,0.35)',
                  }}
                  className={`relative grid h-14 w-14 place-items-center rounded-full border-t border-white/25 transition-transform duration-150 active:translate-y-1 hover:scale-110 ${
                    isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0b1428]' : ''
                  } ${stageLocked && !stageDone ? 'opacity-80 text-slate-300' : 'text-white'}`}
                >
                  <StageIcon className="h-5 w-5 drop-shadow-sm" />
                  <span className="absolute -bottom-2 rounded-full bg-[#070c14] border border-white/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                    {stageNum}
                  </span>
                  {stageLocked && !stageDone && (
                    <Lock className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-[#0f172a] p-0.5 text-slate-300" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Selected Stage Launch Popover Card (matches frame_2 in video!) */}
        {focusedEntry && (
          <div className="rounded-3xl border border-[#61dca3]/35 bg-[#0f1b31]/95 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span
                className="rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: focusedDone ? 'rgba(88,204,2,0.2)' : `${color.bg}28`,
                  color: focusedDone ? '#6ee7b7' : '#ffffff',
                }}
              >
                Stage {focusedStage} of {STAGES_PER_LEVEL}
              </span>
              {focusedDone ? (
                <span className="inline-flex items-center gap-0.5 text-amber-300 text-xs font-bold">
                  <Star className="h-3.5 w-3.5 fill-amber-300" /> Done
                </span>
              ) : focusedLocked ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <Lock className="h-3 w-3" /> Upcoming
                </span>
              ) : (
                <span className="text-[11px] font-bold text-[#61dca3]">Active Stage</span>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-[#b3b8d4]">
                {focusedStage % 2 === 0 ? 'Practice Quiz Challenge' : 'Learn & Pronounce'}
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold text-white">
                {focusedEntry.isSentence ? '“' : ''}
                {focusedEntry.item.english_word}
                {focusedEntry.isSentence ? '”' : ''}
              </h2>
              {focusedTr && previewLang && (
                <p className="mt-1.5 text-sm font-semibold" style={{ color: previewLang.accent }}>
                  <span dir={previewLang.dir ?? 'ltr'}>{focusedTr.native_script}</span>{' '}
                  <span className="text-xs text-cyan-300">· {focusedTr.transliteration}</span>
                </p>
              )}
              {focusedEntry.literalOrder && (
                <p className="mt-1 text-[11px] text-[#b3b8d4]">Word order: {focusedEntry.literalOrder}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {focusedTr && previewLang && (
                <button
                  type="button"
                  aria-label={`Listen to Stage ${focusedStage}`}
                  onClick={() =>
                    onSpeak(
                      focusedTr.native_script,
                      previewLang.code,
                      `orbit-${level.level}-${focusedStage}`,
                      0.9,
                      focusedTr.transliteration
                    )
                  }
                  className="rounded-2xl border border-white/15 bg-[#070c14]/70 p-3 hover:border-cyan-400/50"
                >
                  <Volume2
                    className={`h-4 w-4 ${
                      speakingKey === `orbit-${level.level}-${focusedStage}`
                        ? 'animate-pulse text-[#61dca3]'
                        : 'text-cyan-300'
                    }`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartStage(level, focusedStage)}
                className="flex-1 rounded-2xl border-b-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
                style={{
                  backgroundColor: focusedDone ? '#58cc02' : color.bg,
                  borderColor: focusedDone ? '#3d8f01' : color.skirt,
                }}
              >
                {focusedDone ? `Replay Stage ${focusedStage}` : `Start Stage ${focusedStage} +20 XP`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= MOBILE VERTICAL WINDING PATH (matching Duolingo screenshot) ================= */}
      <div className="md:hidden space-y-5">
        {/* Top Panda Stage Companion Card */}
        <div className="rounded-3xl border border-[#61dca3]/30 bg-[#0f1b31]/92 p-4 flex items-center gap-3.5 shadow-lg">
          <PandaMascot
            mood={pandaMood}
            size="sm"
            caption=""
            onTap={() =>
              setPandaOverride({
                mood: done ? 'ecstatic' : 'encouraging',
                caption: `${doneStages}/${STAGES_PER_LEVEL} stages complete!`,
              })
            }
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11px] font-bold text-[#61dca3]">
              {pandaOverride?.caption ??
                (done
                  ? `Level ${level.level} cleared!`
                  : `Stage ${activeStageNum} of ${STAGES_PER_LEVEL} up next`)}
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: color.bg }}
              />
            </div>
            <button
              type="button"
              onClick={() => onStartStage(level, focusedStage)}
              className="mt-1 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-extrabold uppercase text-white"
              style={{ backgroundColor: color.bg }}
            >
              {focusedDone ? `Replay S${focusedStage}` : `Continue S${focusedStage}`} →
            </button>
          </div>
        </div>

        {/* Vertical S-Curve Raised 3D Stage Nodes */}
        <div className="relative mx-auto flex max-w-[300px] flex-col items-center py-2">
          {tenStages.map(({ item, isSentence }, sIdx) => {
            const stageNum = sIdx + 1;
            const curX = CURVE_X[sIdx % CURVE_X.length];
            const prevX = sIdx > 0 ? CURVE_X[(sIdx - 1) % CURVE_X.length] : curX;
            const nextX = CURVE_X[(sIdx + 1) % CURVE_X.length];
            const stageDone = stageNum <= doneStages;
            const stageActive = stageNum === activeStageNum && !done && !isLevelLocked;
            const stageLocked = isLevelLocked || (!done && stageNum > activeStageNum);
            const StageIcon = getStageIcon(sIdx, stageDone, stageLocked);

            return (
              <div key={stageNum} className="relative flex w-full flex-col items-center">
                <div className="relative h-[102px] w-[140px] flex items-center justify-center">
                  <svg
                    viewBox="0 0 140 102"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {sIdx > 0 && (
                      <path
                        d={`M ${prevX} 0 C ${prevX} 26, ${curX} 26, ${curX} 51`}
                        fill="none"
                        stroke={stageDone ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                        strokeWidth="4"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                      />
                    )}
                    {sIdx < STAGES_PER_LEVEL - 1 && (
                      <path
                        d={`M ${curX} 51 C ${curX} 76, ${nextX} 76, ${nextX} 102`}
                        fill="none"
                        stroke={stageDone ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                        strokeWidth="4"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                      />
                    )}
                  </svg>

                  <div
                    style={{ transform: `translateX(${curX - 70}px)` }}
                    className="relative z-10 flex flex-col items-center"
                  >
                    {stageActive && (
                      <span
                        className="mb-1.5 rounded-xl border border-white/20 bg-[#0b1428] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-lg animate-bounce"
                        style={{ color: color.bg }}
                      >
                        Start
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onStartStage(level, stageNum)}
                      aria-label={`Play Level ${level.level} Stage ${stageNum}`}
                      style={{
                        backgroundColor: stageDone
                          ? '#58cc02'
                          : stageActive
                          ? color.bg
                          : '#2b3648',
                        boxShadow: stageDone
                          ? '0 6px 0 #3d8f01'
                          : stageActive
                          ? `0 6px 0 ${color.skirt}, 0 0 0 4px ${color.ring}`
                          : '0 6px 0 #18202c',
                      }}
                      className="grid h-16 w-16 place-items-center rounded-full border-t border-white/25 text-white transition active:translate-y-1 touch-manipulation"
                    >
                      <StageIcon className="h-6 w-6" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] font-semibold text-[#b3b8d4] text-center max-w-[230px] truncate -mt-1 mb-1">
                  S{stageNum}: {isSentence ? '“' : ''}{item.english_word}{isSentence ? '”' : ''}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Finish / Next Level Road Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border lm-card p-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border lm-pill px-4 py-2 text-xs font-bold"
        >
          ← All Levels
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectLevel(getLearningLevel(level.level + 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300"
        >
          Next Level Stage Road (Lv {level.level + 1}) →
        </button>
      </div>
    </div>
  );
};

interface LevelOrbitRoadProps {
  visibleLevels: LearningLevel[];
  pageStart: number;
  pageEnd: number;
  levelPage: number;
  unlockedLevel: number;
  completedLevels: number[];
  levelStars: Record<number, number>;
  stageProgress: Record<number, number>;
  activeLanguagesCount: number;
  jumpInput: string;
  setJumpInput: (v: string) => void;
  setLevelPage: React.Dispatch<React.SetStateAction<number>>;
  onJumpToLevel: (n: number) => void;
  onOpenStageRoad: (lvl: LearningLevel) => void;
  onOpenNotes: (lvl: LearningLevel) => void;
  onStartLevel: (lvl: LearningLevel, stageNum?: number) => void;
  onExploreMatrix: () => void;
}

export const LevelOrbitRoad: React.FC<LevelOrbitRoadProps> = ({
  visibleLevels,
  pageStart,
  pageEnd,
  levelPage,
  unlockedLevel,
  completedLevels,
  levelStars,
  stageProgress,
  activeLanguagesCount,
  jumpInput,
  setJumpInput,
  setLevelPage,
  onJumpToLevel,
  onOpenStageRoad,
  onOpenNotes,
  onStartLevel,
  onExploreMatrix,
}) => {
  const [lockedWaitLvl, setLockedWaitLvl] = useState<number | null>(null);
  const [selectedPopLvl, setSelectedPopLvl] = useState<number | null>(unlockedLevel);

  const activeLevelObj = getLearningLevel(unlockedLevel);
  const activeStagesDone = stageProgress[unlockedLevel] ?? 0;

  const pandaMood: PandaMood = useMemo(() => {
    if (lockedWaitLvl !== null) return 'waiting';
    if (completedLevels.length >= 2) return 'ecstatic';
    if (completedLevels.length === 1) return 'happy';
    if (activeStagesDone > 0) return 'encouraging';
    if (unlockedLevel > 1) return 'welcoming';
    return 'curious';
  }, [lockedWaitLvl, completedLevels.length, activeStagesDone, unlockedLevel]);

  const pandaCaption = useMemo(() => {
    if (lockedWaitLvl !== null) {
      return `Level ${lockedWaitLvl} is locked ahead — tap Open to preview or keep clearing Lv ${unlockedLevel}!`;
    }
    if (completedLevels.length >= 2) {
      return `${completedLevels.length} levels cleared! Panda is cheering for you!`;
    }
    if (completedLevels.length === 1) {
      return 'Awesome first victory! Ready for the next stage?';
    }
    if (activeStagesDone > 0) {
      return `Great momentum on Level ${unlockedLevel} (${activeStagesDone}/${STAGES_PER_LEVEL} stages)!`;
    }
    return 'Hi! Tap any glowing circular stage to begin!';
  }, [lockedWaitLvl, completedLevels.length, activeStagesDone, unlockedLevel]);

  // Split 20 levels per page into 4 themed 5-level Units (matching SECTION · UNIT style)
  const unitGroups = useMemo(() => {
    const groups: LearningLevel[][] = [];
    for (let i = 0; i < visibleLevels.length; i += 5) {
      groups.push(visibleLevels.slice(i, i + 5));
    }
    return groups;
  }, [visibleLevels]);

  const activeTier = getTierForLevel(pageStart);

  return (
    <div className="space-y-5 pb-10">
      {/* Central Circular Panda Stage Sanctuary Hero */}
      <div className="rounded-3xl border border-[#61dca3]/30 lm-card p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #61dca3, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          {/* Central Circular Panda Platform */}
          <div className="relative shrink-0 grid place-items-center h-44 w-44 sm:h-48 sm:w-48 rounded-full border-2 border-[#61dca3]/40 bg-gradient-to-b from-[#132340] to-[#0b1428] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-cyan-300/30"
            />
            <PandaMascot
              mood={pandaMood}
              size="lg"
              caption=""
              onTap={() => setLockedWaitLvl(null)}
            />
          </div>

          <div className="flex-1 text-center md:text-left space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#61dca3]/35 bg-[#61dca3]/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#61dca3]">
              <InfinityIcon className="h-3.5 w-3.5" /> Circular Panda Journey · Levels {pageStart}–{pageEnd}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Level {unlockedLevel}: {activeLevelObj.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#b3b8d4] max-w-xl">{pandaCaption}</p>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartLevel(activeLevelObj)}
                className="slh-mobile-target inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#3d8f01] bg-[#58cc02] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
              >
                <Zap className="h-4 w-4" /> Continue Level {unlockedLevel}
              </button>
              <button
                type="button"
                onClick={() => onOpenStageRoad(activeLevelObj)}
                className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-[#0f1b31] px-4 py-2.5 text-xs font-bold text-white hover:border-[#61dca3]/60"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#61dca3]" /> 10-Stage Orbit
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Infinite Level Navigator & Jump Bar */}
      <div className="rounded-3xl border lm-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_TIERS.map((tier) => {
              const active = activeTier.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    setLockedWaitLvl(null);
                    onJumpToLevel(tier.startLevel);
                  }}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'text-white border-transparent shadow-sm'
                      : 'lm-card-alt lm-muted hover:text-[var(--lm-text)]'
                  }`}
                  style={active ? { backgroundColor: tier.accent } : undefined}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setLockedWaitLvl(null);
              onJumpToLevel(Number(jumpInput));
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="number"
              min={1}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              aria-label="Jump to any level number"
              placeholder="Lv #"
              className="w-20 rounded-full border lm-card-alt px-3 py-1.5 text-xs font-bold text-center focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full lm-pill border px-3.5 py-1.5 text-[11px] font-extrabold uppercase hover:border-white/25"
            >
              Go
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--lm-border)] text-xs">
          <button
            type="button"
            disabled={levelPage === 0}
            onClick={() => setLevelPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-full border lm-pill px-3.5 py-1.5 font-bold disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" /> Prev 20
          </button>
          <span className="font-mono-tech text-[11px] lm-muted">
            Road Page {levelPage + 1} / ∞
          </span>
          <button
            type="button"
            onClick={() => setLevelPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-full border lm-pill px-3.5 py-1.5 font-bold hover:border-white/25"
          >
            Next 20 <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Unit Sections with 3D Circular Progression Nodes */}
      {unitGroups.map((unitLevels, uIdx) => {
        const firstLvl = unitLevels[0];
        const unitColor = UNIT_COLORS[(levelPage * 4 + uIdx) % UNIT_COLORS.length];
        const unitDoneCount = unitLevels.filter((l) => completedLevels.includes(l.level)).length;

        return (
          <section key={firstLvl.level} className="space-y-4">
            {/* Level 20 Milestone Signpost */}
            {unitLevels.some((l) => l.level === SENTENCE_START_LEVEL) && (
              <div className="rounded-3xl border border-sky-400/40 bg-gradient-to-r from-[#1cb0f6]/20 via-indigo-500/20 to-[#ce82ff]/20 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                    <MessageSquareText className="h-3.5 w-3.5" /> Level 20 Road Milestone
                  </p>
                  <h2 className="mt-0.5 font-display text-lg font-extrabold">
                    Beginner-Friendly Sentences Begin!
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotes(getLearningLevel(SENTENCE_START_LEVEL))}
                  className="rounded-full border lm-pill px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                >
                  Sentence Notes
                </button>
              </div>
            )}

            {/* Colored 3D Unit Banner matching Duolingo screenshot */}
            <div
              className="rounded-2xl border-b-4 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-md"
              style={{
                backgroundColor: unitColor.bg,
                borderColor: unitColor.skirt,
                color: '#ffffff',
              }}
            >
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-90">
                  Section {levelPage + 1}, Unit {uIdx + 1} · {unitDoneCount}/{unitLevels.length} Cleared
                </p>
                <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                  {firstLvl.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenNotes(firstLvl)}
                title="Open unit guidebook & notes"
                className="shrink-0 rounded-xl border border-white/25 bg-black/15 px-3 py-2 text-xs font-extrabold hover:bg-black/25 inline-flex items-center gap-1.5"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Guide</span>
              </button>
            </div>

            {/* DESKTOP: Curved Orbital Arc Track of 5 Raised 3D Level Platforms (md+) */}
            <div className="hidden md:block rounded-3xl border lm-card px-6 py-7 relative overflow-hidden">
              {/* Connecting Curved SVG Path */}
              <svg
                viewBox="0 0 800 130"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-6 h-[110px] w-[calc(100%-5rem)]"
              >
                <path
                  d="M 40 85 Q 220 12 400 72 T 760 45"
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 40 85 Q 220 12 400 72 T 760 45"
                  fill="none"
                  stroke={unitColor.bg}
                  strokeOpacity="0.55"
                  strokeWidth="3"
                  strokeDasharray="8 8"
                  strokeLinecap="round"
                />
              </svg>

              <div className="relative z-10 grid grid-cols-5 gap-3 items-start pt-2">
                {unitLevels.map((lvl, idx) => {
                  const done = completedLevels.includes(lvl.level);
                  const isActive = lvl.level === unlockedLevel && !done;
                  const isLocked = lvl.level > unlockedLevel && !done;
                  const stars = levelStars[lvl.level] ?? 0;
                  const doneStages = done ? STAGES_PER_LEVEL : (stageProgress[lvl.level] ?? 0);
                  const arcY = [24, 0, 18, 4, 22][idx % 5];
                  const NodeIcon = done
                    ? Trophy
                    : isLocked
                    ? idx === 4
                      ? Gift
                      : idx % 2 === 0
                      ? Star
                      : Headphones
                    : lvl.kind === 'sentences'
                    ? MessageSquareText
                    : Star;

                  return (
                    <div
                      key={lvl.level}
                      data-level-card={lvl.level}
                      style={{ marginTop: arcY }}
                      className="flex flex-col items-center text-center"
                    >
                      {isActive && (
                        <span
                          className="mb-2 rounded-xl border border-white/20 bg-[#0b1428] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                          style={{ color: unitColor.bg }}
                        >
                          Start
                        </span>
                      )}

                      <div className="relative">
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-2.5 rounded-full border-[3px] border-dashed animate-spin"
                            style={{ borderColor: unitColor.bg, animationDuration: '9s' }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPopLvl(lvl.level);
                            if (isLocked) setLockedWaitLvl(lvl.level);
                            else setLockedWaitLvl(null);
                            onOpenStageRoad(lvl);
                          }}
                          aria-label={`Open Level ${lvl.level}: ${lvl.title}`}
                          style={{
                            backgroundColor: done
                              ? '#58cc02'
                              : isActive
                              ? unitColor.bg
                              : '#2b3648',
                            boxShadow: done
                              ? '0 7px 0 #3d8f01, 0 12px 20px rgba(0,0,0,0.4)'
                              : isActive
                              ? `0 7px 0 ${unitColor.skirt}, 0 0 22px ${unitColor.ring}`
                              : '0 7px 0 #18202c, 0 8px 14px rgba(0,0,0,0.35)',
                          }}
                          className={`relative grid h-[70px] w-[70px] place-items-center rounded-full border-t border-white/25 transition-transform duration-150 active:translate-y-1 hover:scale-108 ${
                            selectedPopLvl === lvl.level ? 'ring-2 ring-white/60' : ''
                          } ${isLocked ? 'text-slate-300 opacity-85' : 'text-white'}`}
                        >
                          <NodeIcon className="h-7 w-7" />
                          <span className="absolute -bottom-2 rounded-full bg-[#070c14] border border-white/20 px-2 py-0.5 font-mono-tech text-[10px] font-extrabold text-white">
                            {lvl.level}
                          </span>
                          {isLocked && (
                            <Lock className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-[#0f172a] p-0.5 text-slate-300" />
                          )}
                        </button>
                      </div>

                      {done ? (
                        <div className="mt-3 flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'opacity-25'
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-[10px] font-mono-tech text-[#b3b8d4]">
                          {doneStages}/{STAGES_PER_LEVEL}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs font-bold text-white line-clamp-1 max-w-[130px]">
                        {lvl.title}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MOBILE: Vertical S-Curve Raised 3D Level Path (matching Duolingo screenshot) */}
            <div className="md:hidden relative mx-auto flex max-w-[320px] flex-col items-center py-2">
              {unitLevels.map((lvl, idx) => {
                const curX = CURVE_X[idx % CURVE_X.length];
                const prevX = idx > 0 ? CURVE_X[(idx - 1) % CURVE_X.length] : curX;
                const nextX = CURVE_X[(idx + 1) % CURVE_X.length];
                const done = completedLevels.includes(lvl.level);
                const isActive = lvl.level === unlockedLevel && !done;
                const isLocked = lvl.level > unlockedLevel && !done;
                const stars = levelStars[lvl.level] ?? 0;
                const doneStages = done ? STAGES_PER_LEVEL : (stageProgress[lvl.level] ?? 0);
                const NodeIcon = done
                  ? Trophy
                  : isLocked
                  ? idx === 4
                    ? Gift
                    : idx % 2 === 0
                    ? Star
                    : Mic
                  : lvl.kind === 'sentences'
                  ? MessageSquareText
                  : Star;

                return (
                  <div
                    key={lvl.level}
                    data-level-card={lvl.level}
                    className="relative flex w-full flex-col items-center"
                  >
                    <div className="relative h-[112px] w-[140px] flex items-center justify-center">
                      <svg
                        viewBox="0 0 140 112"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      >
                        {idx > 0 && (
                          <path
                            d={`M ${prevX} 0 C ${prevX} 28, ${curX} 28, ${curX} 56`}
                            fill="none"
                            stroke={done ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                            strokeWidth="4"
                            strokeDasharray="6 6"
                            strokeLinecap="round"
                          />
                        )}
                        {idx < unitLevels.length - 1 && (
                          <path
                            d={`M ${curX} 56 C ${curX} 84, ${nextX} 84, ${nextX} 112`}
                            fill="none"
                            stroke={done ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                            strokeWidth="4"
                            strokeDasharray="6 6"
                            strokeLinecap="round"
                          />
                        )}
                      </svg>

                      <div
                        style={{ transform: `translateX(${curX - 70}px)` }}
                        className="relative z-10 flex flex-col items-center"
                      >
                        {isActive && (
                          <span
                            className="mb-1 rounded-xl border border-white/20 bg-[#0b1428] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                            style={{ color: unitColor.bg }}
                          >
                            Start
                          </span>
                        )}
                        <div className="relative">
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-2 rounded-full border-[3px] border-dashed animate-spin"
                              style={{ borderColor: unitColor.bg, animationDuration: '9s' }}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isLocked) setLockedWaitLvl(lvl.level);
                              else setLockedWaitLvl(null);
                              onOpenStageRoad(lvl);
                            }}
                            aria-label={`Open Level ${lvl.level}: ${lvl.title}`}
                            style={{
                              backgroundColor: done
                                ? '#58cc02'
                                : isActive
                                ? unitColor.bg
                                : '#2b3648',
                              boxShadow: done
                                ? '0 6px 0 #3d8f01'
                                : isActive
                                ? `0 6px 0 ${unitColor.skirt}, 0 0 18px ${unitColor.ring}`
                                : '0 6px 0 #18202c',
                            }}
                            className={`relative grid h-[68px] w-[68px] place-items-center rounded-full border-t border-white/25 transition active:translate-y-1 touch-manipulation ${
                              isLocked ? 'text-slate-300 opacity-85' : 'text-white'
                            }`}
                          >
                            <NodeIcon className="h-6 w-6" />
                            <span className="absolute -bottom-2 rounded-full bg-[#070c14] border border-white/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                              {lvl.level}
                            </span>
                            {isLocked && (
                              <Lock className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-[#0f172a] p-0.5 text-slate-300" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="mb-1 flex items-center gap-2 text-center">
                      <span className="text-xs font-bold text-white truncate max-w-[180px]">
                        {lvl.title}
                      </span>
                      {done ? (
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3 w-3 ${
                                s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'opacity-25'
                              }`}
                            />
                          ))}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono-tech text-[#b3b8d4]">
                          {doneStages}/{STAGES_PER_LEVEL}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Infinite Bottom Road Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border lm-card p-4">
        <button
          type="button"
          disabled={levelPage === 0}
          onClick={() => {
            setLevelPage((p) => Math.max(0, p - 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border lm-pill px-4 py-2 text-xs font-bold disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" /> Prev 20
        </button>
        <button
          type="button"
          onClick={() => onJumpToLevel(SENTENCE_START_LEVEL)}
          className="rounded-full border lm-pill px-4 py-2 text-xs font-bold text-sky-400"
        >
          Lv {SENTENCE_START_LEVEL} Sentences
        </button>
        <button
          type="button"
          onClick={() => {
            setLevelPage((p) => p + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
        >
          Continue Road (Lv {pageEnd + 1}–{pageEnd + 20}) <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* UP NEXT preview card */}
      <div className="rounded-2xl border-2 lm-card p-6 text-center space-y-3 shadow-sm">
        <span className="inline-block rounded-lg lm-card-alt border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider lm-muted">
          Up Next
        </span>
        <h3 className="font-display text-xl font-extrabold">
          Section 2 · Fluent Conversations
        </h3>
        <p className="text-xs lm-muted max-w-md mx-auto">
          Master everyday phrases, grammar patterns, and rapid voice drills across all {activeLanguagesCount} of your active Indian languages.
        </p>
        <button
          type="button"
          onClick={onExploreMatrix}
          className="rounded-xl border-2 border-b-4 lm-card-alt px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] dark:text-[#49c0f8]"
        >
          Explore All Words in Matrix
        </button>
      </div>
    </div>
  );
};
