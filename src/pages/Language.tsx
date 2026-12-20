import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Edit3,
  FastForward,
  FileText,
  Flame,
  Gift,
  Globe2,
  Home,
  Infinity as InfinityIcon,
  Lock,
  MessageSquareText,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Turtle,
  User,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppShell } from '@/components/navigation/AppShell';
import { LanguagePicker, MAX_ACTIVE_LANGUAGES } from '@/components/common/LanguagePicker';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';
import { BEGINNER_SENTENCES } from '@/data/sentences';
import { COMPLETE_LANGUAGE_NOTES } from '@/data/languageNotes';
import { INDIAN_SCRIPT_CHARTS } from '@/data/scripts';
import {
  getComboMultiplier,
  getItemsForLevel,
  getLearningLevel,
  getLevelsRange,
  getTierForLevel,
  LEVEL_TIERS,
  LEVELS_PER_PAGE,
  SENTENCE_START_LEVEL,
  TOTAL_LEVELS,
  type LearningLevel,
} from '@/data/levels';
import { useAppStore } from '@/stores/useAppStore';
import {
  LANGUAGE_MAP,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type VocabEntry,
} from '@/types';
import { speakText } from '@/utils/speech';

type SidebarSection = 'learn' | 'letters' | 'notes' | 'leaderboards' | 'quests' | 'matrix';

type LessonStep =
  | { kind: 'learn'; word: VocabEntry; isSentence: boolean; literalOrder?: string; grammarTip?: string }
  | { kind: 'mcq'; word: VocabEntry; isSentence: boolean; targetLang: LanguageCode; options: VocabEntry[] };

const UNIT_COLORS = [
  { bg: '#58cc02', border: '#46a302', text: '#ffffff' }, // Iconic lime green
  { bg: '#1cb0f6', border: '#1899d6', text: '#ffffff' }, // Sky blue
  { bg: '#ce82ff', border: '#a855f7', text: '#ffffff' }, // Vibrant purple
  { bg: '#ff9600', border: '#d97706', text: '#ffffff' }, // Warm amber
  { bg: '#ff4b4b', border: '#dc2626', text: '#ffffff' }, // Coral red
  { bg: '#22d3ee', border: '#0891b2', text: '#082f49' }, // Electric cyan
];

// Gentle winding S-curve offsets matching the video's path nodes
const NODE_OFFSETS = [0, 56, 86, 56, 0, -56, -86, -56];

export const Language: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const favorites = useAppStore((s) => s.favorites);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const vocabCorrections = useAppStore((s) => s.vocabCorrections);
  const langXp = useAppStore((s) => s.langXp);
  const currentCombo = useAppStore((s) => s.currentCombo);
  const bestCombo = useAppStore((s) => s.bestCombo);
  const comboPacks = useAppStore((s) => s.comboPacks);
  const unlockedLevel = useAppStore((s) => s.unlockedLevel);
  const completedLevels = useAppStore((s) => s.completedLevels);
  const levelStars = useAppStore((s) => s.levelStars);

  const toggleFavoriteWord = useAppStore((s) => s.toggleFavoriteWord);
  const markWordLearned = useAppStore((s) => s.markWordLearned);
  const recordQuizResult = useAppStore((s) => s.recordQuizResult);
  const submitVocabCorrection = useAppStore((s) => s.submitVocabCorrection);
  const recordLanguageAnswer = useAppStore((s) => s.recordLanguageAnswer);
  const completeLearningLevel = useAppStore((s) => s.completeLearningLevel);

  const activeLangCodes: LanguageCode[] = (
    user?.selected_languages && user.selected_languages.length > 0
      ? user.selected_languages
      : (['en', 'hi', 'kn', 'ml', 'ta', 'te'] as LanguageCode[])
  ).slice(0, MAX_ACTIVE_LANGUAGES);
  const activeLanguages = SUPPORTED_LANGUAGES.filter((l) => activeLangCodes.includes(l.code));

  const [section, setSection] = useState<SidebarSection>('learn');
  const [showLangManager, setShowLangManager] = useState(false);
  const [guidebookLevel, setGuidebookLevel] = useState<LearningLevel | null>(null);
  const [guidebookTab, setGuidebookTab] = useState<'items' | 'notes'>('items');
  const [selectedScript, setSelectedScript] = useState<LanguageCode>('hi');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  // 1,000-level windowed pagination state
  const [levelPage, setLevelPage] = useState(0); // 0 = Lv 1–20, 1 = Lv 21–40, ... 49 = Lv 981–1000
  const [jumpInput, setJumpInput] = useState('20');
  const [notesScope, setNotesScope] = useState<'active' | 'all'>('active');
  const [notesSearch, setNotesSearch] = useState('');

  // Matrix search
  const [query, setQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState<VocabEntry>(
    INITIAL_VOCABULARY.find((v) => v.slug === 'hello') ?? INITIAL_VOCABULARY[0]
  );

  // Contribution modal
  const [correctionTarget, setCorrectionTarget] = useState<{ word: VocabEntry; lang: LanguageCode } | null>(null);
  const [corrNative, setCorrNative] = useState('');
  const [corrTranslit, setCorrTranslit] = useState('');

  // Active lesson runner
  const [activeLesson, setActiveLesson] = useState<{
    level: LearningLevel;
    steps: LessonStep[];
    index: number;
    correctCount: number;
    totalMcq: number;
    pickedId: string | null;
    feedback: null | { ok: boolean; points: number; comboPack: boolean; combo: number; correctCaption: string };
    finished: boolean;
  } | null>(null);

  const getTranslation = (word: VocabEntry, code: LanguageCode) => {
    const custom = vocabCorrections.find((c) => c.vocab_id === word.id && c.language_code === code);
    if (custom) {
      return {
        native_script: custom.suggested_native,
        transliteration: custom.suggested_transliteration,
        verified: false,
      };
    }
    return word.translations[code];
  };

  const handleSpeak = (text: string, lang: LanguageCode, key: string, rate = 0.92) => {
    setSpeakingKey(key);
    const res = speakText(text, lang, rate);
    window.setTimeout(() => setSpeakingKey((cur) => (cur === key ? null : cur)), 1350);
    if (!res.ok && res.message) {
      setSpeechNotice(res.message);
      window.setTimeout(() => setSpeechNotice(null), 4000);
    }
  };

  const startLevel = (level: LearningLevel) => {
    const levelItems = getItemsForLevel(level);
    const quizLang: LanguageCode = activeLangCodes.find((c) => c !== 'en') ?? 'hi';
    const steps: LessonStep[] = [];

    levelItems.forEach(({ item: word, isSentence, literalOrder, grammarTip }) => {
      steps.push({ kind: 'learn', word, isSentence, literalOrder, grammarTip });
      const sourcePool: VocabEntry[] = isSentence ? BEGINNER_SENTENCES : INITIAL_VOCABULARY;
      const pool = sourcePool.filter((w) => w.id !== word.id && Boolean(getTranslation(w, quizLang)));
      const distractors = pool.slice(0, 3);
      const targetLang = getTranslation(word, quizLang) ? quizLang : 'en';
      const options = [word, ...distractors].sort((a, b) => a.slug.localeCompare(b.slug));
      steps.push({ kind: 'mcq', word, isSentence, targetLang, options });
    });

    setActiveLesson({
      level,
      steps,
      index: 0,
      correctCount: 0,
      totalMcq: levelItems.length,
      pickedId: null,
      feedback: null,
      finished: false,
    });
  };

  const jumpToLevel = (lvlNum: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(lvlNum || 1)));
    setLevelPage(Math.floor((clamped - 1) / LEVELS_PER_PAGE));
    setJumpInput(String(clamped));
  };

  const totalPages = Math.ceil(TOTAL_LEVELS / LEVELS_PER_PAGE);
  const pageStart = levelPage * LEVELS_PER_PAGE + 1;
  const pageEnd = Math.min(TOTAL_LEVELS, (levelPage + 1) * LEVELS_PER_PAGE);
  const visibleLevels = useMemo(() => getLevelsRange(pageStart, pageEnd), [pageStart, pageEnd]);
  const activeTier = getTierForLevel(pageStart);

  const notesLanguages = useMemo(() => {
    const base = notesScope === 'all' ? SUPPORTED_LANGUAGES : activeLanguages;
    const q = notesSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((l) => {
      const n = COMPLETE_LANGUAGE_NOTES[l.code];
      return (
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        n.family.toLowerCase().includes(q) ||
        n.scriptSystem.toLowerCase().includes(q)
      );
    });
  }, [notesScope, activeLanguages, notesSearch]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INITIAL_VOCABULARY.slice(0, 10);
    return INITIAL_VOCABULARY.filter(
      (v) =>
        v.english_word.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        Object.values(v.translations).some(
          (tr) =>
            tr &&
            (tr.native_script.toLowerCase().includes(q) || tr.transliteration.toLowerCase().includes(q))
        )
    );
  }, [query]);

  const currentScriptChart =
    INDIAN_SCRIPT_CHARTS.find((c) => c.code === selectedScript) ?? INDIAN_SCRIPT_CHARTS[0];

  const leaderboardUnlocked = completedLevels.length >= 2;
  const lessonsNeeded = Math.max(0, 2 - completedLevels.length);
  const dailyXpProgress = Math.min(30, langXp);
  const dailyComboProgress = Math.min(5, bestCombo);
  const comboMeta = getComboMultiplier(currentCombo);

  /** Shared card: Native Script + English Caption BELOW + Voice Assistant BELOW */
  const renderWordCards = (word: VocabEntry) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {activeLanguages.map((lang) => {
        const tr = getTranslation(word, lang.code);
        const spKey = `${word.id}-${lang.code}`;
        const isSpeaking = speakingKey === spKey;
        return (
          <div
            key={lang.code}
            className="rounded-2xl border-2 border-b-4 lm-card p-4 flex flex-col justify-between gap-2.5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: lang.accent }}>
                {lang.name}
              </span>
              <button
                type="button"
                title="Edit translation"
                onClick={() => {
                  setCorrectionTarget({ word, lang: lang.code });
                  setCorrNative(tr?.native_script ?? '');
                  setCorrTranslit(tr?.transliteration ?? '');
                }}
                className="rounded-lg p-1 text-slate-500 hover:bg-white/10 hover:text-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            </div>

            {tr ? (
              <>
                <p dir={lang.dir ?? 'ltr'} className="text-3xl font-bold leading-snug break-words">
                  {tr.native_script}
                </p>
                {/* English Caption below every word */}
                <div className="rounded-xl border lm-card-alt px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider lm-muted">English Caption</p>
                  <p className="text-sm font-bold text-[#0284c7] dark:text-[#49c0f8]">{tr.transliteration}</p>
                  <p className="text-[11px] lm-muted">{word.english_word}</p>
                </div>
                {/* Voice Assistant below every word */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.92)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border-b-[3px] px-3 py-2 text-xs font-bold transition ${
                      isSpeaking
                        ? 'bg-[#58cc02] border-[#46a302] text-white'
                        : 'bg-[#1cb0f6] border-[#1899d6] text-white hover:brightness-110'
                    }`}
                  >
                    <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse' : ''}`} />
                    {isSpeaking ? 'Speaking...' : 'Speak'}
                  </button>
                  <button
                    type="button"
                    title="Slow pronunciation"
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.62)}
                    className="inline-flex items-center justify-center rounded-xl border-2 border-b-[3px] lm-card-alt px-2.5 py-2 text-emerald-600 dark:text-emerald-300 hover:opacity-90"
                  >
                    <Turtle className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--lm-border)] p-4 text-center">
                <p className="text-xs lm-muted">No {lang.name} word yet</p>
                <button
                  type="button"
                  onClick={() => {
                    setCorrectionTarget({ word, lang: lang.code });
                    setCorrNative('');
                    setCorrTranslit('');
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#0284c7] dark:text-[#49c0f8]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  /* -------------------- ACTIVE DUOLINGO LESSON RUNNER -------------------- */
  if (activeLesson) {
    const { level, steps, index, correctCount, totalMcq, pickedId, feedback, finished } = activeLesson;
    const step = steps[index];
    const pct = Math.round(((index + (finished ? 1 : 0)) / Math.max(1, steps.length)) * 100);
    const nextLevel = level.level < TOTAL_LEVELS ? getLearningLevel(level.level + 1) : null;
    const scorePct = totalMcq > 0 ? Math.round((correctCount / totalMcq) * 100) : 100;

    if (finished) {
      const stars = scorePct >= 95 ? 3 : scorePct >= 75 ? 2 : 1;
      return (
        <AppShell fullBleed>
          <div className="min-h-dvh theme-language pt-24 pb-16 px-4 grid place-items-center">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-lg rounded-3xl border-2 border-b-4 lm-card p-8 text-center space-y-5"
            >
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-[#ffc800] border-b-4 border-[#d9a600]">
                <Trophy className="h-10 w-10 text-[#131f24]" />
              </div>
              <h1 className="font-display text-3xl font-extrabold text-[#ffc800]">
                Level {level.level} Complete!
              </h1>
              <div className="flex justify-center gap-2">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-9 w-9 ${s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'text-[#37464f]'}`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border-2 border-[#58cc02] lm-card-alt p-3">
                  <p className="text-[10px] font-bold uppercase text-[#58cc02]">Accuracy</p>
                  <p className="text-xl font-extrabold">{scorePct}%</p>
                </div>
                <div className="rounded-2xl border-2 border-[#ff9600] lm-card-alt p-3">
                  <p className="text-[10px] font-bold uppercase text-[#ff9600]">Best Combo</p>
                  <p className="text-xl font-extrabold">{bestCombo}×</p>
                </div>
                <div className="rounded-2xl border-2 border-[#1cb0f6] lm-card-alt p-3">
                  <p className="text-[10px] font-bold uppercase text-[#1cb0f6]">Total XP</p>
                  <p className="text-xl font-extrabold">{langXp}</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setActiveLesson(null)}
                  className="flex-1 rounded-2xl border-2 border-b-4 lm-card-alt py-3 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] dark:text-[#49c0f8]"
                >
                  Back to Path
                </button>
                {nextLevel && (
                  <button
                    type="button"
                    onClick={() => startLevel(nextLevel)}
                    className="flex-1 rounded-2xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white"
                  >
                    Continue to Level {nextLevel.level} →
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </AppShell>
      );
    }

    const advanceStep = () => {
      if (index + 1 >= steps.length) {
        completeLearningLevel(level.level, scorePct, level.xpBonus);
        recordQuizResult({
          quiz_type: 'daily_test',
          score: correctCount,
          total_questions: Math.max(1, totalMcq),
        });
        setActiveLesson((cur) => (cur ? { ...cur, finished: true } : null));
      } else {
        setActiveLesson((cur) =>
          cur ? { ...cur, index: cur.index + 1, pickedId: null, feedback: null } : null
        );
      }
    };

    return (
      <AppShell fullBleed>
        <div className="min-h-dvh theme-language pt-22 pb-28 px-4">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Top Progress Strip */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveLesson(null)}
                aria-label="Close lesson"
                className="rounded-xl p-2 text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="h-4 flex-1 rounded-full bg-slate-200 dark:bg-[#37464f] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#58cc02] transition-all duration-300 relative"
                  style={{ width: `${pct}%` }}
                >
                  <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/30" />
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#ff9600]">
                <Flame className="h-5 w-5" /> {currentCombo}×
              </div>
              <div className="hidden sm:flex items-center gap-1 text-sm font-extrabold text-[#58cc02]">
                <InfinityIcon className="h-5 w-5" /> FREE
              </div>
            </div>

            {step.kind === 'learn' ? (
              <div className="space-y-5">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
                      step.isSentence ? 'text-[#0284c7] dark:text-[#49c0f8]' : 'text-[#9333ea] dark:text-[#ce82ff]'
                    }`}
                  >
                    {step.isSentence && <MessageSquareText className="h-3.5 w-3.5" />}
                    {step.isSentence ? 'Beginner Sentence' : 'New Word'} · Level {level.level} / {TOTAL_LEVELS}
                  </span>
                  <h2 className="mt-1 font-display text-3xl font-extrabold">
                    {step.word.english_word}
                  </h2>
                  <p className="text-sm lm-muted">{step.word.meaning}</p>
                  {step.isSentence && (step.literalOrder || step.grammarTip) && (
                    <div className="mt-3 rounded-2xl border-2 lm-card p-3.5 space-y-1">
                      {step.literalOrder && (
                        <p className="text-xs font-bold">
                          <span className="text-[#0284c7] dark:text-[#49c0f8]">Word order note:</span>{' '}
                          {step.literalOrder}
                        </p>
                      )}
                      {step.grammarTip && (
                        <p className="text-xs lm-muted">Tip: {step.grammarTip}</p>
                      )}
                    </div>
                  )}
                </div>
                {renderWordCards(step.word)}
                <button
                  type="button"
                  onClick={() => {
                    markWordLearned(step.word.id);
                    advanceStep();
                  }}
                  className="w-full rounded-2xl border-b-4 border-[#46a302] bg-[#58cc02] py-3.5 text-sm font-extrabold uppercase tracking-wider text-white hover:brightness-105"
                >
                  Got It — Practice Now →
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Select &ldquo;{step.word.english_word}&rdquo; in {LANGUAGE_MAP[step.targetLang].name}
                  </h2>
                  <span className="rounded-full bg-[#ff9600]/15 border border-[#ff9600]/40 px-3 py-1 text-xs font-extrabold text-amber-700 dark:text-[#ffc800]">
                    {comboMeta.label} (+{comboMeta.points} XP)
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  {step.options.map((opt) => {
                    const tr = getTranslation(opt, step.targetLang);
                    const isCorrect = opt.id === step.word.id;
                    const picked = pickedId === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-2xl border-2 border-b-4 p-4 transition ${
                          pickedId
                            ? isCorrect
                              ? 'border-[#58cc02] bg-[#58cc02]/15'
                              : picked
                              ? 'border-[#ff4b4b] bg-[#ff4b4b]/15'
                              : 'border-[var(--lm-border)] opacity-55'
                            : 'lm-card hover:border-[#49c0f8]'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={Boolean(pickedId)}
                          onClick={() => {
                            const ok = opt.id === step.word.id;
                            const res = recordLanguageAnswer(ok);
                            const correctTr = getTranslation(step.word, step.targetLang);
                            setActiveLesson((cur) =>
                              cur
                                ? {
                                    ...cur,
                                    pickedId: opt.id,
                                    correctCount: cur.correctCount + (ok ? 1 : 0),
                                    feedback: {
                                      ok,
                                      points: res.pointsEarned,
                                      comboPack: res.comboPackUnlocked,
                                      combo: res.newCombo,
                                      correctCaption: `${correctTr?.native_script ?? step.word.english_word} (${correctTr?.transliteration ?? step.word.english_word})`,
                                    },
                                  }
                                : null
                            );
                          }}
                          className="w-full text-left"
                        >
                          <p dir={LANGUAGE_MAP[step.targetLang].dir ?? 'ltr'} className="text-2xl font-bold">
                            {tr?.native_script ?? opt.english_word}
                          </p>
                          <p className="mt-1 text-xs font-bold text-[#0284c7] dark:text-[#49c0f8]">
                            Caption: {tr?.transliteration ?? opt.english_word}
                          </p>
                        </button>
                        {tr && (
                          <button
                            type="button"
                            onClick={() => handleSpeak(tr.native_script, step.targetLang, `q-${opt.id}`, 0.9)}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg lm-card-alt border px-2.5 py-1 text-[11px] font-bold hover:border-[#49c0f8]"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-[#0284c7] dark:text-[#49c0f8]" /> Listen
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <AnimatePresence>
                  {feedback && (
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 ${
                        feedback.ok
                          ? 'border-[#58cc02] bg-[#ecfccb] dark:bg-[#1b3320] text-[#2e6f00] dark:text-[#b9f689]'
                          : 'border-[#ff4b4b] bg-[#fee2e2] dark:bg-[#361e20] text-[#991b1b] dark:text-[#ff9f9f]'
                      }`}
                    >
                      <div>
                        <p className="text-base font-extrabold flex items-center gap-2">
                          {feedback.ok ? (
                            <>
                              <CheckCircle2 className="h-5 w-5 text-[#58cc02]" />
                              Amazing! +{feedback.points} XP
                              {feedback.combo >= 2 && (
                                <span className="rounded-full bg-[#ffc800]/20 px-2 py-0.5 text-xs text-[#ffc800]">
                                  {feedback.combo}× COMBO!
                                </span>
                              )}
                            </>
                          ) : (
                            <>Not quite — retry freely (unlimited attempts!)</>
                          )}
                        </p>
                        {feedback.comboPack && (
                          <p className="mt-1 text-xs font-extrabold text-[#ffc800]">
                            COMBO PACK EARNED! +50 Bonus XP for 5 correct answers in a row!
                          </p>
                        )}
                        {!feedback.ok && (
                          <p className="mt-1 text-xs">Correct answer: <strong>{feedback.correctCaption}</strong></p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={advanceStep}
                        className={`rounded-xl border-b-4 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white ${
                          feedback.ok ? 'bg-[#58cc02] border-[#46a302]' : 'bg-[#ff4b4b] border-[#dc2626]'
                        }`}
                      >
                        Continue
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  /* -------------------- MAIN 3-COLUMN DUOLINGO-STYLE WORKSPACE -------------------- */
  const SIDEBAR_ITEMS: Array<{
    id: SidebarSection;
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    color: string;
  }> = [
    { id: 'learn', label: 'LEARN (1000)', icon: Home, color: '#ff9600' },
    { id: 'letters', label: 'LETTERS', icon: BookOpen, color: '#49c0f8' },
    { id: 'notes', label: 'ALL NOTES', icon: FileText, color: '#10b981' },
    { id: 'leaderboards', label: 'LEADERBOARDS', icon: Shield, color: '#ffc800' },
    { id: 'quests', label: 'QUESTS', icon: Gift, color: '#ce82ff' },
    { id: 'matrix', label: 'MATRIX', icon: Globe2, color: '#58cc02' },
  ];

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh theme-language pt-18 pb-24 md:pb-8">
        <div className="mx-auto max-w-[1320px] grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_320px] gap-6 px-3 sm:px-6">
          {/* LEFT SIDEBAR (Adaptive Light & Dark!) */}
          <aside className="lg:sticky lg:top-20 lg:h-[calc(100dvh-6rem)] flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 lg:border-r lg:border-[var(--lm-border)] lg:pr-4">
            <div className="hidden lg:block px-3 pb-3 pt-1">
              <p className="font-display text-2xl font-extrabold tracking-tight text-[#46a302] dark:text-[#58cc02]">
                life lingvo
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest lm-muted">
                100% Free · 23 Indian Scripts
              </p>
            </div>

            {SIDEBAR_ITEMS.map(({ id, label, icon: Icon, color }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  className={`shrink-0 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-extrabold tracking-wider transition border-2 ${
                    active
                      ? 'lm-card-active border-[#1cb0f6] dark:border-[#3f85a7]'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-[#1a2b32]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" style={{ color }} />
                  <span>{label}</span>
                </button>
              );
            })}

            <Link
              to="/profile"
              className="shrink-0 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-extrabold tracking-wider text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-[#1a2b32] border-2 border-transparent"
            >
              <User className="h-5 w-5 shrink-0 text-[#9333ea] dark:text-[#ce82ff]" />
              <span>PROFILE</span>
            </Link>
          </aside>

          {/* CENTER MAIN COLUMN */}
          <div className="min-w-0 space-y-6">
            {speechNotice && (
              <div className="rounded-xl border-2 border-[#ff9600]/50 bg-[#ff9600]/12 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-[#ffc800]">
                {speechNotice}
              </div>
            )}

            {/* Inline Language Manager (Max 6) */}
            {showLangManager && (
              <div className="rounded-2xl border-2 border-[#1cb0f6] dark:border-[#3f85a7] lm-card p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold">
                    Choose up to {MAX_ACTIVE_LANGUAGES} Indian Languages
                  </h2>
                  <button
                    type="button"
                    aria-label="Close language picker"
                    onClick={() => setShowLangManager(false)}
                    className="rounded-lg p-1 lm-muted hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <LanguagePicker
                  selected={activeLangCodes}
                  maxSelected={MAX_ACTIVE_LANGUAGES}
                  onChange={(next) => {
                    void updateProfile({ selected_languages: next.slice(0, MAX_ACTIVE_LANGUAGES) });
                  }}
                />
              </div>
            )}

            {/* ---------- 1. LEARN: 1,000-LEVEL WINDING PATH (Sentences start at Lv 20!) ---------- */}
            {section === 'learn' && (
              <div className="space-y-6 pb-10">
                {/* 1,000-Level Tier Navigator & Jump Bar */}
                <div className="rounded-2xl border-2 lm-card p-4 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#46a302] dark:text-[#58cc02]">
                        {TOTAL_LEVELS.toLocaleString()} Free Levels · Beginner Sentences Start at Level {SENTENCE_START_LEVEL}
                      </p>
                      <h1 className="font-display text-lg sm:text-xl font-extrabold">
                        Levels {pageStart}–{pageEnd} ({activeTier.label.split('·')[1]?.trim() ?? 'Path'})
                      </h1>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        jumpToLevel(Number(jumpInput));
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="number"
                        min={1}
                        max={TOTAL_LEVELS}
                        value={jumpInput}
                        onChange={(e) => setJumpInput(e.target.value)}
                        aria-label="Jump to level number"
                        className="w-20 rounded-xl border-2 lm-card-alt px-2.5 py-1.5 text-xs font-bold text-center focus:border-[#1cb0f6] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-xl border-b-2 border-[#1899d6] bg-[#1cb0f6] px-3 py-1.5 text-[11px] font-extrabold uppercase text-white hover:brightness-110"
                      >
                        Go
                      </button>
                    </form>
                  </div>

                  {/* Tier Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {LEVEL_TIERS.map((tier) => {
                      const active = activeTier.id === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => jumpToLevel(tier.range[0])}
                          className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                            active
                              ? 'text-white border-transparent shadow-xs'
                              : 'lm-card-alt lm-muted hover:text-[var(--lm-text)]'
                          }`}
                          style={active ? { backgroundColor: tier.accent } : undefined}
                        >
                          {tier.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Page Controls */}
                  <div className="flex items-center justify-between pt-1 border-t border-[var(--lm-border)] text-xs">
                    <button
                      type="button"
                      disabled={levelPage === 0}
                      onClick={() => setLevelPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded-xl border lm-card-alt px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev 20
                    </button>
                    <span className="font-mono-tech text-[11px] lm-muted">
                      Page {levelPage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={levelPage >= totalPages - 1}
                      onClick={() => setLevelPage((p) => Math.min(totalPages - 1, p + 1))}
                      className="inline-flex items-center gap-1 rounded-xl border lm-card-alt px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      Next 20 <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {visibleLevels.map((lvl, idx) => {
                  const color = UNIT_COLORS[(lvl.level - 1) % UNIT_COLORS.length];
                  const unlocked = true; // 100% free unlimited access across all 1,000 levels!
                  const isCurrentNext = lvl.level === unlockedLevel;
                  const done = completedLevels.includes(lvl.level);
                  const stars = levelStars[lvl.level] ?? 0;
                  const offset = NODE_OFFSETS[idx % NODE_OFFSETS.length];
                  const itemCount = lvl.wordSlugs.length + lvl.sentenceSlugs.length;

                  return (
                    <div key={lvl.level} className="space-y-5">
                      {/* Signature Milestone Banner at Level 20! */}
                      {lvl.level === SENTENCE_START_LEVEL && (
                        <div className="rounded-2xl border-2 border-[#1cb0f6] bg-gradient-to-r from-[#1cb0f6] via-indigo-500 to-[#ce82ff] p-5 text-white shadow-lg flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-white/90">
                              <MessageSquareText className="h-4 w-4" /> Milestone Unlocked · Level 20
                            </p>
                            <h2 className="mt-1 font-display text-2xl font-extrabold">
                              Beginner-Friendly Sentences Start Here!
                            </h2>
                            <p className="text-xs text-white/90 mt-0.5 max-w-xl">
                              From Level 20 to Level 1,000, learn natural everyday sentences with English captions, literal word-order notes, grammar tips, and complete notes for all 23 Indian languages.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGuidebookTab('notes');
                              setGuidebookLevel(lvl);
                            }}
                            className="rounded-xl bg-white/20 hover:bg-white/30 px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
                          >
                            Read All Notes
                          </button>
                        </div>
                      )}

                      {/* Colored Section/Unit Banner with GUIDEBOOK button */}
                      <div
                        className="rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 border-b-4"
                        style={{
                          backgroundColor: unlocked ? color.bg : '#202f36',
                          borderColor: unlocked ? color.border : '#37464f',
                          color: unlocked ? color.text : '#94a3b8',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
                            Level {lvl.level} / {TOTAL_LEVELS} · {lvl.badge}
                          </p>
                          <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold truncate">
                            {lvl.title}
                          </h2>
                          <p className="mt-0.5 text-xs opacity-90 line-clamp-1">{lvl.grammarFocus}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGuidebookTab('items');
                            setGuidebookLevel(lvl);
                          }}
                          className="shrink-0 inline-flex items-center gap-2 rounded-xl border-2 border-b-4 border-black/25 bg-black/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-black/25"
                        >
                          <BookOpen className="h-4 w-4" />
                          <span className="hidden sm:inline">Notes &amp; Guide</span>
                        </button>
                      </div>

                      {/* Winding Tactile Node Path */}
                      <div className="flex flex-col items-center gap-4 py-1">
                        <div className="relative flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
                          {isCurrentNext && !done && (
                            <div className="mb-2 rounded-xl border-2 lm-card px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#46a302] dark:text-[#58cc02] shadow-lg animate-bounce">
                              Start
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => startLevel(lvl)}
                            className="relative grid h-[74px] w-[78px] place-items-center rounded-full border-b-[7px] transition active:translate-y-1 active:border-b-2"
                            style={{
                              backgroundColor: color.bg,
                              borderColor: color.border,
                              color: '#fff',
                            }}
                          >
                            {done ? (
                              <Trophy className="h-8 w-8" />
                            ) : lvl.kind === 'sentences' ? (
                              <MessageSquareText className="h-7 w-7" />
                            ) : idx % 2 === 0 ? (
                              <Star className="h-8 w-8 fill-white" />
                            ) : (
                              <Dumbbell className="h-8 w-8" />
                            )}
                          </button>

                          {done && (
                            <div className="mt-2 flex gap-1">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-4 w-4 ${s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'text-slate-300 dark:text-[#37464f]'}`}
                                />
                              ))}
                            </div>
                          )}
                          <p className="mt-1.5 text-[11px] font-bold lm-muted">
                            {itemCount} {lvl.kind === 'words' ? 'words' : lvl.kind === 'sentences' ? 'sentences' : 'mixed items'} · +{lvl.xpBonus} XP
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Bottom pagination bar */}
                <div className="flex items-center justify-between rounded-2xl border-2 lm-card p-4 shadow-sm">
                  <button
                    type="button"
                    disabled={levelPage === 0}
                    onClick={() => {
                      setLevelPage((p) => Math.max(0, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border-2 lm-card-alt px-4 py-2 text-xs font-extrabold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev 20
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToLevel(SENTENCE_START_LEVEL)}
                    className="rounded-xl border-2 border-[#1cb0f6] lm-card-active px-4 py-2 text-xs font-extrabold"
                  >
                    Level {SENTENCE_START_LEVEL} Sentences
                  </button>
                  <button
                    type="button"
                    disabled={levelPage >= totalPages - 1}
                    onClick={() => {
                      setLevelPage((p) => Math.min(totalPages - 1, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    Next 20 <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* UP NEXT preview card matching video f_02! */}
                <div className="rounded-2xl border-2 lm-card p-6 text-center space-y-3 shadow-sm">
                  <span className="inline-block rounded-lg lm-card-alt border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider lm-muted">
                    Up Next
                  </span>
                  <h3 className="font-display text-xl font-extrabold">
                    Section 2 · Fluent Conversations
                  </h3>
                  <p className="text-xs lm-muted max-w-md mx-auto">
                    Master everyday phrases, grammar patterns, and rapid voice drills across all {activeLanguages.length} of your active Indian languages.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('matrix')}
                    className="rounded-xl border-2 border-b-4 lm-card-alt px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] dark:text-[#49c0f8]"
                  >
                    Explore All Words in Matrix
                  </button>
                </div>
              </div>
            )}

            {/* ---------- 2. LETTERS: INDIAN SCRIPTS CHART (Video f_04!) ---------- */}
            {section === 'letters' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-extrabold">
                    Let&apos;s learn Indian scripts!
                  </h1>
                  <p className="mt-1 text-sm lm-muted">
                    Tap any vowel or consonant to hear its pronunciation with the voice assistant.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {INDIAN_SCRIPT_CHARTS.map((chart) => (
                    <button
                      key={chart.code}
                      type="button"
                      onClick={() => setSelectedScript(chart.code)}
                      className={`rounded-xl border-2 border-b-4 px-3.5 py-2 text-xs font-extrabold transition ${
                        selectedScript === chart.code
                          ? 'lm-card-active border-[#1cb0f6]'
                          : 'lm-card hover:border-[#49c0f8]'
                      }`}
                    >
                      {chart.name}
                    </button>
                  ))}
                </div>

                {/* Vowels Grid matching f_04.jpg! */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                    <span className="font-display text-sm font-extrabold">Vowels</span>
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {currentScriptChart.vowels.map((lt) => {
                      const k = `lt-${selectedScript}-${lt.glyph}`;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSpeak(lt.glyph, selectedScript, k, 0.8)}
                          className={`rounded-2xl border-2 border-b-4 p-4 flex flex-col items-center gap-1 transition active:translate-y-0.5 ${
                            speakingKey === k
                              ? 'border-[#58cc02] bg-[#58cc02]/15'
                              : 'lm-card hover:border-[#49c0f8]'
                          }`}
                        >
                          <span className="text-3xl font-bold">{lt.glyph}</span>
                          <span className="text-xs font-bold lm-muted">{lt.caption}</span>
                          <div className="mt-1 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-[#37464f]" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Consonants Grid */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                    <span className="font-display text-sm font-extrabold">Consonants</span>
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {currentScriptChart.consonants.map((lt) => {
                      const k = `ct-${selectedScript}-${lt.glyph}`;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSpeak(lt.glyph, selectedScript, k, 0.8)}
                          className={`rounded-2xl border-2 border-b-4 p-3.5 flex flex-col items-center gap-1 transition active:translate-y-0.5 ${
                            speakingKey === k
                              ? 'border-[#58cc02] bg-[#58cc02]/15'
                              : 'lm-card hover:border-[#49c0f8]'
                          }`}
                        >
                          <span className="text-2xl font-bold">{lt.glyph}</span>
                          <span className="text-[11px] font-bold lm-muted">{lt.caption}</span>
                          <div className="mt-1 h-1.5 w-8 rounded-full bg-slate-200 dark:bg-[#37464f]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ---------- 2B. COMPLETE NOTES FOR ALL 23 LANGUAGES ---------- */}
            {section === 'notes' && (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 lm-card p-5 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Complete Grammar, Script &amp; Pronunciation Handbook
                      </p>
                      <h1 className="font-display text-2xl font-extrabold">
                        All Language Notes ({notesScope === 'all' ? '23 Languages' : `${activeLanguages.length} Active`})
                      </h1>
                    </div>
                    <div className="inline-flex rounded-xl border-2 lm-card-alt p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setNotesScope('active')}
                        className={`rounded-lg px-3 py-1 text-xs font-extrabold ${
                          notesScope === 'active' ? 'bg-[#1cb0f6] text-white' : 'lm-muted'
                        }`}
                      >
                        My {activeLanguages.length}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesScope('all')}
                        className={`rounded-lg px-3 py-1 text-xs font-extrabold ${
                          notesScope === 'all' ? 'bg-[#58cc02] text-white' : 'lm-muted'
                        }`}
                      >
                        All 23
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 lm-muted" />
                    <input
                      type="search"
                      value={notesSearch}
                      onChange={(e) => setNotesSearch(e.target.value)}
                      placeholder="Filter notes by language, script, or family (Dravidian, Devanagari, Kashmiri, Santali...)"
                      className="w-full rounded-xl border-2 lm-card-alt py-2 pl-10 pr-4 text-xs focus:border-[#1cb0f6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  {notesLanguages.map((lang) => {
                    const note = COMPLETE_LANGUAGE_NOTES[lang.code];
                    return (
                      <article
                        key={lang.code}
                        className="rounded-2xl border-2 lm-card p-5 space-y-3 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="h-3 w-3 rounded-full shrink-0"
                                style={{ backgroundColor: lang.accent }}
                              />
                              <h2 className="font-display text-xl font-extrabold">
                                {lang.name} <span className="font-sans text-base opacity-80">({lang.nativeName})</span>
                              </h2>
                              <span className="rounded-full border lm-card-alt px-2.5 py-0.5 text-[10px] font-bold">
                                {note.direction}
                              </span>
                            </div>
                            <p className="mt-1 text-xs lm-muted">
                              <strong>Family:</strong> {note.family} · <strong>Script:</strong> {note.scriptSystem}
                            </p>
                          </div>
                          <span className="rounded-xl border lm-card-alt px-3 py-1 text-[11px] font-extrabold text-[#0284c7] dark:text-[#49c0f8]">
                            {note.wordOrder}
                          </span>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl border lm-card-alt p-3 space-y-1">
                            <p className="font-extrabold text-emerald-700 dark:text-emerald-400">Sentence Formula</p>
                            <p>{note.sentenceFormula}</p>
                            <p className="pt-1 font-extrabold text-amber-700 dark:text-amber-300">Politeness Rule</p>
                            <p className="lm-muted">{note.politenessRule}</p>
                          </div>
                          <div className="rounded-xl border lm-card-alt p-3 space-y-1">
                            <p className="font-extrabold text-[#0284c7] dark:text-[#49c0f8]">Starter Sentence Example</p>
                            <p dir={lang.dir ?? 'ltr'} className="text-lg font-bold leading-snug">
                              {note.starterExample.native}
                            </p>
                            <p className="font-semibold text-[#0284c7] dark:text-[#49c0f8]">
                              {note.starterExample.transliteration}
                            </p>
                            <p className="text-[11px] lm-muted">
                              Literal: {note.starterExample.literal}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                handleSpeak(note.starterExample.native, lang.code, `note-${lang.code}`, 0.85)
                              }
                              className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#1cb0f6] px-3 py-1 text-[11px] font-bold text-white"
                            >
                              <Volume2 className="h-3.5 w-3.5" /> Speak Example
                            </button>
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="font-extrabold mb-1">Pronunciation Tips</p>
                            <ul className="list-disc pl-4 space-y-0.5 lm-muted">
                              {note.pronunciationTips.map((tip) => (
                                <li key={tip}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-extrabold mb-1">Key Grammar Notes</p>
                            <ul className="list-disc pl-4 space-y-0.5 lm-muted">
                              {note.keyGrammarNotes.map((g) => (
                                <li key={g}>{g}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs">
                          <strong className="text-amber-700 dark:text-amber-300">Common mistake to avoid:</strong>{' '}
                          {note.commonMistake}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---------- 3. LEADERBOARDS (Video f_05!) ---------- */}
            {section === 'leaderboards' && (
              <div className="rounded-3xl border-2 lm-card p-8 text-center space-y-5 shadow-sm">
                <div className="flex items-center justify-center gap-3">
                  <div className="grid h-14 w-12 place-items-center rounded-xl bg-[#cd7f32]/25 border-2 border-[#cd7f32]/60 rotate-[-12deg]">
                    <Shield className="h-7 w-7 text-[#cd7f32]" />
                  </div>
                  <div className="grid h-20 w-16 place-items-center rounded-2xl bg-[#ffc800] border-b-4 border-[#d9a600] shadow-lg">
                    <Shield className="h-9 w-9 text-[#131f24]" />
                  </div>
                  <div className="grid h-14 w-12 place-items-center rounded-xl bg-slate-400/20 border-2 border-slate-400/50 rotate-[12deg]">
                    <Shield className="h-7 w-7 text-slate-500 dark:text-slate-300" />
                  </div>
                </div>

                {leaderboardUnlocked ? (
                  <>
                    <h1 className="font-display text-2xl font-extrabold">
                      Gold League Unlocked!
                    </h1>
                    <p className="text-sm lm-muted">
                      Your XP: <strong className="text-amber-600 dark:text-[#ffc800]">{langXp} XP</strong> · Best Combo:{' '}
                      <strong className="text-[#46a302] dark:text-[#58cc02]">{bestCombo}×</strong> · Combo Packs:{' '}
                      <strong className="text-[#9333ea] dark:text-[#ce82ff]">{comboPacks}</strong>
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-2xl font-extrabold">
                      Unlock Leaderboards!
                    </h1>
                    <p className="text-sm lm-muted">
                      Complete {lessonsNeeded} more lesson{lessonsNeeded === 1 ? '' : 's'} to start competing
                    </p>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => startLevel(getLearningLevel(unlockedLevel))}
                  className="rounded-xl border-2 border-b-4 lm-card-active px-8 py-3 text-xs font-extrabold uppercase tracking-wider hover:brightness-95 dark:hover:brightness-110"
                >
                  Start a Lesson
                </button>

                <div className="pt-4 space-y-2.5 max-w-md mx-auto">
                  {[
                    { rank: 1, label: user?.full_name ?? 'You', xp: langXp, highlight: true },
                    { rank: 2, label: 'Target · Silver', xp: Math.max(120, langXp + 40), highlight: false },
                    { rank: 3, label: 'Target · Gold', xp: Math.max(250, langXp + 120), highlight: false },
                  ].map((row) => (
                    <div
                      key={row.rank}
                      className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm ${
                        row.highlight
                          ? 'lm-card-active border-2'
                          : 'lm-card-alt border'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tech text-xs lm-muted">{row.rank}</span>
                        <span className="font-bold text-[var(--lm-text)]">{row.label}</span>
                      </div>
                      <span className="font-extrabold text-amber-600 dark:text-[#ffc800]">{row.xp} XP</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ---------- 4. QUESTS (Video f_07!) ---------- */}
            {section === 'quests' && (
              <div className="space-y-6">
                <div className="rounded-3xl bg-[#ce82ff] border-b-4 border-[#9333ea] p-6 sm:p-7 flex items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      Welcome!
                    </h1>
                    <p className="text-sm font-medium text-white/90 max-w-md">
                      Complete quests to earn combo packs &amp; bonus XP! Always 100% free with unlimited retries.
                    </p>
                  </div>
                  <div className="hidden sm:grid h-20 w-20 place-items-center rounded-2xl bg-white/20 shrink-0">
                    <Gift className="h-11 w-11 text-[#ffc800]" />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold">Daily Quests</h2>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ff9600]">
                    <Clock className="h-4 w-4" /> REFRESHES DAILY
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    { title: 'Earn 30 XP', cur: dailyXpProgress, max: 30, icon: Zap, color: '#ffc800' },
                    { title: 'Hit a 5× Combo Pack', cur: dailyComboProgress, max: 5, icon: Flame, color: '#ff9600' },
                    { title: 'Complete 1 Level Lesson', cur: Math.min(1, completedLevels.length), max: 1, icon: Award, color: '#58cc02' },
                  ].map((q) => {
                    const pct = Math.round((q.cur / q.max) * 100);
                    return (
                      <div
                        key={q.title}
                        className="rounded-2xl border-2 lm-card p-4 flex items-center gap-4 shadow-sm"
                      >
                        <q.icon className="h-8 w-8 shrink-0" style={{ color: q.color }} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <p className="font-bold text-sm">{q.title}</p>
                          <div className="flex items-center gap-3">
                            <div className="h-4 flex-1 rounded-full bg-slate-200 dark:bg-[#37464f] overflow-hidden relative">
                              <div
                                className="h-full rounded-full bg-[#ffc800] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                              <span className="absolute inset-0 grid place-items-center text-[10px] font-extrabold text-[#131f24]">
                                {q.cur} / {q.max}
                              </span>
                            </div>
                            <Gift className="h-6 w-6 text-[#ff9600] shrink-0" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---------- 5. SIMULTANEOUS TRANSLATOR MATRIX (<= 6 Indian Languages) ---------- */}
            {section === 'matrix' && (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 lm-card p-4 space-y-3 shadow-sm">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0284c7] dark:text-[#49c0f8]" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search any word in English or Indian script (Water, Hello, Book, Home...)"
                      className="w-full rounded-xl border-2 lm-card-alt py-2.5 pl-11 pr-4 text-sm focus:border-[#49c0f8] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedWord(v)}
                        className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
                          selectedWord.id === v.id
                            ? 'lm-card-active border-[#49c0f8]'
                            : 'lm-card-alt'
                        }`}
                      >
                        {v.english_word}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold">
                      {selectedWord.english_word}
                    </h2>
                    <p className="text-xs lm-muted">{selectedWord.meaning}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavoriteWord(selectedWord.id)}
                    className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold ${
                      favorites.includes(selectedWord.id)
                        ? 'border-rose-400 bg-rose-500/20 text-rose-700 dark:text-rose-200'
                        : 'lm-card'
                    }`}
                  >
                    {favorites.includes(selectedWord.id) ? 'Saved' : 'Save Word'}
                  </button>
                </div>

                {renderWordCards(selectedWord)}
              </div>
            )}
          </div>

          {/* RIGHT STICKY STATUS RAIL (Matches video f_01..f_08!) */}
          <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
            {/* Top Stat Strip: Languages, Streak, XP, Combo Packs, Unlimited Free */}
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => setShowLangManager((v) => !v)}
                className="flex items-center gap-1.5 text-sm font-extrabold hover:text-[#1cb0f6]"
                title="Select up to 6 Indian languages"
              >
                <span className="rounded bg-[#ff9600]/20 px-1.5 py-0.5 text-xs">IN</span>
                <span>{activeLanguages.length}/6</span>
              </button>
              <span className="flex items-center gap-1 text-sm font-extrabold text-[#ff9600]">
                <Flame className="h-4 w-4" /> {currentCombo}
              </span>
              <span className="flex items-center gap-1 text-sm font-extrabold text-[#49c0f8]">
                <Zap className="h-4 w-4" /> {langXp}
              </span>
              <span className="flex items-center gap-1 text-sm font-extrabold text-[#ce82ff]">
                <Sparkles className="h-4 w-4" /> {comboPacks}
              </span>
              <span className="flex items-center gap-0.5 text-sm font-extrabold text-[#58cc02]" title="Unlimited Free Learning">
                <InfinityIcon className="h-5 w-5" />
              </span>
            </div>

            {/* Unlock Leaderboards Card */}
            <div className="rounded-2xl border-2 lm-card p-4 space-y-3 shadow-sm">
              <h3 className="font-display text-base font-extrabold">
                {leaderboardUnlocked ? 'Gold League Active' : 'Unlock Leaderboards!'}
              </h3>
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl lm-card-alt border">
                  {leaderboardUnlocked ? (
                    <Shield className="h-6 w-6 text-[#ffc800]" />
                  ) : (
                    <Lock className="h-6 w-6 lm-muted" />
                  )}
                </div>
                <p className="text-xs leading-relaxed lm-muted">
                  {leaderboardUnlocked
                    ? `Keep earning XP & 5× combo packs (${bestCombo}× best streak).`
                    : `Complete ${lessonsNeeded} more lesson${lessonsNeeded === 1 ? '' : 's'} to start competing.`}
                </p>
              </div>
            </div>

            {/* Daily Quests Card */}
            <div className="rounded-2xl border-2 lm-card p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold">Daily Quests</h3>
                <button
                  type="button"
                  onClick={() => setSection('quests')}
                  className="text-[11px] font-extrabold text-[#0284c7] dark:text-[#49c0f8] hover:underline"
                >
                  VIEW ALL
                </button>
              </div>
              <div className="flex items-center gap-3">
                <Zap className="h-7 w-7 text-[#ffc800] shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-bold">Earn 30 XP</p>
                  <div className="flex items-center gap-2">
                    <div className="h-3.5 flex-1 rounded-full bg-slate-200 dark:bg-[#37464f] overflow-hidden relative">
                      <div
                        className="h-full rounded-full bg-[#ffc800]"
                        style={{ width: `${Math.round((dailyXpProgress / 30) * 100)}%` }}
                      />
                      <span className="absolute inset-0 grid place-items-center text-[9px] font-extrabold text-[#131f24]">
                        {dailyXpProgress} / 30
                      </span>
                    </div>
                    <Gift className="h-5 w-5 text-[#ff9600] shrink-0" />
                  </div>
                </div>
              </div>
            </div>

            {/* Iconic Green + Blue Stacked Buttons Card (matching video f_01!) */}
            <div className="rounded-2xl border-2 lm-card p-4 space-y-3 shadow-sm">
              <h3 className="font-display text-sm font-extrabold">
                Unlimited Free Learning — No Limits!
              </h3>
              <button
                type="button"
                onClick={() => startLevel(getLearningLevel(unlockedLevel))}
                className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
              >
                Start Level {unlockedLevel} / {TOTAL_LEVELS}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection('learn');
                  jumpToLevel(SENTENCE_START_LEVEL);
                }}
                className="w-full rounded-xl border-b-4 border-[#9333ea] bg-[#ce82ff] py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
              >
                Jump to Lv {SENTENCE_START_LEVEL} Sentences
              </button>
              <button
                type="button"
                onClick={() => setShowLangManager((v) => !v)}
                className="w-full rounded-xl border-b-4 border-[#1899d6] bg-[#1cb0f6] py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
              >
                Choose Languages ({activeLanguages.length}/6)
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Guidebook & Complete Language Notes Modal */}
      {guidebookLevel && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-3xl border-2 lm-card p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#46a302] dark:text-[#58cc02]">
                  Level {guidebookLevel.level} / {TOTAL_LEVELS} · Guidebook &amp; Complete Notes
                </p>
                <h2 className="font-display text-2xl font-extrabold">
                  {guidebookLevel.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close guidebook"
                onClick={() => setGuidebookLevel(null)}
                className="rounded-lg p-1.5 lm-muted hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm lm-muted">{guidebookLevel.subtitle}</p>
            <div className="rounded-xl border border-[#1cb0f6]/40 bg-[#1cb0f6]/10 px-3.5 py-2.5 text-xs">
              <strong className="text-[#0284c7] dark:text-[#49c0f8]">Grammar Focus:</strong> {guidebookLevel.grammarFocus}
            </div>

            {/* Modal Tabs */}
            <div className="inline-flex rounded-xl border-2 lm-card-alt p-1 gap-1">
              <button
                type="button"
                onClick={() => setGuidebookTab('items')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold ${
                  guidebookTab === 'items' ? 'bg-[#1cb0f6] text-white' : 'lm-muted'
                }`}
              >
                {guidebookLevel.kind === 'words' ? 'Level Words' : 'Level Sentences & Words'}
              </button>
              <button
                type="button"
                onClick={() => setGuidebookTab('notes')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold ${
                  guidebookTab === 'notes' ? 'bg-[#58cc02] text-white' : 'lm-muted'
                }`}
              >
                Complete Notes ({activeLanguages.length} Languages)
              </button>
            </div>

            {guidebookTab === 'items' ? (
              <div className="space-y-2.5">
                {getItemsForLevel(guidebookLevel).map(({ item: w, isSentence, literalOrder }) => (
                  <div key={w.id} className="rounded-xl border lm-card-alt p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0284c7] dark:text-[#49c0f8]">
                          {isSentence ? 'Sentence' : 'Word'}
                        </span>
                        <p className="font-bold text-sm">{w.english_word}</p>
                        <p className="text-[11px] lm-muted">{w.meaning}</p>
                        {literalOrder && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            Word order: <strong>{literalOrder}</strong>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeLanguages.filter((l) => w.translations[l.code]).map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => handleSpeak(w.translations[l.code]!.native_script, l.code, `gb-${w.id}-${l.code}`)}
                          className="rounded-lg lm-card border px-2.5 py-1 text-xs inline-flex items-center gap-1"
                        >
                          <Volume2 className="h-3 w-3 text-[#0284c7] dark:text-[#49c0f8]" />
                          <span className="font-semibold" style={{ color: l.accent }}>{l.name}:</span>{' '}
                          {w.translations[l.code]!.native_script} ({w.translations[l.code]!.transliteration})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {activeLanguages.map((l) => {
                  const note = COMPLETE_LANGUAGE_NOTES[l.code];
                  return (
                    <div key={l.code} className="rounded-xl border lm-card-alt p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-extrabold" style={{ color: l.accent }}>
                          {l.name} ({l.nativeName})
                        </span>
                        <span className="font-bold lm-muted">{note.wordOrder}</span>
                      </div>
                      <p><strong>Script:</strong> {note.scriptSystem} · <strong>Family:</strong> {note.family}</p>
                      <p><strong>Pattern:</strong> {note.sentenceFormula}</p>
                      <p><strong>Politeness:</strong> {note.politenessRule}</p>
                      <p className="text-amber-700 dark:text-amber-300"><strong>Tip:</strong> {note.pronunciationTips[0]}</p>
                      <button
                        type="button"
                        onClick={() => handleSpeak(note.starterExample.native, l.code, `gbn-${l.code}`)}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#1cb0f6] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Volume2 className="h-3 w-3" /> {note.starterExample.native} ({note.starterExample.transliteration})
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setGuidebookLevel(null);
                    setNotesScope('all');
                    setSection('notes');
                  }}
                  className="w-full rounded-xl border-2 lm-card py-2 text-xs font-extrabold text-[#0284c7] dark:text-[#49c0f8]"
                >
                  Open Complete Notes for All 23 Indian Languages →
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                const target = guidebookLevel;
                setGuidebookLevel(null);
                startLevel(target);
              }}
              className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white"
            >
              Start Level {guidebookLevel.level} →
            </button>
          </div>
        </div>
      )}

      {/* Contribution Modal */}
      {correctionTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl border-2 lm-card p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Edit / Contribute Word</h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCorrectionTarget(null)}
                className="rounded-lg p-1 lm-muted hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs lm-muted">
              {correctionTarget.word.english_word} → {LANGUAGE_MAP[correctionTarget.lang].name}
            </p>
            <input
              type="text"
              dir={LANGUAGE_MAP[correctionTarget.lang].dir ?? 'ltr'}
              value={corrNative}
              onChange={(e) => setCorrNative(e.target.value)}
              placeholder="Native script word"
              className="w-full rounded-xl border-2 lm-card-alt px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={corrTranslit}
              onChange={(e) => setCorrTranslit(e.target.value)}
              placeholder="English caption / pronunciation"
              className="w-full rounded-xl border-2 lm-card-alt px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={!corrNative.trim()}
              onClick={() => {
                submitVocabCorrection({
                  vocab_id: correctionTarget.word.id,
                  language_code: correctionTarget.lang,
                  suggested_native: corrNative.trim(),
                  suggested_transliteration: corrTranslit.trim() || corrNative.trim(),
                  note: '',
                });
                setCorrectionTarget(null);
              }}
              className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-2.5 text-xs font-extrabold uppercase text-white disabled:opacity-45"
            >
              Save Translation
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
