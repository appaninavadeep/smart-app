import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Edit3,
  FastForward,
  Flame,
  Gift,
  Globe2,
  Home,
  Infinity as InfinityIcon,
  Lock,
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
import { INDIAN_SCRIPT_CHARTS } from '@/data/scripts';
import { getComboMultiplier, getWordsForLevel, LEARNING_LEVELS, type LearningLevel } from '@/data/levels';
import { useAppStore } from '@/stores/useAppStore';
import {
  LANGUAGE_MAP,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type VocabEntry,
} from '@/types';
import { speakText } from '@/utils/speech';

type SidebarSection = 'learn' | 'letters' | 'leaderboards' | 'quests' | 'matrix';

type LessonStep =
  | { kind: 'learn'; word: VocabEntry }
  | { kind: 'mcq'; word: VocabEntry; targetLang: LanguageCode; options: VocabEntry[] };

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
  const [selectedScript, setSelectedScript] = useState<LanguageCode>('hi');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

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
    const words = getWordsForLevel(level);
    const quizLang: LanguageCode = activeLangCodes.find((c) => c !== 'en') ?? 'hi';
    const steps: LessonStep[] = [];

    words.forEach((word) => {
      steps.push({ kind: 'learn', word });
      const pool = INITIAL_VOCABULARY.filter((w) => w.id !== word.id && Boolean(getTranslation(w, quizLang)));
      const distractors = pool.slice(0, 3);
      const targetLang = getTranslation(word, quizLang) ? quizLang : 'en';
      const options = [word, ...distractors].sort((a, b) => a.slug.localeCompare(b.slug));
      steps.push({ kind: 'mcq', word, targetLang, options });
    });

    setActiveLesson({
      level,
      steps,
      index: 0,
      correctCount: 0,
      totalMcq: words.length,
      pickedId: null,
      feedback: null,
      finished: false,
    });
  };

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
            className="rounded-2xl border-2 border-b-4 border-[#37464f] bg-[#1a2b32] p-4 flex flex-col justify-between gap-2.5"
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
                <p dir={lang.dir ?? 'ltr'} className="text-3xl font-bold text-white leading-snug break-words">
                  {tr.native_script}
                </p>
                {/* English Caption below every word */}
                <div className="rounded-xl border border-[#37464f] bg-[#131f24] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">English Caption</p>
                  <p className="text-sm font-bold text-[#49c0f8]">{tr.transliteration}</p>
                  <p className="text-[11px] text-slate-300">{word.english_word}</p>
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
                    className="inline-flex items-center justify-center rounded-xl border-2 border-b-[3px] border-[#37464f] bg-[#131f24] px-2.5 py-2 text-emerald-300 hover:bg-[#202f36]"
                  >
                    <Turtle className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[#37464f] p-4 text-center">
                <p className="text-xs text-slate-400">No {lang.name} word yet</p>
                <button
                  type="button"
                  onClick={() => {
                    setCorrectionTarget({ word, lang: lang.code });
                    setCorrNative('');
                    setCorrTranslit('');
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#49c0f8]"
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
    const nextLevel = LEARNING_LEVELS.find((l) => l.level === level.level + 1);
    const scorePct = totalMcq > 0 ? Math.round((correctCount / totalMcq) * 100) : 100;

    if (finished) {
      const stars = scorePct >= 95 ? 3 : scorePct >= 75 ? 2 : 1;
      return (
        <AppShell fullBleed>
          <div className="min-h-dvh bg-[#131f24] pt-24 pb-16 px-4 grid place-items-center">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-lg rounded-3xl border-2 border-b-4 border-[#37464f] bg-[#1a2b32] p-8 text-center space-y-5"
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
                <div className="rounded-2xl border-2 border-[#58cc02] bg-[#131f24] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#58cc02]">Accuracy</p>
                  <p className="text-xl font-extrabold text-white">{scorePct}%</p>
                </div>
                <div className="rounded-2xl border-2 border-[#ff9600] bg-[#131f24] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#ff9600]">Best Combo</p>
                  <p className="text-xl font-extrabold text-white">{bestCombo}×</p>
                </div>
                <div className="rounded-2xl border-2 border-[#1cb0f6] bg-[#131f24] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#1cb0f6]">Total XP</p>
                  <p className="text-xl font-extrabold text-white">{langXp}</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setActiveLesson(null)}
                  className="flex-1 rounded-2xl border-2 border-b-4 border-[#37464f] bg-[#131f24] py-3 text-xs font-extrabold uppercase tracking-wider text-[#49c0f8]"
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
        <div className="min-h-dvh bg-[#131f24] pt-22 pb-28 px-4">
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
              <div className="h-4 flex-1 rounded-full bg-[#37464f] overflow-hidden">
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
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#ce82ff]">
                    New Word · Level {level.level}
                  </span>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
                    {step.word.english_word}
                  </h2>
                  <p className="text-sm text-slate-400">{step.word.meaning}</p>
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
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Select &ldquo;{step.word.english_word}&rdquo; in {LANGUAGE_MAP[step.targetLang].name}
                  </h2>
                  <span className="rounded-full bg-[#ff9600]/20 border border-[#ff9600]/40 px-3 py-1 text-xs font-extrabold text-[#ffc800]">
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
                              : 'border-[#37464f] opacity-55'
                            : 'border-[#37464f] bg-[#1a2b32] hover:border-[#49c0f8]'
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
                          <p dir={LANGUAGE_MAP[step.targetLang].dir ?? 'ltr'} className="text-2xl font-bold text-white">
                            {tr?.native_script ?? opt.english_word}
                          </p>
                          <p className="mt-1 text-xs font-bold text-[#49c0f8]">
                            Caption: {tr?.transliteration ?? opt.english_word}
                          </p>
                        </button>
                        {tr && (
                          <button
                            type="button"
                            onClick={() => handleSpeak(tr.native_script, step.targetLang, `q-${opt.id}`, 0.9)}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#131f24] border border-[#37464f] px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-[#49c0f8]"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-[#49c0f8]" /> Listen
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
                          ? 'border-[#58cc02] bg-[#1b3320] text-[#b9f689]'
                          : 'border-[#ff4b4b] bg-[#361e20] text-[#ff9f9f]'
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
    { id: 'learn', label: 'LEARN', icon: Home, color: '#ff9600' },
    { id: 'letters', label: 'LETTERS', icon: BookOpen, color: '#49c0f8' },
    { id: 'leaderboards', label: 'LEADERBOARDS', icon: Shield, color: '#ffc800' },
    { id: 'quests', label: 'QUESTS', icon: Gift, color: '#ce82ff' },
    { id: 'matrix', label: 'MATRIX', icon: Globe2, color: '#58cc02' },
  ];

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh bg-[#131f24] text-white pt-18 pb-24 md:pb-8">
        <div className="mx-auto max-w-[1320px] grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_320px] gap-6 px-3 sm:px-6">
          {/* LEFT SIDEBAR (Matches video f_01..f_08!) */}
          <aside className="lg:sticky lg:top-20 lg:h-[calc(100dvh-6rem)] flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 lg:border-r lg:border-[#37464f]/60 lg:pr-4">
            <div className="hidden lg:block px-3 pb-3 pt-1">
              <p className="font-display text-2xl font-extrabold tracking-tight text-[#58cc02]">
                life lingvo
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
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
                      ? 'border-[#3f85a7] bg-[#202f36] text-[#49c0f8]'
                      : 'border-transparent text-slate-300 hover:bg-[#1a2b32]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" style={{ color }} />
                  <span>{label}</span>
                </button>
              );
            })}

            <Link
              to="/profile"
              className="shrink-0 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-extrabold tracking-wider text-slate-300 hover:bg-[#1a2b32] border-2 border-transparent"
            >
              <User className="h-5 w-5 shrink-0 text-[#ce82ff]" />
              <span>PROFILE</span>
            </Link>
          </aside>

          {/* CENTER MAIN COLUMN */}
          <div className="min-w-0 space-y-6">
            {speechNotice && (
              <div className="rounded-xl border-2 border-[#ff9600]/50 bg-[#ff9600]/10 px-4 py-2.5 text-xs font-semibold text-[#ffc800]">
                {speechNotice}
              </div>
            )}

            {/* Inline Language Manager (Max 6) */}
            {showLangManager && (
              <div className="rounded-2xl border-2 border-[#3f85a7] bg-[#1a2b32] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-white">
                    Choose up to {MAX_ACTIVE_LANGUAGES} Indian Languages
                  </h2>
                  <button
                    type="button"
                    aria-label="Close language picker"
                    onClick={() => setShowLangManager(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10"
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

            {/* ---------- 1. LEARN: WINDING PATH (Video f_01 & f_02!) ---------- */}
            {section === 'learn' && (
              <div className="space-y-8 pb-10">
                {LEARNING_LEVELS.map((lvl, idx) => {
                  const color = UNIT_COLORS[idx % UNIT_COLORS.length];
                  const unlocked = lvl.level <= unlockedLevel;
                  const done = completedLevels.includes(lvl.level);
                  const stars = levelStars[lvl.level] ?? 0;
                  const offset = NODE_OFFSETS[idx % NODE_OFFSETS.length];

                  return (
                    <div key={lvl.level} className="space-y-6">
                      {/* Colored Section/Unit Banner with GUIDEBOOK button */}
                      <div
                        className="rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 border-b-4"
                        style={{
                          backgroundColor: unlocked ? color.bg : '#202f36',
                          borderColor: unlocked ? color.border : '#37464f',
                          color: unlocked ? color.text : '#94a3b8',
                        }}
                      >
                        <div>
                          <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
                            Section 1, Unit {lvl.level} · {lvl.badge}
                          </p>
                          <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold">
                            {lvl.title}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGuidebookLevel(lvl)}
                          className="shrink-0 inline-flex items-center gap-2 rounded-xl border-2 border-b-4 border-black/25 bg-black/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-black/25"
                        >
                          <BookOpen className="h-4 w-4" />
                          <span className="hidden sm:inline">Guidebook</span>
                        </button>
                      </div>

                      {/* Winding Tactile Node Path */}
                      <div className="flex flex-col items-center gap-5 py-2">
                        <div className="relative flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
                          {unlocked && !done && (
                            <div className="mb-2 rounded-xl border-2 border-[#37464f] bg-[#131f24] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#58cc02] shadow-lg animate-bounce">
                              Start
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => (unlocked ? startLevel(lvl) : setGuidebookLevel(lvl))}
                            className="relative grid h-[74px] w-[78px] place-items-center rounded-full border-b-[7px] transition active:translate-y-1 active:border-b-2"
                            style={{
                              backgroundColor: unlocked ? color.bg : '#2a3942',
                              borderColor: unlocked ? color.border : '#1d2a30',
                              color: unlocked ? '#fff' : '#64748b',
                            }}
                          >
                            {!unlocked ? (
                              <Lock className="h-7 w-7" />
                            ) : done ? (
                              <Trophy className="h-8 w-8" />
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
                                  className={`h-4 w-4 ${s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'text-[#37464f]'}`}
                                />
                              ))}
                            </div>
                          )}
                          <p className="mt-1.5 text-[11px] font-bold text-slate-400">
                            {lvl.wordSlugs.length} words · +{lvl.xpBonus} XP
                          </p>
                        </div>

                        {/* Jump Here purple node matching video f_01! */}
                        {!unlocked && lvl.level === unlockedLevel + 1 && (
                          <div className="flex flex-col items-center gap-2 pt-2">
                            <span className="rounded-lg border border-[#37464f] bg-[#1a2b32] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#ce82ff]">
                              Jump here?
                            </span>
                            <button
                              type="button"
                              onClick={() => startLevel(lvl)}
                              className="grid h-14 w-16 place-items-center rounded-full bg-[#ce82ff] border-b-[6px] border-[#9333ea] text-white hover:brightness-110"
                            >
                              <FastForward className="h-6 w-6" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* UP NEXT preview card matching video f_02! */}
                <div className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-6 text-center space-y-3">
                  <span className="inline-block rounded-lg bg-[#2a3942] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Up Next
                  </span>
                  <h3 className="font-display text-xl font-extrabold text-white">
                    Section 2 · Fluent Conversations
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Master everyday phrases, grammar patterns, and rapid voice drills across all {activeLanguages.length} of your active Indian languages.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('matrix')}
                    className="rounded-xl border-2 border-b-4 border-[#37464f] bg-[#131f24] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#49c0f8]"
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
                  <h1 className="font-display text-2xl font-extrabold text-white">
                    Let&apos;s learn Indian scripts!
                  </h1>
                  <p className="mt-1 text-sm text-slate-400">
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
                          ? 'border-[#1cb0f6] bg-[#202f36] text-[#49c0f8]'
                          : 'border-[#37464f] bg-[#1a2b32] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {chart.name}
                    </button>
                  ))}
                </div>

                {/* Vowels Grid matching f_04.jpg! */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[#37464f]" />
                    <span className="font-display text-sm font-extrabold text-white">Vowels</span>
                    <div className="h-px flex-1 bg-[#37464f]" />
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
                              : 'border-[#37464f] bg-[#1a2b32] hover:border-[#49c0f8]'
                          }`}
                        >
                          <span className="text-3xl font-bold text-white">{lt.glyph}</span>
                          <span className="text-xs font-bold text-slate-400">{lt.caption}</span>
                          <div className="mt-1 h-1.5 w-10 rounded-full bg-[#37464f]" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Consonants Grid */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[#37464f]" />
                    <span className="font-display text-sm font-extrabold text-white">Consonants</span>
                    <div className="h-px flex-1 bg-[#37464f]" />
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
                              : 'border-[#37464f] bg-[#1a2b32] hover:border-[#49c0f8]'
                          }`}
                        >
                          <span className="text-2xl font-bold text-white">{lt.glyph}</span>
                          <span className="text-[11px] font-bold text-slate-400">{lt.caption}</span>
                          <div className="mt-1 h-1.5 w-8 rounded-full bg-[#37464f]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ---------- 3. LEADERBOARDS (Video f_05!) ---------- */}
            {section === 'leaderboards' && (
              <div className="rounded-3xl border-2 border-[#37464f] bg-[#1a2b32] p-8 text-center space-y-5">
                <div className="flex items-center justify-center gap-3">
                  <div className="grid h-14 w-12 place-items-center rounded-xl bg-[#cd7f32]/30 border-2 border-[#cd7f32]/60 rotate-[-12deg]">
                    <Shield className="h-7 w-7 text-[#cd7f32]" />
                  </div>
                  <div className="grid h-20 w-16 place-items-center rounded-2xl bg-[#ffc800] border-b-4 border-[#d9a600] shadow-lg">
                    <Shield className="h-9 w-9 text-[#131f24]" />
                  </div>
                  <div className="grid h-14 w-12 place-items-center rounded-xl bg-slate-400/20 border-2 border-slate-400/50 rotate-[12deg]">
                    <Shield className="h-7 w-7 text-slate-300" />
                  </div>
                </div>

                {leaderboardUnlocked ? (
                  <>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Gold League Unlocked!
                    </h1>
                    <p className="text-sm text-slate-300">
                      Your XP: <strong className="text-[#ffc800]">{langXp} XP</strong> · Best Combo:{' '}
                      <strong className="text-[#58cc02]">{bestCombo}×</strong> · Combo Packs:{' '}
                      <strong className="text-[#ce82ff]">{comboPacks}</strong>
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Unlock Leaderboards!
                    </h1>
                    <p className="text-sm text-slate-400">
                      Complete {lessonsNeeded} more lesson{lessonsNeeded === 1 ? '' : 's'} to start competing
                    </p>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const nextLvl = LEARNING_LEVELS.find((l) => l.level === unlockedLevel) ?? LEARNING_LEVELS[0];
                    startLevel(nextLvl);
                  }}
                  className="rounded-xl border-2 border-b-4 border-[#3f85a7] bg-[#131f24] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-[#49c0f8] hover:bg-[#202f36]"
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
                          ? 'bg-[#202f36] border-2 border-[#49c0f8]'
                          : 'bg-[#131f24]/60 border border-[#37464f]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tech text-xs text-slate-400">{row.rank}</span>
                        <span className="font-bold text-white">{row.label}</span>
                      </div>
                      <span className="font-extrabold text-[#ffc800]">{row.xp} XP</span>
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
                  <h2 className="font-display text-xl font-extrabold text-white">Daily Quests</h2>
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
                        className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-4 flex items-center gap-4"
                      >
                        <q.icon className="h-8 w-8 shrink-0" style={{ color: q.color }} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <p className="font-bold text-white text-sm">{q.title}</p>
                          <div className="flex items-center gap-3">
                            <div className="h-4 flex-1 rounded-full bg-[#37464f] overflow-hidden relative">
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
                <div className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-4 space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#49c0f8]" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search any word in English or Indian script (Water, Hello, Book, Home...)"
                      className="w-full rounded-xl border-2 border-[#37464f] bg-[#131f24] py-2.5 pl-11 pr-4 text-sm text-white focus:border-[#49c0f8] focus:outline-none"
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
                            ? 'border-[#49c0f8] bg-[#202f36] text-[#49c0f8]'
                            : 'border-[#37464f] bg-[#131f24] text-slate-300'
                        }`}
                      >
                        {v.english_word}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {selectedWord.english_word}
                    </h2>
                    <p className="text-xs text-slate-400">{selectedWord.meaning}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavoriteWord(selectedWord.id)}
                    className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold ${
                      favorites.includes(selectedWord.id)
                        ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                        : 'border-[#37464f] bg-[#1a2b32] text-slate-300'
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
                className="flex items-center gap-1.5 text-sm font-extrabold text-white hover:text-[#49c0f8]"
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
            <div className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-4 space-y-3">
              <h3 className="font-display text-base font-extrabold text-white">
                {leaderboardUnlocked ? 'Gold League Active' : 'Unlock Leaderboards!'}
              </h3>
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#2a3942] border border-[#37464f]">
                  {leaderboardUnlocked ? (
                    <Shield className="h-6 w-6 text-[#ffc800]" />
                  ) : (
                    <Lock className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-300">
                  {leaderboardUnlocked
                    ? `Keep earning XP & 5× combo packs (${bestCombo}× best streak).`
                    : `Complete ${lessonsNeeded} more lesson${lessonsNeeded === 1 ? '' : 's'} to start competing.`}
                </p>
              </div>
            </div>

            {/* Daily Quests Card */}
            <div className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold text-white">Daily Quests</h3>
                <button
                  type="button"
                  onClick={() => setSection('quests')}
                  className="text-[11px] font-extrabold text-[#49c0f8] hover:underline"
                >
                  VIEW ALL
                </button>
              </div>
              <div className="flex items-center gap-3">
                <Zap className="h-7 w-7 text-[#ffc800] shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-bold text-white">Earn 30 XP</p>
                  <div className="flex items-center gap-2">
                    <div className="h-3.5 flex-1 rounded-full bg-[#37464f] overflow-hidden relative">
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
            <div className="rounded-2xl border-2 border-[#37464f] bg-[#1a2b32] p-4 space-y-3">
              <h3 className="font-display text-sm font-extrabold text-white">
                Unlimited Free Learning — No Limits!
              </h3>
              <button
                type="button"
                onClick={() => {
                  const nextLvl = LEARNING_LEVELS.find((l) => l.level === unlockedLevel) ?? LEARNING_LEVELS[0];
                  startLevel(nextLvl);
                }}
                className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
              >
                Start Level {unlockedLevel}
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

      {/* Guidebook Modal */}
      {guidebookLevel && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <div className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-3xl border-2 border-[#37464f] bg-[#1a2b32] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#58cc02]">
                  Unit {guidebookLevel.level} Guidebook
                </p>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {guidebookLevel.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close guidebook"
                onClick={() => setGuidebookLevel(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-300">{guidebookLevel.subtitle}</p>
            <div className="space-y-2.5">
              {getWordsForLevel(guidebookLevel).map((w) => (
                <div key={w.id} className="rounded-xl border border-[#37464f] bg-[#131f24] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-white text-sm">{w.english_word}</p>
                    <p className="text-[11px] text-slate-400">{w.meaning}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeLanguages.filter((l) => w.translations[l.code]).slice(0, 3).map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => handleSpeak(w.translations[l.code]!.native_script, l.code, `gb-${w.id}-${l.code}`)}
                        className="rounded-lg bg-[#1a2b32] border border-[#37464f] px-2.5 py-1 text-xs text-slate-200 inline-flex items-center gap-1"
                      >
                        <Volume2 className="h-3 w-3 text-[#49c0f8]" />
                        {w.translations[l.code]!.native_script} ({w.translations[l.code]!.transliteration})
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = guidebookLevel;
                setGuidebookLevel(null);
                startLevel(target);
              }}
              className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white"
            >
              Start Lesson →
            </button>
          </div>
        </div>
      )}

      {/* Contribution Modal */}
      {correctionTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#37464f] bg-[#1a2b32] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-white">Edit / Contribute Word</h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCorrectionTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {correctionTarget.word.english_word} → {LANGUAGE_MAP[correctionTarget.lang].name}
            </p>
            <input
              type="text"
              dir={LANGUAGE_MAP[correctionTarget.lang].dir ?? 'ltr'}
              value={corrNative}
              onChange={(e) => setCorrNative(e.target.value)}
              placeholder="Native script word"
              className="w-full rounded-xl border-2 border-[#37464f] bg-[#131f24] px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              value={corrTranslit}
              onChange={(e) => setCorrTranslit(e.target.value)}
              placeholder="English caption / pronunciation"
              className="w-full rounded-xl border-2 border-[#37464f] bg-[#131f24] px-3 py-2 text-sm text-white"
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
