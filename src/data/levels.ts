import type { LanguageCode, VocabEntry } from '@/types';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';
import { BEGINNER_SENTENCES } from '@/data/sentences';
import { ALL_UNIT_WORD_MAP, WORD_UNIT_DEFINITIONS } from '@/data/unitWordsBank';
import { ALL_UNIT_SENTENCE_MAP, SENTENCE_UNIT_DEFINITIONS } from '@/data/unitSentencesBank';
import {
  PET_TOPIC_EXPRESSIONS,
  PET_TOPIC_MOTIONS,
  PET_TOPIC_THEMES,
  type PetMood,
  type PetMotionStyle,
  type PetThemePalette,
} from '@/components/language/JellyfishPet';

export const TOTAL_UNITS = Number.POSITIVE_INFINITY;
export const CURATED_UNIT_COUNT = 15; // Units 1-9 Words + Units 10-15 Beginner Sentences (600 unique items)
export const UNITS_PER_PAGE = 12;
export const STAGES_PER_UNIT = 5;
export const LESSONS_PER_STAGE = 10;
export const STAGES_PER_LEVEL = LESSONS_PER_STAGE;
export const SENTENCE_START_UNIT = 10;
export const SENTENCE_START_LEVEL = SENTENCE_START_UNIT;
export const LEVELS_PER_PAGE = UNITS_PER_PAGE;

export type LevelKind = 'words' | 'sentences' | 'mixed';

export interface LevelTier {
  id: string;
  label: string;
  startLevel: number;
  endLevel?: number; // undefined = infinite!
  accent: string;
  description: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  { id: 'words', label: 'Units 1–9 · Words', startLevel: 1, endLevel: 9, accent: '#58cc02', description: '360 unique topic words from scratch.' },
  { id: 'beg-sent', label: 'Units 10–25 · Beginner Sentences', startLevel: 10, endLevel: 25, accent: '#1cb0f6', description: 'Beginner-friendly sentences start right at Unit 10!' },
  { id: 'conv', label: 'Units 26–60 · Fluency', startLevel: 26, endLevel: 60, accent: '#ce82ff', description: 'Natural conversation & quick expression drills.' },
  { id: 'adv', label: 'Units 61–120 · Advanced', startLevel: 61, endLevel: 120, accent: '#ff9600', description: 'Multi-topic mastery & high-speed recall.' },
  { id: 'expert', label: 'Units 121+ · ∞ Expert', startLevel: 121, accent: '#22d3ee', description: 'Unlimited Mastery Units — become an expert!' },
];

export interface LevelItem {
  item: VocabEntry;
  isSentence: boolean;
  literalOrder?: string;
  grammarTip?: string;
}

export interface CurriculumStage {
  unit: number;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  stageKey: string;
  title: string;
  subtitle: string;
  isQuizStage: boolean;
  kind: 'words' | 'sentences' | 'mixed';
  items: LevelItem[];
}

export interface CurriculumUnit {
  unit: number;
  topic: string;
  subtitle: string;
  badge: string;
  accent: string;
  skirt: string;
  kind: LevelKind;
  grammarFocus: string;
  xpBonus: number;
  petPalette: PetThemePalette;
  petExpression: PetMood;
  petMotion: PetMotionStyle;
  allItems: LevelItem[]; // 40 distinct items per Unit (zero repeats inside any Unit)
  stages: CurriculumStage[]; // Exactly 5 stages (1-4 Learn + 5 Topic Quiz)
}

export interface LearningLevel {
  level: number;
  title: string;
  subtitle: string;
  accent: string;
  badge: string;
  xpBonus: number;
  kind: LevelKind;
  wordSlugs: string[];
  sentenceSlugs: string[];
  grammarFocus: string;
}

function getPetStyleForUnit(unitNumber: number, topicIndexOffset = 0): {
  petPalette: PetThemePalette;
  petExpression: PetMood;
  petMotion: PetMotionStyle;
} {
  const pIdx = (unitNumber - 1 + topicIndexOffset) % PET_TOPIC_THEMES.length;
  const eIdx = (unitNumber - 1) % PET_TOPIC_EXPRESSIONS.length;
  const mIdx = (unitNumber - 1) % PET_TOPIC_MOTIONS.length;
  return {
    petPalette: PET_TOPIC_THEMES[pIdx],
    petExpression: PET_TOPIC_EXPRESSIONS[eIdx],
    petMotion: PET_TOPIC_MOTIONS[mIdx],
  };
}

function buildStagesForUnit(
  unit: number,
  topic: string,
  kind: LevelKind,
  allItems: LevelItem[]
): CurriculumStage[] {
  const unitLabel = kind === 'sentences' ? 'Sentences' : kind === 'mixed' ? 'Fluency' : 'Words';
  const stageMeta: Array<{ num: 1 | 2 | 3 | 4 | 5; title: string; subtitle: string; isQuiz: boolean; items: LevelItem[] }> = [
    {
      num: 1,
      title: `Stage 1 · Core ${unitLabel}`,
      subtitle: `10 new ${unitLabel.toLowerCase()} in ${topic}`,
      isQuiz: false,
      items: allItems.slice(0, 10),
    },
    {
      num: 2,
      title: `Stage 2 · Everyday ${unitLabel}`,
      subtitle: `10 fresh ${unitLabel.toLowerCase()} in ${topic}`,
      isQuiz: false,
      items: allItems.slice(10, 20),
    },
    {
      num: 3,
      title: `Stage 3 · Deeper ${unitLabel}`,
      subtitle: `10 more distinct ${unitLabel.toLowerCase()}`,
      isQuiz: false,
      items: allItems.slice(20, 30),
    },
    {
      num: 4,
      title: `Stage 4 · Mastery ${unitLabel}`,
      subtitle: `Final 10 ${unitLabel.toLowerCase()} of this unit`,
      isQuiz: false,
      items: allItems.slice(30, 40),
    },
    {
      num: 5,
      title: `Stage 5 · ${topic} Quiz`,
      subtitle: `10 random quiz questions from ${topic}`,
      isQuiz: true,
      items: allItems.slice(0, 10),
    },
  ];

  return stageMeta.map((s) => ({
    unit,
    stageNumber: s.num,
    stageKey: `${unit}-${s.num}`,
    title: s.title,
    subtitle: s.subtitle,
    isQuizStage: s.isQuiz,
    kind,
    items: s.items,
  }));
}

export const CURATED_BASE_UNITS: CurriculumUnit[] = [
  ...WORD_UNIT_DEFINITIONS.map((def): CurriculumUnit => {
    const allItems: LevelItem[] = def.wordSlugs
      .map((slug) => ALL_UNIT_WORD_MAP.get(slug))
      .filter((w): w is VocabEntry => Boolean(w))
      .map((item) => ({ item, isSentence: false }));
    const pet = getPetStyleForUnit(def.unit);
    return {
      unit: def.unit,
      topic: def.topic,
      subtitle: def.subtitle,
      badge: def.badge,
      accent: pet.petPalette.accent,
      skirt: pet.petPalette.skirt,
      kind: 'words',
      grammarFocus: def.grammarFocus,
      xpBonus: 35 + def.unit * 5,
      ...pet,
      allItems,
      stages: buildStagesForUnit(def.unit, def.topic, 'words', allItems),
    };
  }),
  ...SENTENCE_UNIT_DEFINITIONS.map((def): CurriculumUnit => {
    const allItems: LevelItem[] = def.sentenceSlugs
      .map((slug) => ALL_UNIT_SENTENCE_MAP.get(slug))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((item) => ({
        item,
        isSentence: true,
        literalOrder: item.literalOrder,
        grammarTip: item.grammarTip,
      }));
    const pet = getPetStyleForUnit(def.unit);
    return {
      unit: def.unit,
      topic: def.topic,
      subtitle: def.subtitle,
      badge: def.badge,
      accent: pet.petPalette.accent,
      skirt: pet.petPalette.skirt,
      kind: 'sentences',
      grammarFocus: def.grammarFocus,
      xpBonus: 65 + (def.unit - SENTENCE_START_UNIT) * 10,
      ...pet,
      allItems,
      stages: buildStagesForUnit(def.unit, def.topic, 'sentences', allItems),
    };
  }),
];

/** Backwards-compatible alias */
export const CURRICULUM_UNITS: CurriculumUnit[] = CURATED_BASE_UNITS;

const ALL_SENTENCE_ITEMS: LevelItem[] = Array.from(ALL_UNIT_SENTENCE_MAP.values()).map((item) => ({
  item,
  isSentence: true,
  literalOrder: item.literalOrder,
  grammarTip: item.grammarTip,
}));

const ALL_WORD_ITEMS: LevelItem[] = Array.from(ALL_UNIT_WORD_MAP.values()).map((item) => ({
  item,
  isSentence: false,
}));

const EXPERT_TOPIC_ROTATION = [
  { name: 'Conversational Nuance', hint: 'Speak naturally with warm greetings and smooth transitions.' },
  { name: 'Hospitality & Dining', hint: 'Blend polite dining requests with flavor and kitchen phrases.' },
  { name: 'Family & Warmth', hint: 'Express care, respect for elders, and heartfelt wishes clearly.' },
  { name: 'City & Transit', hint: 'Combine directions, numbers, and polite travel questions seamlessly.' },
  { name: 'Workplace & Tech', hint: 'Lead discussions, ask clarifying questions, and state goals cleanly.' },
  { name: 'Wellness & Mindfulness', hint: 'Describe feelings, energy, rest, and encouragement effortlessly.' },
  { name: 'Market & Everyday Deals', hint: 'Handle pricing, quantities, colors, and polite choices smoothly.' },
  { name: 'Academic & Storytelling', hint: 'Connect study routines, reading, and concise reflections clearly.' },
  { name: 'Rapid Expression Drills', hint: 'Switch fast between beginner sentences and essential core vocabulary.' },
  { name: 'Native Fluency Synthesis', hint: 'Combine SOV word order, politeness, and timing at native speed.' },
] as const;

function buildDynamicUnit(unitNumber: number): CurriculumUnit {
  const offset = unitNumber - CURATED_UNIT_COUNT - 1;
  const theme = EXPERT_TOPIC_ROTATION[offset % EXPERT_TOPIC_ROTATION.length];
  const cycleRound = Math.floor(offset / EXPERT_TOPIC_ROTATION.length) + 1;
  const pet = getPetStyleForUnit(unitNumber, offset % 3);

  const isBeginnerSentencePhase = unitNumber <= 25;
  const badge =
    isBeginnerSentencePhase
      ? `UNIT ${unitNumber} · SENTENCE BUILDER`
      : unitNumber <= 60
      ? `UNIT ${unitNumber} · FLUENCY`
      : unitNumber <= 120
      ? `UNIT ${unitNumber} · ADVANCED`
      : `UNIT ${unitNumber} · ∞ EXPERT`;

  const tierTitle =
    isBeginnerSentencePhase
      ? 'Beginner Sentence Builder'
      : unitNumber <= 60
      ? 'Fluency Practice'
      : unitNumber <= 120
      ? 'Advanced Recall'
      : 'Expert Mastery ∞';

  // Pick 40 STRICTLY DISTINCT items inside this Unit (coprime stride so consecutive units vary cleanly)
  const sentPoolLen = ALL_SENTENCE_ITEMS.length;
  const wordPoolLen = ALL_WORD_ITEMS.length;
  const picked: LevelItem[] = [];
  const used = new Set<string>();

  // 30 beginner/core sentences + 10 enriching topic words = 40 non-repeating lessons
  const sTargetCount = isBeginnerSentencePhase ? 40 : 30;
  const sStart = (offset * 19 + cycleRound * 7) % sentPoolLen;
  for (let i = 0; i < sentPoolLen && picked.length < sTargetCount; i++) {
    const idx = (sStart + i * 3) % sentPoolLen;
    const entry = ALL_SENTENCE_ITEMS[idx];
    if (!used.has(entry.item.slug)) {
      used.add(entry.item.slug);
      picked.push(entry);
    }
  }

  const wStart = (offset * 13 + cycleRound * 5) % wordPoolLen;
  for (let i = 0; i < wordPoolLen && picked.length < 40; i++) {
    const idx = (wStart + i * 7) % wordPoolLen;
    const entry = ALL_WORD_ITEMS[idx];
    if (!used.has(entry.item.slug)) {
      used.add(entry.item.slug);
      picked.push(entry);
    }
  }

  const kind: LevelKind = isBeginnerSentencePhase ? 'sentences' : 'mixed';
  const topic = `${theme.name} · Track ${cycleRound}`;

  return {
    unit: unitNumber,
    topic,
    subtitle: `${tierTitle}: 40 non-repeating lessons — ${theme.hint}`,
    badge,
    accent: pet.petPalette.accent,
    skirt: pet.petPalette.skirt,
    kind,
    grammarFocus: `${tierTitle} Focus: ${theme.hint}`,
    xpBonus: Math.min(300, 90 + Math.floor(unitNumber / 5) * 5),
    ...pet,
    allItems: picked,
    stages: buildStagesForUnit(unitNumber, topic, kind, picked),
  };
}

/** O(1) lazy getter for ANY Unit from 1 to Infinity (∞). */
export function getCurriculumUnit(unitNumber: number): CurriculumUnit {
  const safe = Number.isFinite(unitNumber) ? Math.max(1, Math.floor(unitNumber)) : 1;
  if (safe <= CURATED_BASE_UNITS.length) {
    return CURATED_BASE_UNITS[safe - 1];
  }
  return buildDynamicUnit(safe);
}

/** Returns paginated slice of infinite Units for smooth 60fps rendering on mobile & desktop. */
export function getUnitsRange(startUnit: number, endUnit: number): CurriculumUnit[] {
  const s = Math.max(1, Math.floor(startUnit));
  const e = Math.max(s, Math.floor(endUnit));
  const out: CurriculumUnit[] = [];
  for (let u = s; u <= e; u++) {
    out.push(getCurriculumUnit(u));
  }
  return out;
}

/**
 * Returns EXACTLY 10 lessons for any stage in a Unit:
 * - Stages 1–4: The 10 non-repeating lessons belonging to that stage (NO quizzes inside).
 * - Stage 5: 10 randomly sampled unique items from all 40 items of that Unit's topic!
 */
export function getStageLessonItems(unit: CurriculumUnit, stageNumber: number): LevelItem[] {
  if (stageNumber >= 1 && stageNumber <= 4) {
    const start = (stageNumber - 1) * LESSONS_PER_STAGE;
    return unit.allItems.slice(start, start + LESSONS_PER_STAGE);
  }
  const pool = [...unit.allItems];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, LESSONS_PER_STAGE);
}

/** Pick 3 distinct distractors from the SAME Unit topic so quiz questions stay cohesive. */
export function getUnitQuizDistractors(
  unit: CurriculumUnit,
  targetWord: VocabEntry,
  quizLang: LanguageCode,
  hasTranslation: (w: VocabEntry, code: LanguageCode) => boolean
): VocabEntry[] {
  const pool = unit.allItems
    .map((entry) => entry.item)
    .filter((w) => w.id !== targetWord.id && hasTranslation(w, quizLang));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

/** All 600 unique curated words & beginner sentences across Units 1–15 for Matrix / All Notes. */
export const ALL_CURRICULUM_ENTRIES: VocabEntry[] = [
  ...INITIAL_VOCABULARY,
  ...CURATED_BASE_UNITS.flatMap((u) => u.allItems.map((i) => i.item)).filter(
    (entry, idx, arr) =>
      !INITIAL_VOCABULARY.some((v) => v.slug === entry.slug) &&
      !BEGINNER_SENTENCES.some((s) => s.slug === entry.slug) &&
      arr.findIndex((x) => x.slug === entry.slug) === idx
  ),
  ...BEGINNER_SENTENCES,
];

function unitToLearningLevel(u: CurriculumUnit): LearningLevel {
  return {
    level: u.unit,
    title: u.topic,
    subtitle: u.subtitle,
    accent: u.accent,
    badge: u.badge,
    xpBonus: u.xpBonus,
    kind: u.kind,
    wordSlugs: u.kind === 'words' ? u.allItems.map((x) => x.item.slug) : [],
    sentenceSlugs: u.kind !== 'words' ? u.allItems.map((x) => x.item.slug) : [],
    grammarFocus: u.grammarFocus,
  };
}

export function getLearningLevel(unitNumber: number): LearningLevel {
  return unitToLearningLevel(getCurriculumUnit(unitNumber));
}

export function getLevelsRange(startUnit: number, endUnit: number): LearningLevel[] {
  return getUnitsRange(startUnit, endUnit).map(unitToLearningLevel);
}

export function getTenStageItems(level: LearningLevel): LevelItem[] {
  const u = getCurriculumUnit(level.level);
  return u.allItems.slice(0, LESSONS_PER_STAGE);
}

export interface ItemPlacement {
  level: number;
  stages: number[];
}

export interface CatalogNoteEntry {
  item: VocabEntry;
  isSentence: boolean;
  literalOrder?: string;
  grammarTip?: string;
  primaryLevel: number;
  primaryStages: number[];
  additionalLevels: ItemPlacement[];
}

export function getAllCatalogNotes(): CatalogNoteEntry[] {
  const out: CatalogNoteEntry[] = [];
  for (const unit of CURATED_BASE_UNITS) {
    for (let st = 1; st <= 4; st++) {
      const stageItems = getStageLessonItems(unit, st);
      for (const entry of stageItems) {
        out.push({
          item: entry.item,
          isSentence: entry.isSentence,
          literalOrder: entry.literalOrder,
          grammarTip: entry.grammarTip,
          primaryLevel: unit.unit,
          primaryStages: [st],
          additionalLevels: [],
        });
      }
    }
  }
  return out;
}

export function getTierForLevel(unitNumber: number): LevelTier {
  return (
    LEVEL_TIERS.find(
      (t) =>
        unitNumber >= t.startLevel &&
        (t.endLevel === undefined || unitNumber <= t.endLevel)
    ) ?? LEVEL_TIERS[LEVEL_TIERS.length - 1]
  );
}

export function getComboMultiplier(streak: number): { multiplier: number; label: string; points: number } {
  if (streak >= 5) return { multiplier: 5, label: 'MAX 5× COMBO PACK!', points: 30 };
  if (streak >= 3) return { multiplier: 3, label: '3× ON FIRE', points: 20 };
  if (streak >= 2) return { multiplier: 2, label: '2× COMBO', points: 15 };
  return { multiplier: 1, label: 'NORMAL', points: 10 };
}
