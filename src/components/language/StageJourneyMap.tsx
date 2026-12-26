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
import { JellyfishPet, type PetMood } from './JellyfishPet';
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

// Gentle S-curve horizontal offsets centered inside a 140px SVG track
const CURVE_X = [70, 106, 116, 86, 40, 24, 52, 98];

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
  const [petOverride, setPetOverride] = useState<{ mood: PetMood; caption: string } | null>(null);

  const petMood: PetMood = useMemo(() => {
    if (petOverride) return petOverride.mood;
    if (isLevelLocked) return 'waiting';
    if (done && completedLevelsCount >= 2) return 'ecstatic';
    if (done) return 'happy';
    if (doneStages > 0) return 'encouraging';
    if (completedLevelsCount >= 1) return 'welcoming';
    return 'curious';
  }, [petOverride, isLevelLocked, done, completedLevelsCount, doneStages]);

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
      setPetOverride({
        mood: 'waiting',
        caption: `Stage ${stageNum} awaits — clear earlier stages or tap Start!`,
      });
    } else if (stageDone) {
      setPetOverride({
        mood: 'happy',
        caption: `Stage ${stageNum} mastered! Replay anytime for extra XP.`,
      });
    } else {
      setPetOverride({
        mood: 'encouraging',
        caption: `Stage ${stageNum} is glowing — ready to dive in!`,
      });
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Top Unit Banner */}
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

      {/* Top-to-Bottom Stages (Desktop: Top-to-Bottom Winding Path + Floating Pet Sanctuary; Mobile: Compact Pet Card + Winding S-Curve) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        {/* TOP-TO-BOTTOM VERTICAL WINDING STAGE JOURNEY (Stage 1 -> Stage 10) */}
        <div className="rounded-3xl border lm-card px-4 sm:px-8 py-6">
          <div className="relative mx-auto flex max-w-[380px] flex-col items-center">
            {tenStages.map(({ item, isSentence }, sIdx) => {
              const stageNum = sIdx + 1;
              const curX = CURVE_X[sIdx % CURVE_X.length];
              const prevX = sIdx > 0 ? CURVE_X[(sIdx - 1) % CURVE_X.length] : curX;
              const nextX = CURVE_X[(sIdx + 1) % CURVE_X.length];
              const stageDone = stageNum <= doneStages;
              const stageActive = stageNum === activeStageNum && !done && !isLevelLocked;
              const stageLocked = isLevelLocked || (!done && stageNum > activeStageNum);
              const isSelected = stageNum === focusedStage;
              const StageIcon = getStageIcon(sIdx, stageDone, stageLocked);

              return (
                <div key={stageNum} className="relative flex w-full flex-col items-center">
                  <div className="relative h-[108px] w-[140px] flex items-center justify-center">
                    <svg
                      viewBox="0 0 140 108"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      {sIdx > 0 && (
                        <path
                          d={`M ${prevX} 0 C ${prevX} 28, ${curX} 28, ${curX} 54`}
                          fill="none"
                          stroke={stageDone ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                          strokeWidth="4"
                          strokeDasharray="6 6"
                          strokeLinecap="round"
                        />
                      )}
                      {sIdx < STAGES_PER_LEVEL - 1 && (
                        <path
                          d={`M ${curX} 54 C ${curX} 80, ${nextX} 80, ${nextX} 108`}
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
                      <div className="relative">
                        {stageActive && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-2 rounded-full border-[3px] border-dashed animate-spin"
                            style={{ borderColor: color.bg, animationDuration: '9s' }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleNodeSelect(stageNum, stageDone, stageLocked);
                            onStartStage(level, stageNum);
                          }}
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
                              ? `0 6px 0 ${color.skirt}, 0 0 18px ${color.ring}`
                              : '0 6px 0 #18202c',
                          }}
                          className={`relative grid h-16 w-16 place-items-center rounded-full border-t border-white/25 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation ${
                            isSelected ? 'ring-2 ring-white/60' : ''
                          } ${stageLocked && !stageDone ? 'opacity-85 text-slate-300' : ''}`}
                        >
                          <StageIcon className="h-6 w-6" />
                          <span className="absolute -bottom-2 rounded-full bg-[#070c14] border border-white/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                            {stageNum}
                          </span>
                          {stageLocked && !stageDone && (
                            <Lock className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-[#0f172a] p-0.5 text-slate-300" />
                          )}
                        </button>
                      </div>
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

        {/* Sticky Circular Jellyfish Pet Sanctuary + Stage Preview Card */}
        <aside className="order-first lg:order-last space-y-4 lg:sticky lg:top-20">
          {/* Central Circular Jellyfish Platform */}
          <div className="rounded-3xl border border-cyan-400/35 bg-gradient-to-b from-[#132340]/95 to-[#0b1428]/98 p-5 flex flex-col items-center text-center shadow-2xl">
            <div className="relative grid h-44 w-44 place-items-center rounded-full border-2 border-cyan-400/35 bg-[#070c14]/70 shadow-[inset_0_0_28px_rgba(34,211,238,0.16)]">
              <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="4" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - pct / 100)}
                />
              </svg>
              <JellyfishPet
                mood={petMood}
                size="md"
                caption=""
                onTap={() =>
                  setPetOverride({
                    mood: done ? 'ecstatic' : 'encouraging',
                    caption: `Level ${level.level}: ${doneStages}/${STAGES_PER_LEVEL} complete!`,
                  })
                }
              />
            </div>

            <p className="mt-3 text-xs font-semibold text-cyan-200">
              {petOverride?.caption ??
                (done
                  ? `Level ${level.level} cleared! Every stage shines bright!`
                  : isLevelLocked
                  ? `Locked preview — Stage ${activeStageNum} awaits!`
                  : `Stage ${activeStageNum} of ${STAGES_PER_LEVEL} up next!`)}
            </p>
          </div>

          {/* Focused Stage Quick Launch Card */}
          {focusedEntry && (
            <div className="rounded-3xl border border-white/15 bg-[#0f1b31]/95 p-5 space-y-3.5 shadow-xl">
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
                  <span className="text-[11px] font-bold text-[#61dca3]">Active</span>
                )}
              </div>

              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  {focusedEntry.isSentence ? '“' : ''}
                  {focusedEntry.item.english_word}
                  {focusedEntry.isSentence ? '”' : ''}
                </h2>
                {focusedTr && previewLang && (
                  <p className="mt-1 text-sm font-semibold" style={{ color: previewLang.accent }}>
                    <span dir={previewLang.dir ?? 'ltr'}>{focusedTr.native_script}</span>{' '}
                    <span className="text-xs text-cyan-300">· {focusedTr.transliteration}</span>
                  </p>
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
        </aside>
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

  const activeLevelObj = getLearningLevel(unlockedLevel);
  const activeStagesDone = stageProgress[unlockedLevel] ?? 0;

  const petMood: PetMood = useMemo(() => {
    if (lockedWaitLvl !== null) return 'waiting';
    if (completedLevels.length >= 2) return 'ecstatic';
    if (completedLevels.length === 1) return 'happy';
    if (activeStagesDone > 0) return 'encouraging';
    if (unlockedLevel > 1) return 'welcoming';
    return 'curious';
  }, [lockedWaitLvl, completedLevels.length, activeStagesDone, unlockedLevel]);

  const petCaption = useMemo(() => {
    if (lockedWaitLvl !== null) {
      return `Level ${lockedWaitLvl} is locked ahead — tap Open to preview or keep clearing Lv ${unlockedLevel}!`;
    }
    if (completedLevels.length >= 2) {
      return `${completedLevels.length} levels cleared! Glowing jelly streak active!`;
    }
    if (completedLevels.length === 1) {
      return 'Awesome first victory! Ready for the next glowing level?';
    }
    if (activeStagesDone > 0) {
      return `Great momentum on Level ${unlockedLevel} (${activeStagesDone}/${STAGES_PER_LEVEL} stages)!`;
    }
    return 'Hi! Tap any circular level along the path from top to bottom!';
  }, [lockedWaitLvl, completedLevels.length, activeStagesDone, unlockedLevel]);

  // Split 20 levels per page into 4 themed 5-level Units flowing top -> bottom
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
      {/* Circular Jellyfish Pet Sanctuary Hero */}
      <div className="rounded-3xl border border-cyan-400/30 lm-card p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #38bdf8, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          {/* Circular Pet Sanctuary */}
          <div className="relative shrink-0 grid place-items-center h-44 w-44 sm:h-48 sm:w-48 rounded-full border-2 border-cyan-400/40 bg-gradient-to-b from-[#132340] to-[#0b1428] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.85),inset_0_0_28px_rgba(56,189,248,0.18)]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-cyan-300/30"
            />
            <JellyfishPet
              mood={petMood}
              size="lg"
              caption=""
              onTap={() => setLockedWaitLvl(null)}
            />
          </div>

          <div className="flex-1 text-center md:text-left space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
              <InfinityIcon className="h-3.5 w-3.5" /> Top-to-Bottom Journey · Levels {pageStart}–{pageEnd}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Level {unlockedLevel}: {activeLevelObj.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#b3b8d4] max-w-xl">{petCaption}</p>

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
                className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-[#0f1b31] px-4 py-2.5 text-xs font-bold text-white hover:border-cyan-400/60"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> 10-Stage Roadmap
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

      {/* UNIFIED TOP-TO-BOTTOM WINDING VERTICAL PROGRESSION (Mobile & Desktop) */}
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

            {/* Colored 3D Unit Banner */}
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

            {/* TOP-TO-BOTTOM WINDING S-CURVE LEVEL NODES (Consistent Top -> Bottom Flow on Both Mobile & Desktop!) */}
            <div className="relative rounded-3xl border lm-card px-3 sm:px-6 py-5">
              <div className="relative mx-auto flex max-w-[440px] flex-col items-center">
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
                      <div className="relative h-[116px] w-[140px] flex items-center justify-center">
                        <svg
                          viewBox="0 0 140 116"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          {idx > 0 && (
                            <path
                              d={`M ${prevX} 0 C ${prevX} 29, ${curX} 29, ${curX} 58`}
                              fill="none"
                              stroke={done ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                              strokeWidth="4"
                              strokeDasharray="6 6"
                              strokeLinecap="round"
                            />
                          )}
                          {idx < unitLevels.length - 1 && (
                            <path
                              d={`M ${curX} 58 C ${curX} 87, ${nextX} 87, ${nextX} 116`}
                              fill="none"
                              stroke={done ? '#58cc02' : 'rgba(148,163,184,0.28)'}
                              strokeWidth="4"
                              strokeDasharray="6 6"
                              strokeLinecap="round"
                            />
                          )}
                        </svg>

                        {/* Floating Jellyfish Pet right beside the active unit's curve (desktop visual nod to Duolingo reference!) */}
                        {idx === 2 && (
                          <div className="hidden sm:flex pointer-events-none absolute left-[135px] top-1/2 -translate-y-1/2 flex-col items-center opacity-90">
                            <JellyfishPet mood={petMood} size="sm" caption="" />
                            <div className="mt-1 flex items-center gap-0.5">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-3 w-3 ${
                                    done || s <= unitDoneCount
                                      ? 'fill-amber-300 text-amber-300'
                                      : 'fill-white/10 text-white/15'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        )}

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
                              className={`relative grid h-[68px] w-[68px] place-items-center rounded-full border-t border-white/25 transition active:translate-y-1 hover:scale-105 touch-manipulation ${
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
                        <span className="text-xs font-bold text-white truncate max-w-[200px]">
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
