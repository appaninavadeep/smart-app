import type { VocabEntry } from '@/types';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';

export interface LearningLevel {
  level: number;
  title: string;
  subtitle: string;
  accent: string;
  badge: string;
  xpBonus: number;
  wordSlugs: string[];
}

/**
 * Progressive curriculum starting from scratch (Level 1) to daily fluency (Level 6).
 * 100% free with unlimited retries — no hearts, energy, or credits.
 */
export const LEARNING_LEVELS: LearningLevel[] = [
  {
    level: 1,
    title: 'First Sounds & Greetings',
    subtitle: 'Start from scratch with polite everyday greetings across all your chosen languages.',
    accent: '#22d3ee',
    badge: 'STARTER',
    xpBonus: 30,
    wordSlugs: ['hello', 'good-morning', 'thank-you', 'please', 'sorry', 'yes'],
  },
  {
    level: 2,
    title: 'Daily Food & Essentials',
    subtitle: 'Learn the words you need at the table, cafe, or kitchen every day.',
    accent: '#10b981',
    badge: 'ESSENTIALS',
    xpBonus: 40,
    wordSlugs: ['water', 'food', 'rice', 'milk', 'tea', 'fruit'],
  },
  {
    level: 3,
    title: 'Numbers & Counting',
    subtitle: 'Build confidence reading and speaking numbers in parallel scripts.',
    accent: '#f59e0b',
    badge: 'FOUNDATION',
    xpBonus: 45,
    wordSlugs: ['one', 'two', 'three', 'five', 'ten'],
  },
  {
    level: 4,
    title: 'Home, Family & Friends',
    subtitle: 'Warm vocabulary to speak about loved ones and the place you call home.',
    accent: '#ec4899',
    badge: 'SOCIAL',
    xpBonus: 50,
    wordSlugs: ['home', 'mother', 'family', 'friend', 'good-night'],
  },
  {
    level: 5,
    title: 'Travel, Time & Daily Talk',
    subtitle: 'Ask directions, talk about time, and navigate your day confidently.',
    accent: '#818cf8',
    badge: 'EXPLORER',
    xpBonus: 60,
    wordSlugs: ['journey', 'road', 'time', 'where', 'today', 'tomorrow', 'help'],
  },
  {
    level: 6,
    title: 'Study, Tech & Success',
    subtitle: 'Master education, documents, work, goals, and achievement vocabulary.',
    accent: '#a855f7',
    badge: 'FLUENCY',
    xpBonus: 80,
    wordSlugs: ['book', 'knowledge', 'teacher', 'student', 'computer', 'document', 'security', 'work', 'goal', 'success', 'money', 'price'],
  },
];

export function getWordsForLevel(level: LearningLevel): VocabEntry[] {
  const bySlug = new Map(INITIAL_VOCABULARY.map((v) => [v.slug, v]));
  return level.wordSlugs.map((slug) => bySlug.get(slug)).filter((w): w is VocabEntry => Boolean(w));
}

export function getComboMultiplier(streak: number): { multiplier: number; label: string; points: number } {
  if (streak >= 5) return { multiplier: 5, label: 'MAX 5× COMBO PACK!', points: 30 };
  if (streak >= 3) return { multiplier: 3, label: '3× ON FIRE', points: 20 };
  if (streak >= 2) return { multiplier: 2, label: '2× COMBO', points: 15 };
  return { multiplier: 1, label: 'NORMAL', points: 10 };
}
