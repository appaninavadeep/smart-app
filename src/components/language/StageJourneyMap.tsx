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
  { bg: '#58cc02', skirt: '#3d8f01', ring: 'rgba(88, 204, 2, 0.55)' },
  { bg: '#1cb0f6', skirt: '#117eb3', ring: 'rgba(28, 176, 246, 0.55)' },
  { bg: '#ce82ff', skirt: '#8d3ec9', ring: 'rgba(206, 130, 255, 0.55)' },
  { bg: '#ff9600', skirt: '#c26c00', ring: 'rgba(255, 150, 0, 0.55)' },
  { bg: '#61dca3', skirt: '#2a9d6d', ring: 'rgba(97, 220, 163, 0.55)' },
  { bg: '#22d3ee', skirt: '#0b879c', ring: 'rgba(34, 211, 238, 0.55)' },
];

// Gentle Duolingo-style horizontal curve offsets (in px relative to center, left-biased slightly so right-side pet never overlaps on mobile)
const NODE_SHIFT_X = [-12, 18, 24, -6, -34, -38, -14, 16];

/** Segmented dashed active ring matching the uploaded Duolingo screenshot */
const ActiveSegmentedRing: React.FC<{ color: string }> = ({ color }) => (
  <svg
    viewBox="0 0 88 88"
    aria-hidden="true"
    className="pointer-events-none absolute -inset-2.5 h-[88px] w-[88px] animate-spin"
    style={{ animationDuration: '12s' }}
  >
    <circle
      cx="44"
      cy="44"
      r="40"
      fill="none"
      stroke={color}
      strokeOpacity="0.65"
      strokeWidth="4.5"
      strokeDasharray="24 10"
      strokeLinecap="round"
    />
  </svg>
);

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
    if (idx === 5) return Gift;
    if (stageLocked && idx > 1) return idx % 2 === 1 ? Mic : Headphones;
    return idx % 2 === 1 ? Zap : BookOpen;
  };

  return (
    <div className="space-y-5 pb-10 bg-transparent">
      {/* Minimal Transparent Top Controls + Coloured Unit Pill Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="slh-mobile-target inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 text-xs font-bold text-white hover:border-white/45"
        >
          <ChevronLeft className="h-4 w-4" /> Back to Levels
        </button>
        <div className="flex items-center gap-1.5">
          {level.level > 1 && (
            <button
              type="button"
              onClick={() => onSelectLevel(getLearningLevel(level.level - 1))}
              className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white hover:border-white/45"
            >
              ← Lv {level.level - 1}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectLevel(getLearningLevel(level.level + 1))}
            className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white hover:border-white/45"
          >
            Lv {level.level + 1} →
          </button>
        </div>
      </div>

      {/* Unit Header Banner matching uploaded reference */}
      <div
        className="rounded-2xl border-b-4 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-lg"
        style={{
          backgroundColor: color.bg,
          borderColor: color.skirt,
          color: '#ffffff',
        }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-95">
            Level {level.level} · {doneStages}/{STAGES_PER_LEVEL} Stages Complete
          </p>
          <h1 className="mt-0.5 font-display text-lg sm:text-xl font-extrabold truncate">
            {level.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenNotes(level)}
          className="shrink-0 rounded-xl border border-white/30 bg-black/15 px-3 py-2 text-xs font-extrabold hover:bg-black/25 inline-flex items-center gap-1.5"
        >
          <BookOpen className="h-4 w-4" /> Notes
        </button>
      </div>

      {/* Transparent Floating Stage Path + Companion Pet directly on lively background */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start bg-transparent">
        {/* TOP-TO-BOTTOM CLEAN 3D CIRCULAR STAGES (No card background!) */}
        <div className="relative mx-auto w-full max-w-[360px] py-2 bg-transparent">
          {/* Animated Jellyfish Pet floating right beside the stage path on BOTH mobile & desktop */}
          <div className="pointer-events-auto absolute right-1 sm:right-0 top-[210px] z-20 flex flex-col items-center">
            <JellyfishPet
              mood={petMood}
              size="sm"
              caption=""
              onTap={() =>
                setPetOverride({
                  mood: done ? 'ecstatic' : 'encouraging',
                  caption: `Level ${level.level}: ${doneStages}/${STAGES_PER_LEVEL} complete!`,
                })
              }
            />
            <div className="mt-1 flex items-center gap-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-3.5 w-3.5 ${
                    done || s <= Math.ceil((doneStages / STAGES_PER_LEVEL) * 3)
                      ? 'fill-amber-300 text-amber-300'
                      : 'fill-white/15 text-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center space-y-6">
            {tenStages.map(({ item, isSentence }, sIdx) => {
              const stageNum = sIdx + 1;
              const shiftX = NODE_SHIFT_X[sIdx % NODE_SHIFT_X.length];
              const stageDone = stageNum <= doneStages;
              const stageActive = stageNum === activeStageNum && !done && !isLevelLocked;
              const stageLocked = isLevelLocked || (!done && stageNum > activeStageNum);
              const StageIcon = getStageIcon(sIdx, stageDone, stageLocked);

              return (
                <div
                  key={stageNum}
                  style={{ transform: `translateX(${shiftX}px)` }}
                  className="relative flex flex-col items-center"
                >
                  {stageActive && (
                    <span
                      className="mb-1.5 rounded-xl bg-[#070c14]/85 border border-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-lg animate-bounce"
                      style={{ color: color.bg }}
                    >
                      Start
                    </span>
                  )}

                  <div className="relative">
                    {stageActive && <ActiveSegmentedRing color={color.bg} />}
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedStage(stageNum);
                        setPetOverride(
                          stageLocked
                            ? { mood: 'waiting', caption: `Stage ${stageNum} awaits — let's try it!` }
                            : { mood: 'encouraging', caption: `Stage ${stageNum} ready!` }
                        );
                        onStartStage(level, stageNum);
                      }}
                      aria-label={`Play Level ${level.level} Stage ${stageNum}`}
                      style={{
                        backgroundColor: stageDone
                          ? '#58cc02'
                          : stageActive
                          ? '#58cc02'
                          : '#3a4652',
                        boxShadow:
                          stageDone || stageActive
                            ? '0 7px 0 #3d8f01, 0 12px 22px rgba(0,0,0,0.45)'
                            : '0 7px 0 #232c36, 0 10px 18px rgba(0,0,0,0.35)',
                      }}
                      className={`relative z-10 grid h-[68px] w-[68px] place-items-center rounded-full border-t border-white/25 transition active:translate-y-1 hover:scale-105 touch-manipulation ${
                        stageLocked && !stageDone ? 'text-slate-300/75' : 'text-white'
                      }`}
                    >
                      <StageIcon className="h-7 w-7 drop-shadow-sm" />
                      <span className="absolute -bottom-2 rounded-full bg-[#070c14]/90 border border-white/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                        {stageNum}
                      </span>
                    </button>
                  </div>

                  <p className="mt-2.5 text-[11px] font-semibold text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] text-center max-w-[190px] truncate">
                    {isSentence ? '“' : ''}{item.english_word}{isSentence ? '”' : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Translucent Stage Detail / Quick Launch beside path on Desktop */}
        {focusedEntry && (
          <div className="rounded-2xl border border-white/15 bg-white/[0.03] backdrop-blur-xs p-5 space-y-3.5 lg:sticky lg:top-20">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
                Stage {focusedStage} / {STAGES_PER_LEVEL}
              </span>
              {focusedDone ? (
                <span className="inline-flex items-center gap-0.5 text-amber-300 text-xs font-bold">
                  <Star className="h-3.5 w-3.5 fill-amber-300" /> Done
                </span>
              ) : focusedLocked ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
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
                  className="rounded-xl border border-white/20 bg-transparent p-2.5 hover:border-cyan-400/60"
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
                className="flex-1 rounded-2xl border-b-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
                style={{
                  backgroundColor: '#58cc02',
                  borderColor: '#3d8f01',
                }}
              >
                {focusedDone ? `Replay Stage ${focusedStage}` : `Start Stage ${focusedStage} +20 XP`}
              </button>
            </div>
          </div>
        )}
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
      return `Level ${lockedWaitLvl} awaits — tap to peek or continue Level ${unlockedLevel}!`;
    }
    if (completedLevels.length >= 2) {
      return `${completedLevels.length} levels cleared! Glowing jelly streak active!`;
    }
    if (completedLevels.length === 1) {
      return 'Awesome first victory! Keep going!';
    }
    if (activeStagesDone > 0) {
      return `Level ${unlockedLevel} · ${activeStagesDone}/${STAGES_PER_LEVEL} stages complete!`;
    }
    return 'Tap any circular level to begin your journey!';
  }, [lockedWaitLvl, completedLevels.length, activeStagesDone, unlockedLevel]);

  const unitGroups = useMemo(() => {
    const groups: LearningLevel[][] = [];
    for (let i = 0; i < visibleLevels.length; i += 5) {
      groups.push(visibleLevels.slice(i, i + 5));
    }
    return groups;
  }, [visibleLevels]);

  const activeTier = getTierForLevel(pageStart);

  return (
    <div className="space-y-5 pb-10 bg-transparent">
      {/* Transparent Pet & Progress Header floating directly over cursor-reactive background */}
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 px-1 py-2 bg-transparent">
        <div className="shrink-0">
          <JellyfishPet
            mood={petMood}
            size="md"
            caption=""
            onTap={() => setLockedWaitLvl(null)}
          />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
            <InfinityIcon className="h-3.5 w-3.5" /> Levels {pageStart}–{pageEnd}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            Level {unlockedLevel}: {activeLevelObj.title}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
            {petCaption}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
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
              className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-transparent px-4 py-2.5 text-xs font-bold text-white hover:border-cyan-400/70"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> 10-Stage Roadmap
            </button>
          </div>
        </div>
      </div>

      {/* Lightweight Transparent Level Navigator (No solid backdrop box) */}
      <div className="space-y-2.5 py-2 border-y border-white/10 bg-transparent">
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
                      : 'border-white/15 bg-transparent text-white/75 hover:text-white hover:border-white/35'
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
              className="w-20 rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-xs font-bold text-center text-white focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full border border-white/25 bg-transparent px-3.5 py-1.5 text-[11px] font-extrabold uppercase text-white hover:border-white/45"
            >
              Go
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between text-xs text-white/80">
          <button
            type="button"
            disabled={levelPage === 0}
            onClick={() => setLevelPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 font-bold disabled:opacity-35 hover:border-white/40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev 20
          </button>
          <span className="font-mono-tech text-[11px]">Road Page {levelPage + 1} / ∞</span>
          <button
            type="button"
            onClick={() => setLevelPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 font-bold hover:border-white/40"
          >
            Next 20 <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* FLOATING DUOLINGO-STYLE 3D CIRCULAR LEVELS DIRECTLY OVER LIVE CURSOR BACKGROUND */}
      {unitGroups.map((unitLevels, uIdx) => {
        const firstLvl = unitLevels[0];
        const unitColor = UNIT_COLORS[(levelPage * 4 + uIdx) % UNIT_COLORS.length];
        const unitDoneCount = unitLevels.filter((l) => completedLevels.includes(l.level)).length;

        return (
          <section key={firstLvl.level} className="space-y-5 bg-transparent">
            {unitLevels.some((l) => l.level === SENTENCE_START_LEVEL) && (
              <div className="rounded-2xl border border-sky-400/35 bg-sky-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                    <MessageSquareText className="h-3.5 w-3.5" /> Level 20 Road Milestone
                  </p>
                  <h2 className="mt-0.5 font-display text-base font-extrabold text-white">
                    Beginner-Friendly Sentences Begin!
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotes(getLearningLevel(SENTENCE_START_LEVEL))}
                  className="rounded-full border border-white/25 px-3.5 py-1 text-[11px] font-bold uppercase text-white"
                >
                  Sentence Notes
                </button>
              </div>
            )}

            {/* Colored 3D Unit Header Banner (matching reference screenshot) */}
            <div
              className="rounded-2xl border-b-4 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-lg"
              style={{
                backgroundColor: unitColor.bg,
                borderColor: unitColor.skirt,
                color: '#ffffff',
              }}
            >
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-95">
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
                className="shrink-0 rounded-xl border border-white/30 bg-black/15 px-3 py-2 text-xs font-extrabold hover:bg-black/25 inline-flex items-center gap-1.5"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Guide</span>
              </button>
            </div>

            {/* Pure Floating 3D Circular Buttons on Curved Path — ZERO background box covering cursor background! */}
            <div className="relative mx-auto w-full max-w-[360px] py-3 bg-transparent">
              {/* Animated Jellyfish Pet beside path WITH 3 stars — Visible on BOTH Phone & Desktop! */}
              <div className="pointer-events-auto absolute right-0 sm:right-[-18px] top-[156px] z-20 flex flex-col items-center">
                <JellyfishPet
                  mood={petMood}
                  size="sm"
                  caption=""
                  onTap={() => setLockedWaitLvl(null)}
                />
                <div className="mt-1 flex items-center gap-1">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= unitDoneCount
                          ? 'fill-amber-300 text-amber-300'
                          : 'fill-white/15 text-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center space-y-6">
                {unitLevels.map((lvl, idx) => {
                  const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
                  const done = completedLevels.includes(lvl.level);
                  const isActive = lvl.level === unlockedLevel && !done;
                  const isLocked = lvl.level > unlockedLevel && !done;
                  const stars = levelStars[lvl.level] ?? 0;
                  const doneStages = done ? STAGES_PER_LEVEL : (stageProgress[lvl.level] ?? 0);

                  const NodeIcon = done
                    ? Star
                    : isActive
                    ? Star
                    : idx === 4
                    ? Trophy
                    : idx === 3
                    ? Gift
                    : idx % 2 === 1
                    ? Headphones
                    : Mic;

                  return (
                    <div
                      key={lvl.level}
                      data-level-card={lvl.level}
                      style={{ transform: `translateX(${shiftX}px)` }}
                      className="relative flex flex-col items-center"
                    >
                      {isActive && (
                        <span
                          className="mb-1.5 rounded-xl bg-[#070c14]/85 border border-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                          style={{ color: '#58cc02' }}
                        >
                          Start
                        </span>
                      )}

                      <div className="relative">
                        {isActive && <ActiveSegmentedRing color="#58cc02" />}
                        <button
                          type="button"
                          onClick={() => {
                            if (isLocked) setLockedWaitLvl(lvl.level);
                            else setLockedWaitLvl(null);
                            onOpenStageRoad(lvl);
                          }}
                          aria-label={`Open Level ${lvl.level}: ${lvl.title}`}
                          style={{
                            backgroundColor:
                              done || isActive ? '#58cc02' : '#3a4652',
                            boxShadow:
                              done || isActive
                                ? '0 7px 0 #3d8f01, 0 12px 22px rgba(0,0,0,0.45)'
                                : '0 7px 0 #232c36, 0 10px 18px rgba(0,0,0,0.35)',
                          }}
                          className={`relative z-10 grid h-[68px] w-[68px] place-items-center rounded-full border-t border-white/25 transition active:translate-y-1 hover:scale-105 touch-manipulation ${
                            isLocked ? 'text-slate-300/75' : 'text-white'
                          }`}
                        >
                          <NodeIcon
                            className={`h-7 w-7 drop-shadow-sm ${
                              done || isActive ? 'fill-white text-white' : ''
                            }`}
                          />
                          <span className="absolute -bottom-2 rounded-full bg-[#070c14]/90 border border-white/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                            {lvl.level}
                          </span>
                          {isLocked && (
                            <Lock className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-[#0f172a] p-0.5 text-slate-300" />
                          )}
                        </button>
                      </div>

                      <div className="mt-2.5 flex items-center gap-1.5 text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                        <span className="text-xs font-bold text-white truncate max-w-[170px]">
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
                          <span className="text-[10px] font-mono-tech text-white/70">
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

      {/* Transparent Bottom Road Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 bg-transparent">
        <button
          type="button"
          disabled={levelPage === 0}
          onClick={() => {
            setLevelPage((p) => Math.max(0, p - 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-4 py-2 text-xs font-bold text-white disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" /> Prev 20
        </button>
        <button
          type="button"
          onClick={() => onJumpToLevel(SENTENCE_START_LEVEL)}
          className="rounded-full border border-white/20 bg-transparent px-4 py-2 text-xs font-bold text-sky-300"
        >
          Lv {SENTENCE_START_LEVEL} Sentences
        </button>
        <button
          type="button"
          onClick={() => {
            setLevelPage((p) => p + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
        >
          Continue Road (Lv {pageEnd + 1}–{pageEnd + 20}) <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Transparent Up Next Footer */}
      <div className="py-5 text-center space-y-2.5 bg-transparent drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
        <span className="inline-block rounded-lg border border-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white/80">
          Up Next
        </span>
        <h3 className="font-display text-xl font-extrabold text-white">
          Section 2 · Fluent Conversations
        </h3>
        <p className="text-xs text-white/75 max-w-md mx-auto">
          Master everyday phrases, grammar patterns, and rapid voice drills across all {activeLanguagesCount} of your active Indian languages.
        </p>
        <button
          type="button"
          onClick={onExploreMatrix}
          className="rounded-xl border border-white/25 bg-transparent px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-sky-300 hover:border-sky-400/60"
        >
          Explore All Words in Matrix
        </button>
      </div>
    </div>
  );
};
