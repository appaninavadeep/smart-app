import type { LanguageCode, VocabEntry } from '@/types';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';
import { BEGINNER_SENTENCES } from '@/data/sentences';
import { ALL_UNIT_WORD_MAP, WORD_UNIT_DEFINITIONS } from '@/data/unitWordsBank';
import { ALL_UNIT_SENTENCE_MAP, SENTENCE_UNIT_DEFINITIONS } from '@/data/unitSentencesBank';

export const STAGES_PER_UNIT = 5;
export const LESSONS_PER_STAGE = 10;
export const STAGES_PER_LEVEL = LESSONS_PER_STAGE;
export const SENTENCE_START_UNIT = 10;
export const SENTENCE_START_LEVEL = SENTENCE_START_UNIT;
export const LEVELS_PER_PAGE = 13;

export type LevelKind = 'words' | 'sentences' | 'mixed';

export interface LevelTier {
  id: string;
  label: string;
  startLevel: number;
  endLevel?: number;
  accent: string;
  description: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  { id: 'all', label: 'All Units (1–13)', startLevel: 1, endLevel: 13, accent: '#58cc02', description: 'Complete non-repeating curriculum.' },
  { id: 'words', label: 'Units 1–9 · Words', startLevel: 1, endLevel: 9, accent: '#22d3ee', description: '360 unique topic words — zero repeats.' },
  { id: 'sentences', label: 'Units 10–13 · Sentences', startLevel: 10, endLevel: 13, accent: '#1cb0f6', description: '160 beginner-friendly sentences starting at Unit 10!' },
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
  kind: 'words' | 'sentences';
  items: LevelItem[]; // 10 fixed items for Stages 1-4; default preview pool for Stage 5
}

export interface CurriculumUnit {
  unit: number;
  topic: string;
  subtitle: string;
  badge: string;
  accent: string;
  skirt: string;
  kind: 'words' | 'sentences';
  grammarFocus: string;
  xpBonus: number;
  allItems: LevelItem[]; // 40 strictly unique items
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

function buildStagesForUnit(
  unit: number,
  topic: string,
  kind: 'words' | 'sentences',
  allItems: LevelItem[]
): CurriculumStage[] {
  const unitLabel = kind === 'sentences' ? 'Sentences' : 'Words';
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

export const CURRICULUM_UNITS: CurriculumUnit[] = [
  ...WORD_UNIT_DEFINITIONS.map((def): CurriculumUnit => {
    const allItems: LevelItem[] = def.wordSlugs
      .map((slug) => ALL_UNIT_WORD_MAP.get(slug))
      .filter((w): w is VocabEntry => Boolean(w))
      .map((item) => ({ item, isSentence: false }));
    return {
      unit: def.unit,
      topic: def.topic,
      subtitle: def.subtitle,
      badge: def.badge,
      accent: def.accent,
      skirt: def.skirt,
      kind: 'words',
      grammarFocus: def.grammarFocus,
      xpBonus: 35 + def.unit * 5,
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
    return {
      unit: def.unit,
      topic: def.topic,
      subtitle: def.subtitle,
      badge: def.badge,
      accent: def.accent,
      skirt: def.skirt,
      kind: 'sentences',
      grammarFocus: def.grammarFocus,
      xpBonus: 60 + (def.unit - SENTENCE_START_UNIT) * 10,
      allItems,
      stages: buildStagesForUnit(def.unit, def.topic, 'sentences', allItems),
    };
  }),
];

export const TOTAL_UNITS = CURRICULUM_UNITS.length;

export function getCurriculumUnit(unitNumber: number): CurriculumUnit {
  const idx = Math.max(0, Math.min(CURRICULUM_UNITS.length - 1, Math.floor(unitNumber) - 1));
  return CURRICULUM_UNITS[idx];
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

/** All searchable vocabulary & sentences across Units 1–13 (zero repeats) for Matrix / All Notes. */
export const ALL_CURRICULUM_ENTRIES: VocabEntry[] = [
  ...INITIAL_VOCABULARY,
  ...CURRICULUM_UNITS.flatMap((u) => u.allItems.map((i) => i.item)).filter(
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
    sentenceSlugs: u.kind === 'sentences' ? u.allItems.map((x) => x.item.slug) : [],
    grammarFocus: u.grammarFocus,
  };
}

export function getLearningLevel(unitNumber: number): LearningLevel {
  return unitToLearningLevel(getCurriculumUnit(unitNumber));
}

export function getLevelsRange(startUnit: number, endUnit: number): LearningLevel[] {
  const s = Math.max(1, Math.floor(startUnit));
  const e = Math.min(TOTAL_UNITS, Math.max(s, Math.floor(endUnit)));
  return CURRICULUM_UNITS.slice(s - 1, e).map(unitToLearningLevel);
}

export function getTenStageItems(level: LearningLevel): LevelItem[] {
  const u = getCurriculumUnit(level.level);
  return u.allItems.slice(0, LESSONS_PER_STAGE);
}

export interface ItemPlacement {
  level: number; // Unit number
  stages: number[]; // Stage number (1-4)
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
  for (const unit of CURRICULUM_UNITS) {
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
    ) ?? LEVEL_TIERS[0]
  );
}

export function getComboMultiplier(streak: number): { multiplier: number; label: string; points: number } {
  if (streak >= 5) return { multiplier: 5, label: 'MAX 5× COMBO PACK!', points: 30 };
  if (streak >= 3) return { multiplier: 3, label: '3× ON FIRE', points: 20 };
  if (streak >= 2) return { multiplier: 2, label: '2× COMBO', points: 15 };
  return { multiplier: 1, label: 'NORMAL', points: 10 };
}
