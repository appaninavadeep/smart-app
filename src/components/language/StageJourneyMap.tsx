import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  Infinity as InfinityIcon,
  Layers,
  MessageSquareText,
  Play,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  JellyfishPet,
  type PetMood,
  type PetMotionStyle,
  type PetThemePalette,
} from './JellyfishPet';
import { UnitGrandPet } from './CelebrationPets';
import { FloatingHomeAgent } from './FloatingHomeAgent';
import {
  getCurriculumUnit,
  getStageLessonItems,
  getTierForLevel,
  LESSONS_PER_STAGE,
  LEVEL_TIERS,
  SENTENCE_START_UNIT,
  STAGES_PER_UNIT,
  type CurriculumStage,
  type CurriculumUnit,
} from '@/data/levels';
import type { LanguageCode, LanguageMeta, VocabEntry } from '@/types';

const NODE_SHIFT_X = [-12, 18, 26, -4, -30, -34, -12, 16, 22, -6];

export interface StageCompletionRecord {
  completed: boolean;
  correct: number;
  total: number;
  scorePct: number;
  spokenCount: number;
  stars: number;
}

/** Segmented dashed active ring matching the Pet's unit color */
const ActiveSegmentedRing: React.FC<{ color: string }> = ({ color }) => (
  <svg
    viewBox="0 0 96 96"
    aria-hidden="true"
    className="pointer-events-none absolute -inset-2 h-[96px] w-[96px] animate-spin"
    style={{ animationDuration: '12s' }}
  >
    <circle
      cx="48"
      cy="48"
      r="44"
      fill="none"
      stroke={color}
      strokeOpacity="0.72"
      strokeWidth="4.5"
      strokeDasharray="24 10"
      strokeLinecap="round"
    />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* SCROLL-RESPONSIVE LESSON PET: Moves smoothly as user scrolls page!         */
/* -------------------------------------------------------------------------- */

interface ScrollFollowerPetProps {
  palette: PetThemePalette;
  mood: PetMood;
  motionStyle: PetMotionStyle;
  label?: string;
}

export const ScrollFollowerPet: React.FC<ScrollFollowerPetProps> = ({
  palette,
  mood,
  motionStyle,
  label,
}) => {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress, scrollY } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.5 });
  const scrollVelocity = useVelocity(scrollY);
  const smoothVel = useSpring(scrollVelocity, { stiffness: 140, damping: 26 });

  const travelY = useTransform(smoothProgress, [0, 1], ['16vh', '66vh']);
  const waveX = useTransform(smoothProgress, [0, 0.25, 0.5, 0.75, 1], [0, -14, 8, -12, 4]);
  const tilt = useTransform(smoothVel, [-1200, 0, 1200], [-14, 0, 14]);

  const content = (
    <motion.div
      aria-label={`Scroll-responsive Pet Circle (${mood})`}
      style={
        prefersReduced
          ? { top: '24vh' }
          : { top: travelY, x: waveX, rotate: tilt }
      }
      className="pointer-events-none fixed right-2.5 sm:right-6 z-30 flex flex-col items-center"
    >
      <div
        className="relative grid h-[74px] w-[74px] sm:h-[82px] sm:w-[82px] place-items-center rounded-full border-2 shadow-2xl backdrop-blur-xs"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${palette.bellTop}55, ${palette.bellBottom}35 70%, rgba(7,12,20,0.75))`,
          borderColor: palette.accent,
          boxShadow: `0 0 24px ${palette.auraInner}`,
        }}
      >
        <JellyfishPet
          asDiv
          size="sm"
          mood={mood}
          palette={palette}
          motionStyle={motionStyle}
          caption=""
        />
      </div>
      {label && (
        <span
          className="mt-1 rounded-full bg-[#070c14]/90 border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow"
          style={{ borderColor: `${palette.accent}70` }}
        >
          {label}
        </span>
      )}
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};

/* -------------------------------------------------------------------------- */
/* 1. UNLIMITED UNITS HOME VIEW: ONLY connected Units + Pet Inside Circles    */
/* -------------------------------------------------------------------------- */

interface UnitsPathViewProps {
  visibleUnits: CurriculumUnit[];
  pageStart: number;
  pageEnd: number;
  unitPage: number;
  activeUnitNumber: number;
  stageRecords: Record<string, StageCompletionRecord>;
  activeLanguagesCount: number;
  jumpInput: string;
  setJumpInput: (v: string) => void;
  setUnitPage: React.Dispatch<React.SetStateAction<number>>;
  onJumpToUnit: (n: number) => void;
  onSelectUnit: (unit: CurriculumUnit) => void;
  onOpenNotes: (unit: CurriculumUnit) => void;
  onExploreMatrix: () => void;
}

export const UnitsPathView: React.FC<UnitsPathViewProps> = ({
  visibleUnits,
  pageStart,
  pageEnd,
  unitPage,
  activeUnitNumber,
  stageRecords,
  activeLanguagesCount,
  jumpInput,
  setJumpInput,
  setUnitPage,
  onJumpToUnit,
  onSelectUnit,
  onOpenNotes,
  onExploreMatrix,
}) => {
  const prefersReduced = useReducedMotion();

  const getUnitStats = (u: CurriculumUnit) => {
    let stagesCleared = 0;
    let totalPct = 0;
    for (let s = 1; s <= STAGES_PER_UNIT; s++) {
      const rec = stageRecords[`${u.unit}-${s}`];
      if (rec?.completed) {
        stagesCleared += 1;
        totalPct += rec.scorePct;
      }
    }
    const unitDone = stagesCleared === STAGES_PER_UNIT;
    const avgPct = stagesCleared > 0 ? Math.round(totalPct / stagesCleared) : 0;
    return { stagesCleared, unitDone, avgPct };
  };

  const completedUnitsTotal = useMemo(() => {
    const unitNums = new Set<number>();
    Object.keys(stageRecords).forEach((k) => {
      const [uStr] = k.split('-');
      const uNum = Number(uStr);
      if (!Number.isFinite(uNum)) return;
      let doneCount = 0;
      for (let s = 1; s <= STAGES_PER_UNIT; s++) {
        if (stageRecords[`${uNum}-${s}`]?.completed) doneCount += 1;
      }
      if (doneCount === STAGES_PER_UNIT) unitNums.add(uNum);
    });
    return unitNums.size;
  }, [stageRecords]);

  const activeUnit = getCurriculumUnit(activeUnitNumber);
  const activeStats = getUnitStats(activeUnit);
  const activeTier = getTierForLevel(pageStart);

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-10 bg-transparent"
    >
      {/* Randomly roaming pastel-mint Ghost/Wisp Agent exclusively on Language Matrix Home */}
      <FloatingHomeAgent />
      {/* Hero Medallion: Active Unit's Themed Pet INSIDE Colored Circle */}
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 px-1 py-2 bg-transparent">
        <div
          className="shrink-0 grid h-[126px] w-[126px] place-items-center rounded-full border-2 shadow-2xl"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${activeUnit.petPalette.bellTop}48, ${activeUnit.petPalette.bellBottom}28 70%, rgba(7,12,20,0.85))`,
            borderColor: activeUnit.petPalette.accent,
            boxShadow: `0 0 28px ${activeUnit.petPalette.auraInner}`,
          }}
        >
          <JellyfishPet
            mood={activeUnit.petExpression}
            palette={activeUnit.petPalette}
            motionStyle={activeUnit.petMotion}
            size="md"
            caption=""
            onTap={() => onSelectUnit(activeUnit)}
          />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div
            className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]"
            style={{ color: activeUnit.petPalette.accent }}
          >
            <InfinityIcon className="h-3.5 w-3.5" />
            Units {pageStart}–{pageEnd} / ∞ · {completedUnitsTotal} Units Mastered
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            Unit {activeUnit.unit}: {activeUnit.topic}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
            Unlimited Units from beginner words to native mastery. Tap any Pet Circle to open its 5 Stages!
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectUnit(activeUnit)}
              className="slh-mobile-target inline-flex items-center gap-2 rounded-2xl border-b-4 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
              style={{
                backgroundColor: activeUnit.petPalette.accent,
                borderColor: activeUnit.petPalette.skirt,
              }}
            >
              <Play className="h-4 w-4 fill-white" /> Open Unit {activeUnit.unit} ({activeStats.stagesCleared}/5 Stages)
            </button>
            <button
              type="button"
              onClick={() => onOpenNotes(activeUnit)}
              className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-transparent px-4 py-2.5 text-xs font-bold text-white hover:border-cyan-400/70"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-300" /> Topic Notes
            </button>
          </div>
        </div>
      </div>

      {/* Unlimited Mastery Tiers + Jump to ANY Unit # + Pagination */}
      <div className="space-y-2.5 py-2.5 border-y border-white/10 bg-transparent">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_TIERS.map((tier) => {
              const active = activeTier.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => onJumpToUnit(tier.startLevel)}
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
              onJumpToUnit(Number(jumpInput));
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="number"
              min={1}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              aria-label="Jump to any Unit number"
              placeholder="Unit #"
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
            disabled={unitPage === 0}
            onClick={() => setUnitPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 font-bold disabled:opacity-35 hover:border-white/40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev 12
          </button>
          <span className="font-mono-tech text-[11px]">
            Road Page {unitPage + 1} / ∞ · {activeLanguagesCount} Scripts
          </span>
          <button
            type="button"
            onClick={() => setUnitPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 font-bold hover:border-white/40"
          >
            Next 12 <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* CONNECTED UNIT TOPIC ROAD — Every Circle Houses Its Unit-Colored Pet! */}
      <div className="relative mx-auto w-full max-w-[540px] py-3 bg-transparent">
        <div className="flex flex-col items-center">
          {visibleUnits.map((unit, idx) => {
            const stats = getUnitStats(unit);
            const isActive = unit.unit === activeUnit.unit && !stats.unitDone;
            const isDone = stats.unitDone;
            const pet = unit.petPalette;
            const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
            const isSentenceMilestone = unit.unit === SENTENCE_START_UNIT;
            const showConnector = idx < visibleUnits.length - 1;
            const nextShiftX = showConnector ? NODE_SHIFT_X[(idx + 1) % NODE_SHIFT_X.length] : 0;

            return (
              <React.Fragment key={unit.unit}>
                {isSentenceMilestone && (
                  <div className="mb-5 w-full rounded-2xl border border-sky-400/40 bg-sky-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-2 backdrop-blur-xs">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                        <MessageSquareText className="h-3.5 w-3.5" /> Unit 10 Milestone · Beginner Sentences Begin!
                      </p>
                      <h2 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white">
                        Now combine words into friendly everyday sentences through infinite mastery!
                      </h2>
                    </div>
                  </div>
                )}

                <div
                  data-unit-card={unit.unit}
                  className="relative flex flex-col items-center w-full"
                >
                  <div
                    style={{ transform: `translateX(${shiftX}px)` }}
                    className="relative flex flex-col items-center"
                  >
                    {isActive && (
                      <span
                        className="mb-1.5 rounded-xl bg-[#070c14]/90 border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                        style={{ color: pet.accent, borderColor: `${pet.accent}70` }}
                      >
                        Current Unit
                      </span>
                    )}

                    <div className="relative flex items-center gap-3.5 sm:gap-4">
                      {/* COLORED CIRCLE WITH THEMED PET INSIDE */}
                      <div className="relative shrink-0">
                        {isActive && <ActiveSegmentedRing color={pet.accent} />}
                        <button
                          type="button"
                          onClick={() => onSelectUnit(unit)}
                          aria-label={`Open Unit ${unit.unit}: ${unit.topic} (${pet.id} ${unit.petExpression} pet)`}
                          style={{
                            background: `radial-gradient(circle at 32% 28%, ${pet.bellTop}58, ${pet.bellBottom}42 66%, rgba(7,12,20,0.88))`,
                            borderColor: pet.accent,
                            boxShadow: `0 7px 0 ${pet.skirt}, 0 0 22px ${pet.auraOuter}`,
                          }}
                          className="relative z-10 grid h-[82px] w-[82px] place-items-center rounded-full border-2 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                        >
                          <JellyfishPet
                            asDiv
                            size="xs"
                            mood={isDone ? 'ecstatic' : unit.petExpression}
                            palette={pet}
                            motionStyle={unit.petMotion}
                            caption=""
                          />
                          {isDone && (
                            <Crown className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-[#070c14] p-0.5 text-amber-300 border border-amber-300/60" />
                          )}
                          <span
                            className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border px-2 py-0.5 font-mono-tech text-[10px] font-extrabold text-white"
                            style={{ borderColor: pet.accent }}
                          >
                            Unit {unit.unit}
                          </span>
                        </button>
                      </div>

                      {/* Topic Card Pill beside Circle */}
                      <button
                        type="button"
                        onClick={() => onSelectUnit(unit)}
                        className="group text-left rounded-2xl border bg-white/[0.04] backdrop-blur-xs px-3.5 py-2.5 sm:px-4 sm:py-3 max-w-[230px] sm:max-w-[275px] transition hover:bg-white/[0.08] touch-manipulation"
                        style={{ borderColor: `${pet.accent}45` }}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-[9px] font-extrabold uppercase tracking-[0.14em]"
                            style={{ color: pet.accent }}
                          >
                            {unit.badge}
                          </span>
                          <span className="text-[10px] font-mono-tech text-white/65">
                            · {stats.stagesCleared}/5
                          </span>
                        </div>
                        <p className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white leading-snug group-hover:text-cyan-100">
                          {unit.topic}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((sNum) => {
                            const rec = stageRecords[`${unit.unit}-${sNum}`];
                            return (
                              <span
                                key={sNum}
                                className="h-1.5 flex-1 rounded-full transition-all"
                                style={{
                                  backgroundColor: rec?.completed
                                    ? sNum === 5
                                      ? '#ffc800'
                                      : pet.accent
                                    : 'rgba(255,255,255,0.16)',
                                }}
                              />
                            );
                          })}
                          <ChevronRight className="h-3.5 w-3.5 text-white/60 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    </div>
                  </div>

                  {showConnector && (
                    <svg
                      viewBox="0 0 240 44"
                      className="pointer-events-none h-10 w-56 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d={`M ${120 + shiftX * 0.4} 2 C ${120 + shiftX * 0.4} 22, ${120 + nextShiftX * 0.4} 22, ${120 + nextShiftX * 0.4} 42`}
                        fill="none"
                        stroke={isDone ? pet.accent : `${pet.accent}55`}
                        strokeWidth="3"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Bottom Unlimited Page Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 bg-transparent">
        <button
          type="button"
          disabled={unitPage === 0}
          onClick={() => {
            setUnitPage((p) => Math.max(0, p - 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-transparent px-4 py-2 text-xs font-bold text-white disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" /> Prev 12
        </button>
        <button
          type="button"
          onClick={() => onExploreMatrix()}
          className="rounded-full border border-white/20 bg-transparent px-4 py-2 text-xs font-bold text-sky-300"
        >
          AI Matrix Search
        </button>
        <button
          type="button"
          onClick={() => {
            setUnitPage((p) => p + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
        >
          Next 12 Units (Unit {pageEnd + 1}–{pageEnd + 12}) <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. UNIT STAGES VIEW: 5 Stages with Themed Pet INSIDE Each Colored Circle   */
/* -------------------------------------------------------------------------- */

interface UnitStagesViewProps {
  unit: CurriculumUnit;
  stageRecords: Record<string, StageCompletionRecord>;
  onBackToUnits: () => void;
  onSelectUnit: (unitNum: number) => void;
  onSelectStage: (stage: CurriculumStage) => void;
  onOpenNotes: (unit: CurriculumUnit) => void;
}

export const UnitStagesView: React.FC<UnitStagesViewProps> = ({
  unit,
  stageRecords,
  onBackToUnits,
  onSelectUnit,
  onSelectStage,
  onOpenNotes,
}) => {
  const prefersReduced = useReducedMotion();
  const pet = unit.petPalette;

  const clearedStages = unit.stages.filter((s) => stageRecords[s.stageKey]?.completed).length;
  const unitAllComplete = clearedStages === STAGES_PER_UNIT;
  const avgUnitPct = useMemo(() => {
    const completed = unit.stages
      .map((s) => stageRecords[s.stageKey])
      .filter((r): r is StageCompletionRecord => Boolean(r?.completed));
    if (!completed.length) return 0;
    return Math.round(completed.reduce((acc, r) => acc + r.scorePct, 0) / completed.length);
  }, [unit, stageRecords]);

  const activeStageNum = unitAllComplete
    ? STAGES_PER_UNIT
    : unit.stages.find((s) => !stageRecords[s.stageKey]?.completed)?.stageNumber ?? 1;

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-10 bg-transparent"
    >
      {/* Breadcrumb + Prev / Unlimited Next Unit Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToUnits}
          className="slh-mobile-target inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent px-3.5 py-1.5 text-xs font-bold text-white hover:border-white/45"
        >
          <ChevronLeft className="h-4 w-4" /> All Units
        </button>

        <div className="flex items-center gap-1.5">
          {unit.unit > 1 && (
            <button
              type="button"
              onClick={() => onSelectUnit(unit.unit - 1)}
              className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white hover:border-white/45"
            >
              ← Unit {unit.unit - 1}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectUnit(unit.unit + 1)}
            className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white hover:border-white/45"
          >
            Unit {unit.unit + 1} →
          </button>
        </div>
      </div>

      {/* Colored Unit Banner matching Pet's Color */}
      <div
        className="rounded-2xl border-b-4 px-4 sm:px-5 py-4 flex items-center justify-between gap-3 shadow-lg"
        style={{ backgroundColor: pet.accent, borderColor: pet.skirt, color: '#ffffff' }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-95">
            Unit {unit.unit} · {clearedStages}/5 Stages Complete · 40 {unit.kind === 'sentences' ? 'Sentences' : unit.kind === 'mixed' ? 'Mastery Items' : 'Unique Words'}
          </p>
          <h1 className="mt-0.5 font-display text-lg sm:text-xl font-extrabold truncate">
            {unit.topic}
          </h1>
          <p className="mt-0.5 text-xs opacity-90 line-clamp-2">{unit.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenNotes(unit)}
          className="shrink-0 rounded-xl border border-white/30 bg-black/15 px-3 py-2 text-xs font-extrabold hover:bg-black/25 inline-flex items-center gap-1.5"
        >
          <BookOpen className="h-4 w-4" /> Notes
        </button>
      </div>

      {/* Unit Complete Grand Celebration Pet when all 5 Stages are cleared */}
      {unitAllComplete && (
        <div className="rounded-3xl border border-amber-300/35 bg-white/[0.04] backdrop-blur-xs p-5 text-center">
          <UnitGrandPet
            unitNumber={unit.unit}
            unitTopic={unit.topic}
            overallUnitPct={avgUnitPct}
            stagesCleared={clearedStages}
          />
        </div>
      )}

      {/* 5 STAGES PATH — Pet INSIDE Each Colored Stage Circle! */}
      <div className="relative mx-auto w-full max-w-[390px] py-3 bg-transparent">
        <div className="flex flex-col items-center space-y-6">
          {unit.stages.map((stage, idx) => {
            const rec = stageRecords[stage.stageKey];
            const done = Boolean(rec?.completed);
            const isActive = stage.stageNumber === activeStageNum && !done;
            const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
            const stageMood: PetMood = done
              ? 'ecstatic'
              : stage.isQuizStage
              ? 'excited'
              : idx === 0
              ? unit.petExpression
              : idx === 1
              ? 'encouraging'
              : idx === 2
              ? 'focused'
              : 'proud';

            return (
              <div
                key={stage.stageKey}
                data-stage-card={stage.stageKey}
                style={{ transform: `translateX(${shiftX}px)` }}
                className="relative flex flex-col items-center"
              >
                {isActive && (
                  <span
                    className="mb-1.5 rounded-xl bg-[#070c14]/90 border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                    style={{
                      color: stage.isQuizStage ? '#ffc800' : pet.accent,
                      borderColor: stage.isQuizStage ? 'rgba(255,200,0,0.6)' : `${pet.accent}70`,
                    }}
                  >
                    {stage.isQuizStage ? 'Final Quiz' : 'Start Here'}
                  </span>
                )}

                <div className="relative">
                  {isActive && (
                    <ActiveSegmentedRing color={stage.isQuizStage ? '#ffc800' : pet.accent} />
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectStage(stage)}
                    aria-label={`Open Unit ${unit.unit} Stage ${stage.stageNumber}: ${stage.title}`}
                    style={{
                      background: stage.isQuizStage
                        ? 'radial-gradient(circle at 32% 28%, rgba(254,240,138,0.45), rgba(245,158,11,0.35) 68%, rgba(7,12,20,0.88))'
                        : `radial-gradient(circle at 32% 28%, ${pet.bellTop}58, ${pet.bellBottom}40 68%, rgba(7,12,20,0.88))`,
                      borderColor: stage.isQuizStage ? '#ffc800' : pet.accent,
                      boxShadow: stage.isQuizStage
                        ? '0 7px 0 #c26c00, 0 0 22px rgba(255,200,0,0.35)'
                        : `0 7px 0 ${pet.skirt}, 0 0 20px ${pet.auraOuter}`,
                    }}
                    className="relative z-10 grid h-[80px] w-[80px] place-items-center rounded-full border-2 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                  >
                    <JellyfishPet
                      asDiv
                      size="xs"
                      mood={stageMood}
                      palette={pet}
                      motionStyle={unit.petMotion}
                      caption=""
                    />
                    {stage.isQuizStage && (
                      <Trophy className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-[#070c14] p-0.5 text-amber-300 border border-amber-300/70" />
                    )}
                    <span
                      className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border px-2 py-0.5 font-mono-tech text-[9px] font-extrabold text-white"
                      style={{ borderColor: stage.isQuizStage ? '#ffc800' : pet.accent }}
                    >
                      Stage {stage.stageNumber}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  <p className="text-xs font-extrabold text-white">{stage.title}</p>
                  <p className="text-[11px] text-white/75">
                    {stage.isQuizStage
                      ? '10 Random Quiz Questions · Topic Check'
                      : '10 Unique Lessons · Pure Learning'}
                    {done && rec ? ` · ${rec.scorePct}%` : ''}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. STAGE LESSONS VIEW: Pet INSIDE Circles + Moves smoothly on Page Scroll! */
/* -------------------------------------------------------------------------- */

interface StageLessonsViewProps {
  unit: CurriculumUnit;
  stage: CurriculumStage;
  stageRecord?: StageCompletionRecord;
  previewLang?: LanguageMeta;
  speakingKey: string | null;
  getTranslation: (
    word: VocabEntry,
    code: LanguageCode
  ) => { native_script: string; transliteration: string } | undefined;
  onSpeak: (text: string, lang: LanguageMeta['code'], key: string, rate?: number, translit?: string) => void;
  onBackToStages: () => void;
  onBackToUnits: () => void;
  onStartStageLesson: (startLessonIndex: number) => void;
}

export const StageLessonsView: React.FC<StageLessonsViewProps> = ({
  unit,
  stage,
  stageRecord,
  previewLang,
  speakingKey,
  getTranslation,
  onSpeak,
  onBackToStages,
  onBackToUnits,
  onStartStageLesson,
}) => {
  const prefersReduced = useReducedMotion();
  const pet = unit.petPalette;
  const lessonItems = useMemo(() => getStageLessonItems(unit, stage.stageNumber), [unit, stage]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const focused = lessonItems[selectedIdx] ?? lessonItems[0];
  const focusedTr = focused && previewLang ? getTranslation(focused.item, previewLang.code) : undefined;

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-14 bg-transparent relative"
    >
      {/* Scroll-Driven Moving Pet following page scroll inside the Lessons view! */}
      <ScrollFollowerPet
        palette={pet}
        mood={stageRecord?.completed ? 'ecstatic' : unit.petExpression}
        motionStyle={unit.petMotion}
        label={`Unit ${unit.unit}`}
      />

      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToUnits}
            className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white/80 hover:text-white hover:border-white/45"
          >
            All Units
          </button>
          <span className="text-white/40 text-xs">/</span>
          <button
            type="button"
            onClick={onBackToStages}
            className="slh-mobile-target inline-flex items-center gap-1 rounded-full border border-white/25 bg-transparent px-3.5 py-1.5 text-xs font-bold text-white hover:border-white/45"
          >
            <ChevronLeft className="h-4 w-4" /> Unit {unit.unit} Stages
          </button>
        </div>

        <button
          type="button"
          onClick={() => onStartStageLesson(0)}
          className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border-b-4 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-110"
          style={{
            backgroundColor: stage.isQuizStage ? '#ff9600' : pet.accent,
            borderColor: stage.isQuizStage ? '#c26c00' : pet.skirt,
          }}
        >
          <Zap className="h-4 w-4" />
          {stage.isQuizStage ? 'Start 10-Question Quiz' : 'Start All 10 Lessons'}
        </button>
      </div>

      {/* Stage Banner */}
      <div
        className="rounded-2xl border-b-4 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-lg"
        style={{
          backgroundColor: stage.isQuizStage ? '#ff9600' : pet.accent,
          borderColor: stage.isQuizStage ? '#c26c00' : pet.skirt,
          color: '#ffffff',
        }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-95">
            Unit {unit.unit}: {unit.topic} · {LESSONS_PER_STAGE} {stage.isQuizStage ? 'Random Quiz Questions' : 'Lessons'}
          </p>
          <h1 className="mt-0.5 font-display text-lg sm:text-xl font-extrabold truncate">
            {stage.title}
          </h1>
        </div>
        {stageRecord?.completed && (
          <span className="shrink-0 rounded-xl bg-black/20 px-3 py-1.5 text-xs font-extrabold">
            Best: {stageRecord.scorePct}%
          </span>
        )}
      </div>

      {/* Curved 10-Lesson Circles with Unit-Colored Pet Inside */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start bg-transparent">
        <div className="relative mx-auto w-full max-w-[360px] py-2 bg-transparent">
          <div className="flex flex-col items-center space-y-5">
            {lessonItems.map((entry, idx) => {
              const lessonNum = idx + 1;
              const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
              const isSelected = idx === selectedIdx;

              return (
                <div
                  key={`${stage.stageKey}-l-${lessonNum}`}
                  data-lesson-card={lessonNum}
                  style={{ transform: `translateX(${shiftX}px)` }}
                  className="relative flex flex-col items-center"
                >
                  <div className="relative">
                    {isSelected && (
                      <ActiveSegmentedRing color={stage.isQuizStage ? '#ffc800' : pet.accent} />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIdx(idx);
                        onStartStageLesson(idx);
                      }}
                      aria-label={
                        stage.isQuizStage
                          ? `Start Quiz Question ${lessonNum}`
                          : `Open Lesson ${lessonNum}: ${entry.item.english_word}`
                      }
                      style={{
                        background: `radial-gradient(circle at 32% 28%, ${pet.bellTop}58, ${pet.bellBottom}3c 68%, rgba(7,12,20,0.88))`,
                        borderColor: stage.isQuizStage ? '#ffc800' : pet.accent,
                        boxShadow:
                          stageRecord?.completed || isSelected
                            ? `0 6px 0 ${pet.skirt}, 0 0 18px ${pet.auraOuter}`
                            : `0 6px 0 ${pet.skirt}`,
                      }}
                      className="relative z-10 grid h-[74px] w-[74px] place-items-center rounded-full border-2 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                    >
                      <JellyfishPet
                        asDiv
                        size="xs"
                        mood={stage.isQuizStage ? 'excited' : unit.petExpression}
                        palette={pet}
                        motionStyle={unit.petMotion}
                        caption=""
                      />
                      <span
                        className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border px-2 py-0.5 font-mono-tech text-[9px] font-extrabold text-white"
                        style={{ borderColor: stage.isQuizStage ? '#ffc800' : pet.accent }}
                      >
                        {lessonNum}
                      </span>
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] font-semibold text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] max-w-[190px] truncate">
                    {stage.isQuizStage ? `Quiz Question ${lessonNum}` : entry.item.english_word}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Quick Preview & Start Deck */}
        {focused && (
          <div
            className="rounded-2xl border bg-white/[0.04] backdrop-blur-xs p-5 space-y-3.5 lg:sticky lg:top-20"
            style={{ borderColor: `${pet.accent}45` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: pet.accent }}>
                {stage.isQuizStage ? 'Quiz Ready · 10 Questions' : `Lesson ${selectedIdx + 1} / ${LESSONS_PER_STAGE}`}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#61dca3]">
                <Sparkles className="h-3.5 w-3.5" /> {stage.isQuizStage ? 'Random Topic Quiz' : 'Zero Quiz Distractions'}
              </span>
            </div>

            {!stage.isQuizStage ? (
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  {focused.isSentence ? '“' : ''}
                  {focused.item.english_word}
                  {focused.isSentence ? '”' : ''}
                </h2>
                {focusedTr && previewLang && (
                  <p className="mt-1 text-sm font-semibold" style={{ color: previewLang.accent }}>
                    <span dir={previewLang.dir ?? 'ltr'}>{focusedTr.native_script}</span>{' '}
                    <span className="text-xs text-cyan-300">· {focusedTr.transliteration}</span>
                  </p>
                )}
              </div>
            ) : (
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  {unit.topic} · Final Quiz
                </h2>
                <p className="mt-1 text-xs text-white/75">
                  Tests 10 random items from Stages 1–4 of Unit {unit.unit}.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
              {!stage.isQuizStage && focusedTr && previewLang && (
                <button
                  type="button"
                  aria-label="Speak preview word"
                  onClick={() =>
                    onSpeak(
                      focusedTr.native_script,
                      previewLang.code,
                      `stg-prev-${selectedIdx}`,
                      0.9,
                      focusedTr.transliteration
                    )
                  }
                  className="rounded-xl border border-white/20 bg-transparent p-2.5 hover:border-cyan-400/60"
                >
                  <Volume2
                    className={`h-4 w-4 ${
                      speakingKey === `stg-prev-${selectedIdx}`
                        ? 'animate-pulse text-[#61dca3]'
                        : 'text-cyan-300'
                    }`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartStageLesson(stage.isQuizStage ? 0 : selectedIdx)}
                className="flex-1 rounded-2xl border-b-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
                style={{ backgroundColor: pet.accent, borderColor: pet.skirt }}
              >
                {stage.isQuizStage ? 'Launch 10-Question Quiz →' : `Open Lesson ${selectedIdx + 1} →`}
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
