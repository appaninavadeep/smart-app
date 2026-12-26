import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  Headphones,
  Layers,
  MessageSquareText,
  Mic,
  Play,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { JellyfishPet, type PetMood } from './JellyfishPet';
import { UnitGrandPet } from './CelebrationPets';
import {
  getStageLessonItems,
  LESSONS_PER_STAGE,
  SENTENCE_START_UNIT,
  STAGES_PER_UNIT,
  TOTAL_UNITS,
  type CurriculumStage,
  type CurriculumUnit,
} from '@/data/levels';
import type { LanguageCode, LanguageMeta, VocabEntry } from '@/types';

// Gentle Duolingo-style horizontal curve offsets (left-biased slightly on mobile so floating pet never overlaps)
const NODE_SHIFT_X = [-12, 18, 26, -4, -30, -34, -12, 16, 22, -6];

export interface StageCompletionRecord {
  completed: boolean;
  correct: number;
  total: number;
  scorePct: number;
  spokenCount: number;
  stars: number;
}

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

/* -------------------------------------------------------------------------- */
/* 1. UNITS HOME VIEW: ONLY connected Units + Topic names (NO stages/lessons!) */
/* -------------------------------------------------------------------------- */

interface UnitsPathViewProps {
  units: CurriculumUnit[];
  activeUnitNumber: number;
  stageRecords: Record<string, StageCompletionRecord>;
  activeLanguagesCount: number;
  onSelectUnit: (unit: CurriculumUnit) => void;
  onOpenNotes: (unit: CurriculumUnit) => void;
  onExploreMatrix: () => void;
}

export const UnitsPathView: React.FC<UnitsPathViewProps> = ({
  units,
  activeUnitNumber,
  stageRecords,
  activeLanguagesCount,
  onSelectUnit,
  onOpenNotes,
  onExploreMatrix,
}) => {
  const prefersReduced = useReducedMotion();
  const [filterKind, setFilterKind] = useState<'all' | 'words' | 'sentences'>('all');
  const [tappedUnit, setTappedUnit] = useState<number | null>(null);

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

  const completedUnitsCount = useMemo(
    () => units.filter((u) => getUnitStats(u).unitDone).length,
    [units, stageRecords]
  );

  const totalStagesCleared = useMemo(
    () =>
      units.reduce((sum, u) => sum + getUnitStats(u).stagesCleared, 0),
    [units, stageRecords]
  );

  const activeUnit = units.find((u) => u.unit === activeUnitNumber) ?? units[0];
  const activeStats = getUnitStats(activeUnit);

  const filteredUnits = useMemo(() => {
    if (filterKind === 'words') return units.filter((u) => u.kind === 'words');
    if (filterKind === 'sentences') return units.filter((u) => u.kind === 'sentences');
    return units;
  }, [units, filterKind]);

  const petMood: PetMood = useMemo(() => {
    if (tappedUnit !== null) return 'encouraging';
    if (completedUnitsCount >= 2) return 'ecstatic';
    if (completedUnitsCount === 1) return 'happy';
    if (totalStagesCleared > 0) return 'welcoming';
    return 'curious';
  }, [tappedUnit, completedUnitsCount, totalStagesCleared]);

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-10 bg-transparent"
    >
      {/* Hero Companion + Current Unit CTA directly over live topographic cursor background */}
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 px-1 py-2 bg-transparent">
        <div className="shrink-0 flex flex-col items-center">
          <JellyfishPet
            mood={petMood}
            size="md"
            caption=""
            onTap={() => setTappedUnit(activeUnit.unit)}
          />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
            <Layers className="h-3.5 w-3.5" />
            {completedUnitsCount}/{TOTAL_UNITS} Units · {totalStagesCleared}/{TOTAL_UNITS * STAGES_PER_UNIT} Stages
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            Unit {activeUnit.unit}: {activeUnit.topic}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
            Tap any Unit below to open its 5 Stages (10 unique lessons each · Stage 5 Quiz). No repeated topics or words.
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectUnit(activeUnit)}
              className="slh-mobile-target inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#3d8f01] bg-[#58cc02] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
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

      {/* Topic Filter Pills (Transparent glass outline, mobile friendly) */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-white/10 bg-transparent">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `All Units (${TOTAL_UNITS})`, accent: '#58cc02' },
            { id: 'words', label: 'Units 1–9 · Words', accent: '#22d3ee' },
            { id: 'sentences', label: 'Units 10–13 · Beginner Sentences', accent: '#1cb0f6' },
          ].map((tab) => {
            const active = filterKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id as 'all' | 'words' | 'sentences')}
                className={`rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'text-white border-transparent shadow-sm'
                    : 'border-white/15 bg-transparent text-white/75 hover:text-white hover:border-white/35'
                }`}
                style={active ? { backgroundColor: tab.accent } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-mono-tech text-white/70">
          {activeLanguagesCount} Active Scripts
        </span>
      </div>

      {/* CONNECTED UNIT TOPIC ROAD — Strictly Units Only! */}
      <div className="relative mx-auto w-full max-w-[540px] py-3 bg-transparent">
        <div className="flex flex-col items-center">
          {filteredUnits.map((unit, idx) => {
            const stats = getUnitStats(unit);
            const isActive = unit.unit === activeUnit.unit && !stats.unitDone;
            const isDone = stats.unitDone;
            const hasStarted = stats.stagesCleared > 0;
            const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
            const isSentenceMilestone = unit.unit === SENTENCE_START_UNIT;
            const showConnector = idx < filteredUnits.length - 1;
            const nextShiftX = showConnector ? NODE_SHIFT_X[(idx + 1) % NODE_SHIFT_X.length] : 0;

            return (
              <React.Fragment key={unit.unit}>
                {isSentenceMilestone && (
                  <div className="mb-5 w-full rounded-2xl border border-sky-400/40 bg-sky-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-2 backdrop-blur-xs">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                        <MessageSquareText className="h-3.5 w-3.5" /> Unit 10 Milestone · Beginner Sentences Start Here
                      </p>
                      <h2 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white">
                        Now combine words into full beginner-friendly sentences!
                      </h2>
                    </div>
                  </div>
                )}

                <div
                  data-unit-card={unit.unit}
                  className="relative flex flex-col items-center w-full"
                >
                  {/* Floating Circular Unit Button on curved offset */}
                  <div
                    style={{ transform: `translateX(${shiftX}px)` }}
                    className="relative flex flex-col items-center"
                  >
                    {isActive && (
                      <span
                        className="mb-1.5 rounded-xl bg-[#070c14]/90 border border-white/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                        style={{ color: '#58cc02' }}
                      >
                        Current Unit
                      </span>
                    )}

                    <div className="relative flex items-center gap-3.5 sm:gap-4">
                      <div className="relative shrink-0">
                        {isActive && <ActiveSegmentedRing color={unit.accent} />}
                        <button
                          type="button"
                          onClick={() => onSelectUnit(unit)}
                          aria-label={`Open Unit ${unit.unit}: ${unit.topic}`}
                          style={{
                            backgroundColor: isDone || isActive || hasStarted ? unit.accent : '#334155',
                            boxShadow:
                              isDone || isActive || hasStarted
                                ? `0 7px 0 ${unit.skirt}, 0 12px 24px rgba(0,0,0,0.45)`
                                : '0 7px 0 #1e293b, 0 10px 18px rgba(0,0,0,0.35)',
                          }}
                          className="relative z-10 grid h-[74px] w-[74px] place-items-center rounded-full border-t border-white/30 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                        >
                          {isDone ? (
                            <Crown className="h-8 w-8 fill-amber-200 text-amber-200 drop-shadow-sm" />
                          ) : unit.kind === 'sentences' ? (
                            <MessageSquareText className="h-7 w-7 drop-shadow-sm" />
                          ) : (
                            <Star className="h-7 w-7 drop-shadow-sm" />
                          )}
                          <span className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border border-white/25 px-2 py-0.5 font-mono-tech text-[10px] font-extrabold text-white">
                            Unit {unit.unit}
                          </span>
                        </button>
                      </div>

                      {/* Topic Card Pill beside the Unit node */}
                      <button
                        type="button"
                        onClick={() => onSelectUnit(unit)}
                        className="group text-left rounded-2xl border border-white/15 bg-white/[0.04] backdrop-blur-xs px-3.5 py-2.5 sm:px-4 sm:py-3 max-w-[235px] sm:max-w-[280px] transition hover:border-cyan-400/60 hover:bg-white/[0.08] touch-manipulation"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-[9px] font-extrabold uppercase tracking-[0.14em]"
                            style={{ color: unit.accent }}
                          >
                            {unit.badge}
                          </span>
                          <span className="text-[10px] font-mono-tech text-white/65">
                            · {stats.stagesCleared}/5 Stages
                          </span>
                        </div>
                        <p className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white leading-snug group-hover:text-cyan-200">
                          {unit.topic}
                        </p>
                        {/* 5 Mini Stage Dots */}
                        <div className="mt-2 flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((sNum) => {
                            const rec = stageRecords[`${unit.unit}-${sNum}`];
                            return (
                              <span
                                key={sNum}
                                title={sNum === 5 ? 'Stage 5: Topic Quiz' : `Stage ${sNum}: 10 Lessons`}
                                className={`h-1.5 flex-1 rounded-full transition-all ${
                                  rec?.completed
                                    ? sNum === 5
                                      ? 'bg-amber-300'
                                      : 'bg-[#58cc02]'
                                    : 'bg-white/15'
                                }`}
                              />
                            );
                          })}
                          <ChevronRight className="h-3.5 w-3.5 text-white/60 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Visual Curved SVG Connection Line between consecutive Units */}
                  {showConnector && (
                    <svg
                      viewBox="0 0 240 44"
                      className="pointer-events-none h-10 w-56 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d={`M ${120 + shiftX * 0.4} 2 C ${120 + shiftX * 0.4} 22, ${120 + nextShiftX * 0.4} 22, ${120 + nextShiftX * 0.4} 42`}
                        fill="none"
                        stroke={isDone ? unit.accent : 'rgba(255,255,255,0.24)'}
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

      {/* Bottom Matrix Link */}
      <div className="py-4 text-center space-y-2.5 border-t border-white/10 bg-transparent drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
        <p className="text-xs text-white/75">
          All {TOTAL_UNITS} Units · 65 Stages · 520 non-repeating words &amp; sentences across {activeLanguagesCount} active languages.
        </p>
        <button
          type="button"
          onClick={onExploreMatrix}
          className="rounded-xl border border-white/25 bg-transparent px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-sky-300 hover:border-sky-400/60"
        >
          Open AI Matrix &amp; Quick Search
        </button>
      </div>
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. UNIT STAGES VIEW: 5 Stages of selected Unit (1-4 Learn + 5 Quiz)        */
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

  const petMood: PetMood = unitAllComplete
    ? 'ecstatic'
    : clearedStages > 0
    ? 'encouraging'
    : 'curious';

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-10 bg-transparent"
    >
      {/* Breadcrumb + Unit Switch Controls */}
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
          {unit.unit < TOTAL_UNITS && (
            <button
              type="button"
              onClick={() => onSelectUnit(unit.unit + 1)}
              className="rounded-full border border-white/20 bg-transparent px-3 py-1.5 text-[11px] font-bold text-white hover:border-white/45"
            >
              Unit {unit.unit + 1} →
            </button>
          )}
        </div>
      </div>

      {/* Colored Unit Banner */}
      <div
        className="rounded-2xl border-b-4 px-4 sm:px-5 py-4 flex items-center justify-between gap-3 shadow-lg"
        style={{ backgroundColor: unit.accent, borderColor: unit.skirt, color: '#ffffff' }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-95">
            Unit {unit.unit} · {clearedStages}/5 Stages Complete · 40 {unit.kind === 'sentences' ? 'Beginner Sentences' : 'Unique Words'}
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

      {/* If all 5 stages of this Unit are cleared, showcase the DISTINCT Crowned Astro-Fox Unit Grand Pet! */}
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

      {/* 5 STAGES CURVED VERTICAL PATH + FLOATING JELLYFISH PET */}
      <div className="relative mx-auto w-full max-w-[390px] py-3 bg-transparent">
        {/* Companion Jellyfish beside Stage Path on BOTH Phone & Desktop (replaced cleanly when UnitGrandPet is earned above) */}
        {!unitAllComplete && (
          <div className="pointer-events-auto absolute right-0 sm:right-[-20px] top-[150px] z-20 flex flex-col items-center">
            <JellyfishPet mood={petMood} size="sm" caption="" />
            <div className="mt-1 flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`h-3 w-3 ${
                    s <= clearedStages ? 'fill-amber-300 text-amber-300' : 'fill-white/15 text-white/20'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col items-center space-y-6">
          {unit.stages.map((stage, idx) => {
            const rec = stageRecords[stage.stageKey];
            const done = Boolean(rec?.completed);
            const isActive = stage.stageNumber === activeStageNum && !done;
            const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
            const StageIcon = done
              ? Check
              : stage.isQuizStage
              ? Trophy
              : idx === 0
              ? Star
              : idx === 1
              ? Headphones
              : idx === 2
              ? Mic
              : Gift;

            return (
              <div
                key={stage.stageKey}
                data-stage-card={stage.stageKey}
                style={{ transform: `translateX(${shiftX}px)` }}
                className="relative flex flex-col items-center"
              >
                {isActive && (
                  <span
                    className="mb-1.5 rounded-xl bg-[#070c14]/90 border border-white/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow animate-bounce"
                    style={{ color: stage.isQuizStage ? '#ffc800' : '#58cc02' }}
                  >
                    {stage.isQuizStage ? 'Final Quiz' : 'Start Here'}
                  </span>
                )}

                <div className="relative">
                  {isActive && <ActiveSegmentedRing color={stage.isQuizStage ? '#ffc800' : unit.accent} />}
                  <button
                    type="button"
                    onClick={() => onSelectStage(stage)}
                    aria-label={`Open Unit ${unit.unit} Stage ${stage.stageNumber}: ${stage.title}`}
                    style={{
                      backgroundColor: done
                        ? '#58cc02'
                        : stage.isQuizStage
                        ? '#ff9600'
                        : isActive
                        ? unit.accent
                        : '#334155',
                      boxShadow: done
                        ? '0 7px 0 #3d8f01, 0 12px 22px rgba(0,0,0,0.45)'
                        : stage.isQuizStage
                        ? '0 7px 0 #c26c00, 0 12px 22px rgba(0,0,0,0.45)'
                        : isActive
                        ? `0 7px 0 ${unit.skirt}, 0 12px 22px rgba(0,0,0,0.45)`
                        : '0 7px 0 #1e293b, 0 10px 18px rgba(0,0,0,0.35)',
                    }}
                    className="relative z-10 grid h-[72px] w-[72px] place-items-center rounded-full border-t border-white/30 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                  >
                    <StageIcon className="h-7 w-7 drop-shadow-sm" />
                    <span className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border border-white/25 px-2 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
                      Stage {stage.stageNumber}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  <p className="text-xs font-extrabold text-white">
                    {stage.title}
                  </p>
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
/* 3. STAGE LESSONS VIEW: 10 Lessons (1-10) when a Stage is pressed            */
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
  const lessonItems = useMemo(() => getStageLessonItems(unit, stage.stageNumber), [unit, stage]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const focused = lessonItems[selectedIdx] ?? lessonItems[0];
  const focusedTr = focused && previewLang ? getTranslation(focused.item, previewLang.code) : undefined;

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5 pb-10 bg-transparent"
    >
      {/* Clear Breadcrumb */}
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
          className="slh-mobile-target inline-flex items-center gap-1.5 rounded-2xl border-b-4 border-[#3d8f01] bg-[#58cc02] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-110"
        >
          <Zap className="h-4 w-4" />
          {stage.isQuizStage ? 'Start 10-Question Quiz' : 'Start All 10 Lessons'}
        </button>
      </div>

      {/* Stage Banner */}
      <div
        className="rounded-2xl border-b-4 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-lg"
        style={{
          backgroundColor: stage.isQuizStage ? '#ff9600' : unit.accent,
          borderColor: stage.isQuizStage ? '#c26c00' : unit.skirt,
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

      {/* Curved 10-Lesson Nodes + Preview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start bg-transparent">
        <div className="relative mx-auto w-full max-w-[360px] py-2 bg-transparent">
          {/* Jellyfish Pet beside 10-Lesson Path on BOTH Phone & Desktop */}
          <div className="pointer-events-auto absolute right-0 sm:right-[-12px] top-[190px] z-20 flex flex-col items-center">
            <JellyfishPet
              mood={stageRecord?.completed ? 'happy' : 'curious'}
              size="sm"
              caption=""
            />
          </div>

          <div className="flex flex-col items-center space-y-5">
            {lessonItems.map((entry, idx) => {
              const lessonNum = idx + 1;
              const shiftX = NODE_SHIFT_X[idx % NODE_SHIFT_X.length];
              const isSelected = idx === selectedIdx;
              const LessonIcon = stage.isQuizStage ? Trophy : idx % 2 === 0 ? BookOpen : Headphones;

              return (
                <div
                  key={`${stage.stageKey}-l-${lessonNum}`}
                  data-lesson-card={lessonNum}
                  style={{ transform: `translateX(${shiftX}px)` }}
                  className="relative flex flex-col items-center"
                >
                  <div className="relative">
                    {isSelected && <ActiveSegmentedRing color={stage.isQuizStage ? '#ffc800' : '#58cc02'} />}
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
                        backgroundColor: stageRecord?.completed || isSelected ? (stage.isQuizStage ? '#ff9600' : '#58cc02') : '#334155',
                        boxShadow:
                          stageRecord?.completed || isSelected
                            ? `0 6px 0 ${stage.isQuizStage ? '#c26c00' : '#3d8f01'}, 0 10px 20px rgba(0,0,0,0.4)`
                            : '0 6px 0 #1e293b, 0 8px 16px rgba(0,0,0,0.3)',
                      }}
                      className="relative z-10 grid h-[64px] w-[64px] place-items-center rounded-full border-t border-white/25 text-white transition active:translate-y-1 hover:scale-105 touch-manipulation"
                    >
                      <LessonIcon className="h-6 w-6" />
                      <span className="absolute -bottom-2 rounded-full bg-[#070c14]/95 border border-white/25 px-1.5 py-0.5 font-mono-tech text-[9px] font-extrabold text-white">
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
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] backdrop-blur-xs p-5 space-y-3.5 lg:sticky lg:top-20">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
                {stage.isQuizStage ? `Quiz Ready · 10 Questions` : `Lesson ${selectedIdx + 1} / ${LESSONS_PER_STAGE}`}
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
                  Tests 10 random {unit.kind === 'sentences' ? 'beginner sentences' : 'words'} from Stages 1–4 of Unit {unit.unit}.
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
                className="flex-1 rounded-2xl border-b-4 border-[#3d8f01] bg-[#58cc02] py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition active:translate-y-0.5 hover:brightness-110"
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
