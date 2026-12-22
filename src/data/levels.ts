import type { VocabEntry } from '@/types';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';
import { BEGINNER_SENTENCES, type SentenceEntry } from '@/data/sentences';

export const TOTAL_LEVELS = Number.POSITIVE_INFINITY;
export const STAGES_PER_LEVEL = 10;
export const SENTENCE_START_LEVEL = 20;
export const LEVELS_PER_PAGE = 20;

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
  { id: 'words', label: 'Lv 1–19 · Words', startLevel: 1, endLevel: 19, accent: '#58cc02', description: 'Build core vocabulary from scratch.' },
  { id: 'beg-sent', label: 'Lv 20–100 · Sentences', startLevel: 20, endLevel: 100, accent: '#1cb0f6', description: 'Friendly everyday sentences start right at Level 20!' },
  { id: 'conv', label: 'Lv 101–250 · Daily Talk', startLevel: 101, endLevel: 250, accent: '#ce82ff', description: 'Natural questions, polite requests & travel talk.' },
  { id: 'fluency', label: 'Lv 251–500 · Fluency', startLevel: 251, endLevel: 500, accent: '#ff9600', description: 'Mixed word + sentence mastery drills.' },
  { id: 'builder', label: 'Lv 501–999 · Deep Lab', startLevel: 501, endLevel: 999, accent: '#ff4b4b', description: 'Rapid recall & word-order confidence.' },
  { id: 'infinite', label: 'Lv 1000+ · ∞ Infinite', startLevel: 1000, accent: '#22d3ee', description: 'Endless daily levels — never runs out!' },
];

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

/**
 * Levels 1–19: Hand-crafted Word Foundation levels starting from absolute scratch.
 */
const WORD_LEVELS: LearningLevel[] = [
  { level: 1, title: 'First Sounds & Hello', subtitle: 'Start from zero with polite greetings in all chosen scripts.', accent: '#58cc02', badge: 'STARTER', xpBonus: 30, kind: 'words', wordSlugs: ['hello', 'good-morning', 'yes', 'please'], sentenceSlugs: [], grammarFocus: 'Polite greetings stay respectful across every Indian region.' },
  { level: 2, title: 'Gratitude & Manners', subtitle: 'Thank people warmly and apologize politely.', accent: '#58cc02', badge: 'MANNERS', xpBonus: 30, kind: 'words', wordSlugs: ['thank-you', 'sorry', 'please', 'good-night'], sentenceSlugs: [], grammarFocus: 'Adding polite particles softens requests instantly.' },
  { level: 3, title: 'Water & Tea Time', subtitle: 'Essential drink and table words for everyday life.', accent: '#1cb0f6', badge: 'ESSENTIALS', xpBonus: 35, kind: 'words', wordSlugs: ['water', 'tea', 'milk', 'food'], sentenceSlugs: [], grammarFocus: 'Listen for short vs long vowels in everyday nouns.' },
  { level: 4, title: 'Daily Meals', subtitle: 'Order and talk about fresh food confidently.', accent: '#1cb0f6', badge: 'FOOD', xpBonus: 35, kind: 'words', wordSlugs: ['food', 'rice', 'fruit', 'water'], sentenceSlugs: [], grammarFocus: 'Nouns come before verbs in Indian SOV order.' },
  { level: 5, title: 'Numbers 1 to 3', subtitle: 'Count clearly across parallel Indian scripts.', accent: '#f59e0b', badge: 'NUMBERS', xpBonus: 35, kind: 'words', wordSlugs: ['one', 'two', 'three'], sentenceSlugs: [], grammarFocus: 'Numbers place right before the noun you count.' },
  { level: 6, title: 'Numbers 5 & 10', subtitle: 'Complete your core counting foundation.', accent: '#f59e0b', badge: 'NUMBERS', xpBonus: 40, kind: 'words', wordSlugs: ['one', 'three', 'five', 'ten'], sentenceSlugs: [], grammarFocus: 'Practice combining numbers with "tea" or "book".' },
  { level: 7, title: 'Home & Warmth', subtitle: 'Words for the place you live and love.', accent: '#ec4899', badge: 'HOME', xpBonus: 40, kind: 'words', wordSlugs: ['home', 'mother', 'family', 'friend'], sentenceSlugs: [], grammarFocus: 'Family words carry deep cultural warmth and respect.' },
  { level: 8, title: 'People Around You', subtitle: 'Reinforce family, friends, and polite greetings.', accent: '#ec4899', badge: 'SOCIAL', xpBonus: 40, kind: 'words', wordSlugs: ['friend', 'family', 'teacher', 'student'], sentenceSlugs: [], grammarFocus: 'Use respectful plural endings for elders and teachers.' },
  { level: 9, title: 'Time Essentials', subtitle: 'Talk about today, tomorrow, and the clock.', accent: '#818cf8', badge: 'TIME', xpBonus: 40, kind: 'words', wordSlugs: ['time', 'today', 'tomorrow', 'good-morning'], sentenceSlugs: [], grammarFocus: 'Time words usually appear near the beginning of sentences.' },
  { level: 10, title: 'Directions & Travel', subtitle: 'Move smoothly across streets, buses, and towns.', accent: '#818cf8', badge: 'TRAVEL', xpBonus: 45, kind: 'words', wordSlugs: ['journey', 'road', 'where', 'help'], sentenceSlugs: [], grammarFocus: 'Remember "where" — it unlocks dozens of travel questions.' },
  { level: 11, title: 'Study & Books', subtitle: 'Vocabulary for classrooms, exams, and lifelong learning.', accent: '#a855f7', badge: 'STUDY', xpBonus: 45, kind: 'words', wordSlugs: ['book', 'knowledge', 'teacher', 'student'], sentenceSlugs: [], grammarFocus: 'Compare shared Sanskrit roots across Indo-Aryan & Dravidian scripts.' },
  { level: 12, title: 'Modern Tech Words', subtitle: 'Navigate computers, documents, and digital safety.', accent: '#22d3ee', badge: 'TECH', xpBonus: 45, kind: 'words', wordSlugs: ['computer', 'document', 'security', 'work'], sentenceSlugs: [], grammarFocus: 'Modern loanwords keep familiar sounds in every script.' },
  { level: 13, title: 'Shopping Basics', subtitle: 'Ask about prices and handle money clearly.', accent: '#10b981', badge: 'MARKET', xpBonus: 45, kind: 'words', wordSlugs: ['money', 'price', 'five', 'ten'], sentenceSlugs: [], grammarFocus: 'Combine "price" with numbers for instant market readiness.' },
  { level: 14, title: 'Goals & Success', subtitle: 'Speak about your ambitions, daily work, and progress.', accent: '#ff9600', badge: 'GROWTH', xpBonus: 50, kind: 'words', wordSlugs: ['work', 'goal', 'success', 'knowledge'], sentenceSlugs: [], grammarFocus: 'Build confidence speaking motivating words aloud.' },
  { level: 15, title: 'Word Review I', subtitle: 'Rapid review of greetings, food, and home essentials.', accent: '#58cc02', badge: 'REVIEW', xpBonus: 50, kind: 'words', wordSlugs: ['hello', 'water', 'tea', 'home', 'thank-you'], sentenceSlugs: [], grammarFocus: 'Say each English caption aloud right after the audio.' },
  { level: 16, title: 'Word Review II', subtitle: 'Rapid review of travel, time, and polite requests.', accent: '#1cb0f6', badge: 'REVIEW', xpBonus: 50, kind: 'words', wordSlugs: ['where', 'road', 'time', 'today', 'help'], sentenceSlugs: [], grammarFocus: 'Check vowel length differences across your active scripts.' },
  { level: 17, title: 'Word Review III', subtitle: 'Rapid review of numbers, prices, and study words.', accent: '#ce82ff', badge: 'REVIEW', xpBonus: 55, kind: 'words', wordSlugs: ['two', 'ten', 'price', 'book', 'student'], sentenceSlugs: [], grammarFocus: 'Notice how scripts differ even when sounds stay similar.' },
  { level: 18, title: 'Pre-Sentence Warmup', subtitle: 'Key glue words to prepare you for full sentences at Level 20!', accent: '#ff9600', badge: 'BRIDGE', xpBonus: 55, kind: 'words', wordSlugs: ['yes', 'please', 'where', 'today', 'help'], sentenceSlugs: [], grammarFocus: 'Next stop: combining these words into full beginner sentences!' },
  { level: 19, title: 'Word Graduation', subtitle: 'Master final word check before unlocking Beginner Sentences at Level 20.', accent: '#22d3ee', badge: 'GRADUATION', xpBonus: 65, kind: 'words', wordSlugs: ['hello', 'food', 'home', 'goal', 'tomorrow', 'success'], sentenceSlugs: [], grammarFocus: 'Congrats! Level 20 launches beginner-friendly daily sentences!' },
];

const TOPIC_CYCLE = [
  { topic: 'Introductions', badge: 'GREETING SENTENCE', accent: '#58cc02', prefix: 'Meet & Greet' },
  { topic: 'Politeness', badge: 'POLITE SENTENCE', accent: '#1cb0f6', prefix: 'Kind Requests' },
  { topic: 'Food & Water', badge: 'CAFE SENTENCE', accent: '#10b981', prefix: 'Food & Ordering' },
  { topic: 'Home & Family', badge: 'HOME SENTENCE', accent: '#ec4899', prefix: 'Home & Family' },
  { topic: 'Travel & Directions', badge: 'TRAVEL SENTENCE', accent: '#818cf8', prefix: 'Travel & Ways' },
  { topic: 'Time & Routine', badge: 'TIME SENTENCE', accent: '#f59e0b', prefix: 'Time & Daily Life' },
  { topic: 'Study & Work', badge: 'STUDY SENTENCE', accent: '#a855f7', prefix: 'Learning & Focus' },
  { topic: 'Feelings & Health', badge: 'FEELING SENTENCE', accent: '#ff4b4b', prefix: 'Feelings & Care' },
  { topic: 'Shopping & Numbers', badge: 'SHOPPING SENTENCE', accent: '#22d3ee', prefix: 'Market & Prices' },
  { topic: 'Everyday Questions', badge: 'QUESTION SENTENCE', accent: '#ff9600', prefix: 'Daily Questions' },
] as const;

const SENTENCE_COUNT = BEGINNER_SENTENCES.length;
const VOCAB_COUNT = INITIAL_VOCABULARY.length;

function buildDynamicLevel(level: number): LearningLevel {
  const offset = level - SENTENCE_START_LEVEL;
  const theme = TOPIC_CYCLE[offset % TOPIC_CYCLE.length];

  // Level 20 is the signature milestone — first 10 unique beginner sentences!
  if (level === SENTENCE_START_LEVEL) {
    return {
      level: 20,
      title: 'Beginner Sentences Begin!',
      subtitle: 'Your first 10 unique everyday sentences across Indian languages — zero repeats.',
      accent: '#1cb0f6',
      badge: 'SENTENCES UNLOCKED',
      xpBonus: 80,
      kind: 'sentences',
      wordSlugs: [],
      sentenceSlugs: BEGINNER_SENTENCES.slice(0, STAGES_PER_LEVEL).map((s) => s.slug),
      grammarFocus: 'SOV Tip: In almost every Indian language, put the action verb ("is / give / go") at the END of the sentence!',
    };
  }

  // Strictly non-repeating sequential window of 10 unique sentences per level!
  // Levels 20–24 cover all 50 unique sentences (10 each) with ZERO overlap!
  // Beyond Level 24, rotate using a coprime block shift + mixed word pairings so adjacent levels never repeat.
  const cycleNum = Math.floor((offset * STAGES_PER_LEVEL) / SENTENCE_COUNT);
  const startIdx = ((offset * STAGES_PER_LEVEL) + cycleNum * 7) % SENTENCE_COUNT;
  const pickedSentences: string[] = [];
  const used = new Set<string>();
  for (let i = 0; i < SENTENCE_COUNT && pickedSentences.length < (level >= 25 ? 8 : STAGES_PER_LEVEL); i++) {
    const idx = (startIdx + i) % SENTENCE_COUNT;
    const slug = BEGINNER_SENTENCES[idx].slug;
    if (!used.has(slug)) {
      used.add(slug);
      pickedSentences.push(slug);
    }
  }
  const focusSentence = BEGINNER_SENTENCES[startIdx % SENTENCE_COUNT];

  // From Level 25+, mix in 2 unique words (coprime stride) for rich 10-stage non-repeating variety
  const isMixed = level >= 25;
  const pickedWords: string[] = [];
  if (isMixed) {
    const wStart = (offset * 3) % VOCAB_COUNT;
    for (let i = 0; i < VOCAB_COUNT && pickedWords.length < 2; i++) {
      const wSlug = INITIAL_VOCABULARY[(wStart + i) % VOCAB_COUNT].slug;
      if (!used.has(wSlug)) {
        used.add(wSlug);
        pickedWords.push(wSlug);
      }
    }
  }

  const stageLabel =
    level <= 24
      ? 'Core Beginner Sentences'
      : level <= 100
      ? 'Everyday Conversation Set'
      : level <= 250
      ? 'Daily Fluency Sprint'
      : level <= 500
      ? 'Mixed Recall Lab'
      : level <= 999
      ? 'Deep Mastery Drill'
      : '∞ Infinite Mastery';

  return {
    level,
    title: `${theme.prefix} · Set ${Math.floor(offset / TOPIC_CYCLE.length) + 1}`,
    subtitle: `${stageLabel} focusing on "${focusSentence.english_word}" and 9 more distinct items.`,
    accent: theme.accent,
    badge: isMixed ? 'MIXED DRILL' : level >= 1000 ? '∞ INFINITE' : theme.badge,
    xpBonus: Math.min(250, 45 + Math.floor(level / 20) * 5),
    kind: isMixed ? 'mixed' : 'sentences',
    wordSlugs: pickedWords,
    sentenceSlugs: pickedSentences,
    grammarFocus: focusSentence.grammarTip,
  };
}

/** Lazily generate ANY level from 1 to Infinity (∞) in O(1) time. */
export function getLearningLevel(levelNumber: number): LearningLevel {
  const safe = Number.isFinite(levelNumber) ? Math.max(1, Math.floor(levelNumber)) : 1;
  if (safe < SENTENCE_START_LEVEL) {
    return WORD_LEVELS[safe - 1];
  }
  return buildDynamicLevel(safe);
}

/** Paginated slice of infinite levels for smooth 60fps rendering on all devices. */
export function getLevelsRange(startLevel: number, endLevel: number): LearningLevel[] {
  const s = Math.max(1, Math.floor(startLevel));
  const e = Math.max(s, Math.floor(endLevel));
  const out: LearningLevel[] = [];
  for (let i = s; i <= e; i++) {
    out.push(getLearningLevel(i));
  }
  return out;
}

/** Backwards-compatible alias for the first 20 levels. */
export const LEARNING_LEVELS: LearningLevel[] = getLevelsRange(1, 20);

export interface LevelItem {
  item: VocabEntry;
  isSentence: boolean;
  literalOrder?: string;
  grammarTip?: string;
}

const vocabBySlug = new Map(INITIAL_VOCABULARY.map((v) => [v.slug, v]));
const sentenceBySlug = new Map<string, SentenceEntry>(BEGINNER_SENTENCES.map((s) => [s.slug, s]));

/** Returns all words and/or beginner sentences belonging to a level. */
export function getItemsForLevel(level: LearningLevel): LevelItem[] {
  const items: LevelItem[] = [];
  for (const slug of level.sentenceSlugs) {
    const s = sentenceBySlug.get(slug);
    if (s) {
      items.push({
        item: s,
        isSentence: true,
        literalOrder: s.literalOrder,
        grammarTip: s.grammarTip,
      });
    }
  }
  for (const slug of level.wordSlugs) {
    const w = vocabBySlug.get(slug);
    if (w) items.push({ item: w, isSentence: false });
  }
  return items;
}

export function getWordsForLevel(level: LearningLevel): VocabEntry[] {
  return getItemsForLevel(level).map((x) => x.item);
}

/**
 * Returns EXACTLY STAGES_PER_LEVEL (10) DISTINCT, NON-REPEATING items for every single level!
 * Never duplicates any word or sentence inside the same 10-stage lesson.
 */
export function getTenStageItems(level: LearningLevel): LevelItem[] {
  const base = getItemsForLevel(level);
  const stages: LevelItem[] = [];
  const used = new Set<string>();

  for (const entry of base) {
    if (stages.length >= STAGES_PER_LEVEL) break;
    if (!used.has(entry.item.slug)) {
      used.add(entry.item.slug);
      stages.push(entry);
    }
  }

  // Fill any remaining slots up to 10 with strictly UNIQUE items not yet used in this level.
  // For word levels (Lv 1–19), rotate uniquely through INITIAL_VOCABULARY first, then BEGINNER_SENTENCES.
  // For sentence levels (Lv 20+), rotate uniquely through BEGINNER_SENTENCES first, then INITIAL_VOCABULARY.
  const vocabStart = ((level.level - 1) * 7) % VOCAB_COUNT;
  const sentStart = ((level.level - 1) * 5) % SENTENCE_COUNT;

  const tryFillFromVocab = () => {
    for (let i = 0; i < VOCAB_COUNT && stages.length < STAGES_PER_LEVEL; i++) {
      const w = INITIAL_VOCABULARY[(vocabStart + i) % VOCAB_COUNT];
      if (!used.has(w.slug)) {
        used.add(w.slug);
        stages.push({ item: w, isSentence: false });
      }
    }
  };

  const tryFillFromSentences = () => {
    for (let i = 0; i < SENTENCE_COUNT && stages.length < STAGES_PER_LEVEL; i++) {
      const s = BEGINNER_SENTENCES[(sentStart + i) % SENTENCE_COUNT];
      if (!used.has(s.slug)) {
        used.add(s.slug);
        stages.push({
          item: s,
          isSentence: true,
          literalOrder: s.literalOrder,
          grammarTip: s.grammarTip,
        });
      }
    }
  };

  if (level.kind === 'words') {
    tryFillFromVocab();
    tryFillFromSentences();
  } else {
    tryFillFromSentences();
    tryFillFromVocab();
  }

  return stages;
}

export interface ItemPlacement {
  level: number;
  stages: number[]; // 1-indexed stages (1..10) inside that level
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

/**
 * Builds an accurate index of ALL vocabulary words (41) and ALL beginner sentences (24),
 * mapped to their exact Level and Stage(s) inside the infinite road curriculum.
 */
export function getAllCatalogNotes(): CatalogNoteEntry[] {
  const placements = new Map<string, ItemPlacement[]>();

  const record = (slug: string, level: number, stage: number) => {
    let list = placements.get(slug);
    if (!list) {
      list = [];
      placements.set(slug, list);
    }
    let entry = list.find((p) => p.level === level);
    if (!entry) {
      entry = { level, stages: [] };
      list.push(entry);
    }
    if (!entry.stages.includes(stage)) entry.stages.push(stage);
  };

  // Scan Levels 1–60 so every single word (Lv 1–19) and every single sentence (Lv 20+) is indexed
  for (let lv = 1; lv <= 60; lv++) {
    const levelObj = getLearningLevel(lv);
    const tenStages = getTenStageItems(levelObj);
    tenStages.forEach((st, idx) => {
      record(st.item.slug, lv, idx + 1);
    });
  }

  const out: CatalogNoteEntry[] = [];

  for (const w of INITIAL_VOCABULARY) {
    const list = placements.get(w.slug) ?? [{ level: 1, stages: [1] }];
    out.push({
      item: w,
      isSentence: false,
      primaryLevel: list[0].level,
      primaryStages: list[0].stages,
      additionalLevels: list.slice(1, 3),
    });
  }

  for (const s of BEGINNER_SENTENCES) {
    const list = placements.get(s.slug) ?? [{ level: SENTENCE_START_LEVEL, stages: [1] }];
    out.push({
      item: s,
      isSentence: true,
      literalOrder: s.literalOrder,
      grammarTip: s.grammarTip,
      primaryLevel: list[0].level,
      primaryStages: list[0].stages,
      additionalLevels: list.slice(1, 3),
    });
  }

  return out;
}

export function getTierForLevel(levelNumber: number): LevelTier {
  return (
    LEVEL_TIERS.find(
      (t) =>
        levelNumber >= t.startLevel &&
        (t.endLevel === undefined || levelNumber <= t.endLevel)
    ) ?? LEVEL_TIERS[LEVEL_TIERS.length - 1]
  );
}

export function getComboMultiplier(streak: number): { multiplier: number; label: string; points: number } {
  if (streak >= 5) return { multiplier: 5, label: 'MAX 5× COMBO PACK!', points: 30 };
  if (streak >= 3) return { multiplier: 3, label: '3× ON FIRE', points: 20 };
  if (streak >= 2) return { multiplier: 2, label: '2× COMBO', points: 15 };
  return { multiplier: 1, label: 'NORMAL', points: 10 };
}
