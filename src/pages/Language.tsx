import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  SoapBubbleButton,
  SoapBubbleIconButton,
  SoapBubbleSearch,
  SoapBubbleSurface,
} from '@/components/soap-bubble';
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
import { COMPLETE_LANGUAGE_NOTES } from '@/data/languageNotes';
import { INDIAN_SCRIPT_CHARTS } from '@/data/scripts';
import {
  ALL_CURRICULUM_ENTRIES,
  getAllCatalogNotes,
  getComboMultiplier,
  getCurriculumUnit,
  getStageLessonItems,
  getUnitQuizDistractors,
  getUnitsRange,
  LESSONS_PER_STAGE,
  SENTENCE_START_UNIT,
  STAGES_PER_UNIT,
  UNITS_PER_PAGE,
  type CurriculumStage,
  type CurriculumUnit,
} from '@/data/levels';
import { useAppStore } from '@/stores/useAppStore';
import {
  LANGUAGE_MAP,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type VocabEntry,
} from '@/types';
import { playLevelWinSound, playStageWinSound, playUnitTransitionSound, prefetchLessonSpeech, preloadLevelWinSound, speakText, stopUnitTransitionSound } from '@/utils/speech';
import { VerbaTtsStudio } from '@/components/language/VerbaTtsStudio';
import { AiLanguageMatrix } from '@/components/language/AiLanguageMatrix';
import { JellyfishPet } from '@/components/language/JellyfishPet';
import { StageCompletePet, UnitGrandPet } from '@/components/language/CelebrationPets';
import { UnitTransitionShow } from '@/components/language/UnitTransitionShow';
import { DaysStreakModal } from '@/components/language/DaysStreakModal';
import {
  getLocalDayKey,
  getRollingSevenDayStrip,
  loadDayStreakState,
  recordLanguagePracticeDay,
  type DayStreakState,
} from '@/utils/streak';
import {
  ScrollFollowerPet,
  StageLessonsView,
  UnitsPathView,
  UnitStagesView,
  type StageCompletionRecord,
} from '@/components/language/StageJourneyMap';
import type { TtsLanguageCode } from '@/types/tts';

type SidebarSection = 'learn' | 'letters' | 'notes' | 'studio' | 'matrix';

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

  const location = useLocation();
  const [section, setSection] = useState<SidebarSection>('learn');
  const [showLangManager, setShowLangManager] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<CurriculumUnit | null>(null);
  const [selectedStage, setSelectedStage] = useState<CurriculumStage | null>(null);
  const [unitPage, setUnitPage] = useState(0); // 0 = Units 1-12, 1 = Units 13-24, ... ∞
  const [jumpInput, setJumpInput] = useState('10');
  const [guidebookUnit, setGuidebookUnit] = useState<CurriculumUnit | null>(null);
  const [unitTransition, setUnitTransition] = useState<{
    completedUnit: CurriculumUnit;
    nextUnit: CurriculumUnit;
    overallUnitPct: number;
  } | null>(null);
  const [dayStreak, setDayStreak] = useState<DayStreakState>(() =>
    loadDayStreakState(user?.id)
  );
  const [streakModal, setStreakModal] = useState<{
    previousStreak: number;
    newStreak: number;
  } | null>(null);
  const [guidebookTab, setGuidebookTab] = useState<'items' | 'notes'>('items');

  useEffect(() => {
    setDayStreak(loadDayStreakState(user?.id));
  }, [user?.id]);

  const weekStrip = useMemo(
    () => getRollingSevenDayStrip(dayStreak.activeDates),
    [dayStreak.activeDates]
  );
  const practicedToday = dayStreak.lastActiveDate === getLocalDayKey();
  const [selectedScript, setSelectedScript] = useState<LanguageCode>('hi');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const [notesScope, setNotesScope] = useState<'catalog' | 'active' | 'all'>('catalog');
  const [notesFilter, setNotesFilter] = useState<'all' | 'words' | 'sentences'>('all');
  const [notesSearch, setNotesSearch] = useState('');
  const [stageRecords, setStageRecords] = useState<Record<string, StageCompletionRecord>>(() => {
    try {
      const raw = localStorage.getItem('slh-unit-stage-records-v2');
      return raw ? (JSON.parse(raw) as Record<string, StageCompletionRecord>) : {};
    } catch {
      return {};
    }
  });

  const saveStageRecord = (unitNum: number, stageNum: number, nextRec: StageCompletionRecord) => {
    const key = `${unitNum}-${stageNum}`;
    setStageRecords((prev) => {
      const old = prev[key];
      const merged: StageCompletionRecord = {
        completed: true,
        correct: Math.max(old?.correct ?? 0, nextRec.correct),
        total: nextRec.total,
        scorePct: Math.max(old?.scorePct ?? 0, nextRec.scorePct),
        spokenCount: (old?.spokenCount ?? 0) + nextRec.spokenCount,
        stars: Math.max(old?.stars ?? 0, nextRec.stars),
      };
      const next = { ...prev, [key]: merged };
      try {
        localStorage.setItem('slh-unit-stage-records-v2', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  // Matrix search across all 520 non-repeating curriculum items
  const [query, setQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState<VocabEntry>(
    ALL_CURRICULUM_ENTRIES.find((v) => v.slug === 'hello') ?? ALL_CURRICULUM_ENTRIES[0]
  );

  // Contribution modal
  const [correctionTarget, setCorrectionTarget] = useState<{ word: VocabEntry; lang: LanguageCode } | null>(null);
  const [corrNative, setCorrNative] = useState('');
  const [corrTranslit, setCorrTranslit] = useState('');

  // Active Stage Runner (Stages 1-4: 10 pure Learn Lessons; Stage 5: 10 Random Unit Quiz Questions)
  const [activeLesson, setActiveLesson] = useState<{
    unit: CurriculumUnit;
    stage: CurriculumStage;
    steps: LessonStep[];
    index: number;
    correctCount: number;
    totalMcq: number;
    spokenCount: number;
    pickedId: string | null;
    feedback: null | { ok: boolean; points: number; comboPack: boolean; combo: number; correctCaption: string };
    finished: boolean;
    unitCompletedNow: boolean;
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

  const speakingTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (speakingTimerRef.current !== null) window.clearTimeout(speakingTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Reset cleanly to Language Matrix Home when user presses Footer / Nav Languages button
  useEffect(() => {
    const resetToLanguageHome = () => {
      setActiveLesson(null);
      setUnitTransition(null);
      setSelectedStage(null);
      setSelectedUnit(null);
      setGuidebookUnit(null);
      setCorrectionTarget(null);
      setShowLangManager(false);
      setSection('learn');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const onSectionHome = (e: Event) => {
      const detail = (e as CustomEvent<{ to?: string }>).detail;
      if (detail?.to === '/language') resetToLanguageHome();
    };
    window.addEventListener('slh:section-home', onSectionHome);
    return () => window.removeEventListener('slh:section-home', onSectionHome);
  }, []);

  useEffect(() => {
    const st = location.state as { resetHomeAt?: number } | null;
    if (st?.resetHomeAt) {
      setActiveLesson(null);
      setUnitTransition(null);
      setSelectedStage(null);
      setSelectedUnit(null);
      setGuidebookUnit(null);
      setCorrectionTarget(null);
      setShowLangManager(false);
      setSection('learn');
    }
  }, [location.state]);

  // Pre-warm Speech audio silently when opening a Lesson or Matrix word so pressing Speak plays at 0ms!
  useEffect(() => {
    const itemsToWarm: Array<{ text: string; lang: LanguageCode; rate?: number }> = [];
    if (activeLesson && !activeLesson.finished) {
      const current = activeLesson.steps[activeLesson.index];
      const next = activeLesson.steps[activeLesson.index + 1];
      [current, next].forEach((step) => {
        if (!step) return;
        activeLanguages.slice(0, 4).forEach((l) => {
          const tr = getTranslation(step.word, l.code);
          if (tr?.native_script) itemsToWarm.push({ text: tr.native_script, lang: l.code, rate: 0.92 });
        });
      });
    } else if (section === 'matrix' && selectedWord) {
      activeLanguages.slice(0, 4).forEach((l) => {
        const tr = getTranslation(selectedWord, l.code);
        if (tr?.native_script) itemsToWarm.push({ text: tr.native_script, lang: l.code, rate: 0.92 });
      });
    }
    if (itemsToWarm.length > 0) prefetchLessonSpeech(itemsToWarm);
    if (activeLesson && !activeLesson.finished) preloadLevelWinSound();
  }, [activeLesson?.index, activeLesson?.finished, section, selectedWord?.id]);

  const showNotice = (msg: string, durationMs = 5000) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setSpeechNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setSpeechNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  };

  const handleSpeak = (
    text: string,
    lang: LanguageCode,
    key: string,
    rate = 0.92,
    phoneticFallback?: string
  ) => {
    if (speakingTimerRef.current !== null) window.clearTimeout(speakingTimerRef.current);
    setSpeakingKey(key);
    if (activeLesson && !activeLesson.finished) {
      setActiveLesson((cur) => (cur ? { ...cur, spokenCount: cur.spokenCount + 1 } : null));
    }
    const res = speakText(
      text,
      lang,
      rate,
      phoneticFallback,
      (errMsg) => showNotice(errMsg, 5500),
      () => {
        setSpeakingKey((cur) => (cur === key ? null : cur));
      }
    );
    speakingTimerRef.current = window.setTimeout(() => {
      setSpeakingKey((cur) => (cur === key ? null : cur));
      speakingTimerRef.current = null;
    }, 3200);
    if (res.message) {
      showNotice(res.message, 4500);
    }
  };

  const startStageSession = (unit: CurriculumUnit, stage: CurriculumStage, startLessonIndex = 0) => {
    const tenItems = getStageLessonItems(unit, stage.stageNumber);
    const quizLang: LanguageCode = activeLangCodes.find((c) => c !== 'en') ?? 'hi';
    const steps: LessonStep[] = [];

    if (stage.isQuizStage) {
      // STAGE 5 ONLY: 10 Random Topic Quiz Questions across that Unit's 40 unique items!
      tenItems.forEach(({ item: word, isSentence }) => {
        const distractors = getUnitQuizDistractors(unit, word, quizLang, (w, c) => Boolean(getTranslation(w, c)));
        const targetLang = getTranslation(word, quizLang) ? quizLang : 'en';
        const options = [word, ...distractors].sort((a, b) => a.slug.localeCompare(b.slug));
        steps.push({ kind: 'mcq', word, isSentence, targetLang, options });
      });
    } else {
      // STAGES 1–4 ONLY: 10 Pure Learn Lessons — ZERO Quiz Questions inside!
      tenItems.forEach(({ item: word, isSentence, literalOrder, grammarTip }) => {
        steps.push({ kind: 'learn', word, isSentence, literalOrder, grammarTip });
      });
    }

    const clampedStart = stage.isQuizStage
      ? 0
      : Math.max(0, Math.min(LESSONS_PER_STAGE - 1, startLessonIndex));

    setActiveLesson({
      unit,
      stage,
      steps,
      index: clampedStart,
      correctCount: 0,
      totalMcq: stage.isQuizStage ? steps.length : 0,
      spokenCount: 0,
      pickedId: null,
      feedback: null,
      finished: false,
      unitCompletedNow: false,
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openUnitOrNextStage = (unitNum: number) => {
    const unit = getCurriculumUnit(unitNum);
    setSection('learn');
    setSelectedUnit(unit);
    setSelectedStage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeUnitNumber = useMemo(() => {
    for (let u = 1; u <= 200; u++) {
      const unitObj = getCurriculumUnit(u);
      if (unitObj.stages.some((s) => !stageRecords[s.stageKey]?.completed)) {
        return u;
      }
    }
    return Math.max(1, unlockedLevel);
  }, [stageRecords, unlockedLevel]);

  const pageStart = unitPage * UNITS_PER_PAGE + 1;
  const pageEnd = (unitPage + 1) * UNITS_PER_PAGE;
  const visibleUnits = useMemo(() => getUnitsRange(pageStart, pageEnd), [pageStart, pageEnd]);

  const jumpToUnit = (unitNum: number) => {
    const safe = Number.isFinite(unitNum) ? Math.max(1, Math.floor(unitNum)) : 1;
    setSection('learn');
    setSelectedUnit(null);
    setSelectedStage(null);
    setUnitPage(Math.floor((safe - 1) / UNITS_PER_PAGE));
    setJumpInput(String(safe));
    window.setTimeout(() => {
      const targetEl = document.querySelector(`[data-unit-card="${safe}"]`) as HTMLElement | null;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 90);
  };

  // Lazy: only index 60 levels × 10 stages when user actually opens ALL NOTES tab
  const catalogNotes = useMemo(
    () => (section === 'notes' ? getAllCatalogNotes() : []),
    [section]
  );

  const filteredCatalogNotes = useMemo(() => {
    const q = notesSearch.trim().toLowerCase();
    return catalogNotes.filter((entry) => {
      if (notesFilter === 'words' && entry.isSentence) return false;
      if (notesFilter === 'sentences' && !entry.isSentence) return false;
      if (!q) return true;
      const levelText = `level ${entry.primaryLevel} lv ${entry.primaryLevel} stage ${entry.primaryStages.join(' ')}`;
      if (levelText.includes(q)) return true;
      if (entry.item.english_word.toLowerCase().includes(q)) return true;
      if (entry.item.meaning.toLowerCase().includes(q)) return true;
      return activeLanguages.some((l) => {
        const tr = getTranslation(entry.item, l.code);
        return (
          tr &&
          (tr.native_script.toLowerCase().includes(q) ||
            tr.transliteration.toLowerCase().includes(q))
        );
      });
    });
  }, [catalogNotes, notesFilter, notesSearch, activeLanguages, vocabCorrections]);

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
    if (!q) return ALL_CURRICULUM_ENTRIES.slice(0, 12);
    return ALL_CURRICULUM_ENTRIES.filter(
      (v) =>
        v.english_word.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        Object.values(v.translations).some(
          (tr) =>
            tr &&
            (tr.native_script.toLowerCase().includes(q) || tr.transliteration.toLowerCase().includes(q))
        )
    ).slice(0, 24);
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
          <SoapBubbleSurface
            key={lang.code}
            radius={18}
            interactive={0.25}
            className="p-4 flex flex-col justify-between gap-2.5"
          >
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: lang.accent }}>
                {lang.name}
              </span>
              <SoapBubbleIconButton
                aria-label={`Edit ${lang.name} translation`}
                title="Edit translation"
                onClick={() => {
                  setCorrectionTarget({ word, lang: lang.code });
                  setCorrNative(tr?.native_script ?? '');
                  setCorrTranslit(tr?.transliteration ?? '');
                }}
                className="h-7 w-7 text-slate-400 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </SoapBubbleIconButton>
            </div>

            {tr ? (
              <div className="relative z-10 space-y-2.5">
                <p dir={lang.dir ?? 'ltr'} className="text-3xl font-bold leading-snug break-words">
                  {tr.native_script}
                </p>
                {/* English Caption below every word */}
                <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider lm-muted">English Caption</p>
                  <p className="text-sm font-bold text-[#0284c7] dark:text-[#49c0f8]">{tr.transliteration}</p>
                  <p className="text-[11px] lm-muted">{word.english_word}</p>
                </div>
                {/* Voice Assistant below every word */}
                <div className="flex items-center gap-2 pt-0.5">
                  <SoapBubbleButton
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.92, tr.transliteration)}
                    className={`flex-1 h-9 px-3 text-xs font-bold ${
                      isSpeaking ? 'text-emerald-300' : 'text-[var(--fg-primary)]'
                    }`}
                  >
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse text-emerald-400' : ''}`} style={!isSpeaking ? { color: lang.accent } : undefined} />
                      {isSpeaking ? 'Speaking...' : 'Speak'}
                    </span>
                  </SoapBubbleButton>
                  <SoapBubbleIconButton
                    aria-label={`Slow pronunciation in ${lang.name}`}
                    title="Slow pronunciation"
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.62, tr.transliteration)}
                    className="h-9 w-9 text-emerald-400"
                  >
                    <Turtle className="h-4 w-4" />
                  </SoapBubbleIconButton>
                </div>
              </div>
            ) : (
              <div className="relative z-10 rounded-xl border border-dashed border-[var(--lm-border)] p-4 text-center">
                <p className="text-xs lm-muted">No {lang.name} word yet</p>
                <SoapBubbleButton
                  onClick={() => {
                    setCorrectionTarget({ word, lang: lang.code });
                    setCorrNative('');
                    setCorrTranslit('');
                  }}
                  className="mt-2 h-8 px-3 text-xs font-bold text-[#0284c7] dark:text-[#49c0f8]"
                >
                  <span className="inline-flex items-center gap-1">
                    <Plus className="h-3.5 w-3.5" /> Add
                  </span>
                </SoapBubbleButton>
              </div>
            )}
          </SoapBubbleSurface>
        );
      })}
    </div>
  );

  /* -------------------- ACTIVE STAGE LESSON OR STAGE-5 TOPIC QUIZ RUNNER -------------------- */
  if (activeLesson) {
    const {
      unit,
      stage,
      steps,
      index,
      correctCount,
      totalMcq,
      spokenCount,
      pickedId,
      feedback,
      finished,
      unitCompletedNow,
    } = activeLesson;
    const step = steps[index];
    const pct = Math.round(((index + (finished ? 1 : 0)) / Math.max(1, steps.length)) * 100);
    const scorePct = totalMcq > 0 ? Math.round((correctCount / totalMcq) * 100) : 100;
    const nextStage = unit.stages.find((s) => s.stageNumber === stage.stageNumber + 1) ?? null;
    const nextUnit = getCurriculumUnit(unit.unit + 1);

    if (finished) {
      const stars = scorePct >= 95 ? 3 : scorePct >= 75 ? 2 : 1;
      const unitClearedPcts = unit.stages.map((s) => {
        if (s.stageNumber === stage.stageNumber) return scorePct;
        return stageRecords[s.stageKey]?.scorePct ?? 100;
      });
      const overallUnitPct = Math.round(
        unitClearedPcts.reduce((acc, v) => acc + v, 0) / Math.max(1, unitClearedPcts.length)
      );

      return (
        <AppShell fullBleed>
          <div className="min-h-dvh theme-language pt-24 pb-16 px-4 grid place-items-center">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-lg rounded-3xl border border-white/15 bg-white/[0.04] backdrop-blur-md p-6 sm:p-8 text-center space-y-5 shadow-2xl"
            >
              {unitCompletedNow ? (
                <UnitGrandPet
                  unitNumber={unit.unit}
                  unitTopic={unit.topic}
                  overallUnitPct={overallUnitPct}
                  stagesCleared={STAGES_PER_UNIT}
                  onReplaySound={playLevelWinSound}
                />
              ) : (
                <StageCompletePet
                  unitNumber={unit.unit}
                  stageNumber={stage.stageNumber}
                  isQuizStage={stage.isQuizStage}
                  correctAnswers={correctCount}
                  totalQuestions={Math.max(1, totalMcq)}
                  spokenCount={spokenCount}
                  scorePct={scorePct}
                  onReplaySound={playStageWinSound}
                />
              )}

              <div className="flex justify-center gap-2">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-8 w-8 ${s <= stars ? 'fill-[#ffc800] text-[#ffc800]' : 'text-white/20'}`}
                  />
                ))}
              </div>

              {/* Duolingo-video inspired metric pills */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border-2 border-[#ffc800]/65 bg-black/25 p-3">
                  <p className="text-[10px] font-bold uppercase text-[#ffc800]">Total XP</p>
                  <p className="text-xl font-extrabold text-white">{langXp}</p>
                </div>
                <div className="rounded-2xl border-2 border-[#1cb0f6]/65 bg-black/25 p-3">
                  <p className="text-[10px] font-bold uppercase text-[#1cb0f6]">
                    {stage.isQuizStage ? 'Quiz Score' : 'Spoken'}
                  </p>
                  <p className="text-xl font-extrabold text-white">
                    {stage.isQuizStage ? `${correctCount}/${totalMcq}` : `${spokenCount}×`}
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#58cc02]/65 bg-black/25 p-3">
                  <p className="text-[10px] font-bold uppercase text-[#58cc02]">
                    {unitCompletedNow ? 'Unit Avg' : 'Accuracy'}
                  </p>
                  <p className="text-xl font-extrabold text-white">
                    {unitCompletedNow ? `${overallUnitPct}%` : `${scorePct}%`}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveLesson(null);
                    setSelectedUnit(unit);
                    setSelectedStage(null);
                  }}
                  className="flex-1 rounded-2xl border border-white/25 bg-white/[0.04] py-3 text-xs font-extrabold uppercase tracking-wider text-sky-300 hover:bg-white/[0.08]"
                >
                  Back to Unit Stages
                </button>
                {unitCompletedNow && nextUnit ? (
                  <button
                    type="button"
                    onClick={() => {
                      playUnitTransitionSound();
                      setActiveLesson(null);
                      setUnitTransition({
                        completedUnit: unit,
                        nextUnit,
                        overallUnitPct,
                      });
                    }}
                    className="flex-1 rounded-2xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
                  >
                    Claim XP · Open Unit {nextUnit.unit} →
                  </button>
                ) : nextStage ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUnit(unit);
                      setSelectedStage(nextStage);
                      startStageSession(unit, nextStage, 0);
                    }}
                    className="flex-1 rounded-2xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:brightness-105"
                  >
                    Claim XP · Stage {nextStage.stageNumber} →
                  </button>
                ) : null}
              </div>
            </motion.div>
          </div>
          <AnimatePresence>
            {streakModal && (
              <DaysStreakModal
                previousStreak={streakModal.previousStreak}
                newStreak={streakModal.newStreak}
                weekStrip={weekStrip}
                onContinue={() => setStreakModal(null)}
              />
            )}
          </AnimatePresence>
        </AppShell>
      );
    }

    const advanceStep = () => {
      if (index + 1 >= steps.length) {
        const finalScorePct = totalMcq > 0 ? Math.round((correctCount / totalMcq) * 100) : 100;
        const earnedStars = finalScorePct >= 95 ? 3 : finalScorePct >= 75 ? 2 : 1;
        saveStageRecord(unit.unit, stage.stageNumber, {
          completed: true,
          correct: stage.isQuizStage ? correctCount : steps.length,
          total: steps.length,
          scorePct: finalScorePct,
          spokenCount,
          stars: earnedStars,
        });

        const streakRes = recordLanguagePracticeDay(user?.id);
        setDayStreak(streakRes.state);
        if (streakRes.extendedToday) {
          setStreakModal({
            previousStreak: streakRes.previousStreak,
            newStreak: streakRes.newStreak,
          });
        }

        const allFiveCleared = unit.stages.every(
          (s) => s.stageNumber === stage.stageNumber || Boolean(stageRecords[s.stageKey]?.completed)
        );

        completeLearningLevel(unit.unit, finalScorePct, stage.isQuizStage ? unit.xpBonus : 25);
        if (allFiveCleared) {
          playLevelWinSound();
        } else {
          playStageWinSound();
        }
        if (stage.isQuizStage) {
          recordQuizResult({
            quiz_type: 'daily_test',
            score: correctCount,
            total_questions: Math.max(1, totalMcq),
          });
        }
        setActiveLesson((cur) =>
          cur ? { ...cur, finished: true, unitCompletedNow: allFiveCleared } : null
        );
      } else {
        setActiveLesson((cur) =>
          cur ? { ...cur, index: cur.index + 1, pickedId: null, feedback: null } : null
        );
      }
    };

    return (
      <AppShell fullBleed>
        <div className="min-h-dvh theme-language pt-22 pb-28 px-4 relative">
          {/* Scroll-responsive Colored Pet Circle glides smoothly when scrolling lessons */}
          <ScrollFollowerPet
            palette={unit.petPalette}
            mood={feedback?.ok ? 'ecstatic' : unit.petExpression}
            motionStyle={unit.petMotion}
            label={`Lesson ${index + 1}`}
          />
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Top 10-Lesson Progress Road */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveLesson(null)}
                aria-label="Close lesson"
                className="rounded-full border border-white/20 bg-white/[0.05] p-2 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-white/80">
                    Unit {unit.unit}: {unit.topic} · Stage {stage.stageNumber} ·{' '}
                    {stage.isQuizStage ? 'Quiz' : 'Lesson'} {index + 1} / {steps.length}
                  </span>
                  <span className="text-emerald-400">{pct}%</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: LESSONS_PER_STAGE }).map((_, sIdx) => (
                    <div
                      key={sIdx}
                      className={`h-2.5 rounded-full transition-all duration-300 ${
                        sIdx < index
                          ? 'bg-emerald-400'
                          : sIdx === index
                          ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
              {stage.isQuizStage && (
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#ff9600]">
                  <Flame className="h-5 w-5" /> {currentCombo}×
                </div>
              )}
              <div className="shrink-0">
                <div
                  className="grid h-14 w-14 place-items-center rounded-full border-2 shadow-lg"
                  style={{
                    background: `radial-gradient(circle at 32% 28%, ${unit.petPalette.bellTop}55, ${unit.petPalette.bellBottom}35 70%, rgba(7,12,20,0.85))`,
                    borderColor: unit.petPalette.accent,
                  }}
                >
                  <JellyfishPet
                    asDiv
                    mood={feedback?.ok ? 'happy' : unit.petExpression}
                    palette={unit.petPalette}
                    motionStyle={unit.petMotion}
                    size="xs"
                    caption=""
                  />
                </div>
              </div>
            </div>

            {step.kind === 'learn' ? (
              <div className="space-y-5">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
                      step.isSentence ? 'text-[#49c0f8]' : 'text-[#ce82ff]'
                    }`}
                  >
                    {step.isSentence && <MessageSquareText className="h-3.5 w-3.5" />}
                    {step.isSentence ? 'Beginner Sentence' : 'Topic Word'} · Unit {unit.unit} · Stage {stage.stageNumber} · Lesson {index + 1}/{LESSONS_PER_STAGE}
                  </span>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
                    {step.word.english_word}
                  </h2>
                  <p className="text-sm text-white/75">{step.word.meaning}</p>
                  {step.isSentence && (step.literalOrder || step.grammarTip) && (
                    <div className="mt-3 rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 space-y-1">
                      {step.literalOrder && (
                        <p className="text-xs font-bold text-white">
                          <span className="text-[#49c0f8]">Word order note:</span>{' '}
                          {step.literalOrder}
                        </p>
                      )}
                      {step.grammarTip && (
                        <p className="text-xs text-white/75">Tip: {step.grammarTip}</p>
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
                  {index + 1 >= steps.length
                    ? `Complete Stage ${stage.stageNumber} (10/10) →`
                    : `Got It — Next Lesson (${index + 2}/${LESSONS_PER_STAGE}) →`}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      Stage 5 Topic Quiz · Question {index + 1} / {steps.length}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      Select &ldquo;{step.word.english_word}&rdquo; in {LANGUAGE_MAP[step.targetLang].name}
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#ff9600]/20 border border-[#ff9600]/45 px-3 py-1 text-xs font-extrabold text-[#ffc800]">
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
                              : 'border-white/10 opacity-55'
                            : 'border-white/15 bg-white/[0.04] hover:border-[#49c0f8]'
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
                            onClick={() => handleSpeak(tr.native_script, step.targetLang, `q-${opt.id}`, 0.9, tr.transliteration)}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.05] px-3 py-1 text-[11px] font-bold text-white hover:border-white/40"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-sky-400" /> Listen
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
                            <>Not quite — keep learning!</>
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
                        {index + 1 >= steps.length ? 'Finish Unit Quiz' : 'Continue'}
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
    { id: 'learn', label: 'ROAD (∞)', icon: Home, color: '#ff9600' },
    { id: 'matrix', label: 'MATRIX', icon: Globe2, color: '#58cc02' },
    { id: 'letters', label: 'LETTERS', icon: BookOpen, color: '#49c0f8' },
    { id: 'notes', label: 'ALL NOTES', icon: FileText, color: '#10b981' },
    { id: 'studio', label: 'VOICE STUDIO', icon: Volume2, color: '#22d3ee' },
  ];

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh theme-language pt-20 pb-24 md:pb-8 lg:pl-[240px]">
        <div
          className={`mx-auto max-w-[1320px] grid grid-cols-1 gap-6 px-3 sm:px-6 ${
            section === 'learn' ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : 'lg:grid-cols-1'
          }`}
        >
          {/* LEFT SIDEBAR — Fixed Full-Height Navy Night-Landscape Panel */}
          <aside className="slh-navy-sidebar slh-navy-sidebar-fixed flex lg:flex-col gap-1.5 overflow-x-auto rounded-3xl border lm-card p-3 lg:p-4">
            <div className="slh-sidebar-header hidden lg:block px-2 pb-3 pt-1 border-b border-[var(--lm-border)] mb-1">
              <p className="slh-sidebar-title font-display text-2xl font-extrabold tracking-tight">
                life <span className="text-emerald-400">lingvo</span>
              </p>
              <p className="slh-sidebar-subtitle text-[10px] font-bold uppercase tracking-widest lm-muted">
                ∞ Units · 5 Stages · 10 Lessons
              </p>
            </div>

            {SIDEBAR_ITEMS.map(({ id, label, icon: Icon, color }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  className={`slh-sidebar-item shrink-0 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-extrabold tracking-wider transition border-2 ${
                    active
                      ? 'slh-sidebar-active lm-card-active border-[#1cb0f6] dark:border-[#3f85a7]'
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
              className="slh-sidebar-footer shrink-0 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-extrabold tracking-wider text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-[#1a2b32] border-2 border-transparent"
            >
              <User className="h-5 w-5 shrink-0 text-[#9333ea] dark:text-[#ce82ff]" />
              <span>PROFILE</span>
            </Link>
          </aside>

          {/* CENTER MAIN COLUMN */}
          <div key={section} className="slh-section-enter min-w-0 space-y-6">
            {speechNotice && (
              <div className="rounded-xl border-2 border-[#ff9600]/50 bg-[#ff9600]/12 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-[#ffc800]">
                {speechNotice}
              </div>
            )}

            {/* ---------- 1A. DRILL-DOWN STAGE -> 10 LESSONS VIEW ---------- */}
            {section === 'learn' && selectedUnit && selectedStage && (() => {
              const previewLang = activeLanguages.find((l) => l.code !== 'en') ?? activeLanguages[0];
              return (
                <StageLessonsView
                  unit={selectedUnit}
                  stage={selectedStage}
                  stageRecord={stageRecords[selectedStage.stageKey]}
                  previewLang={previewLang}
                  speakingKey={speakingKey}
                  getTranslation={getTranslation}
                  onSpeak={handleSpeak}
                  onBackToStages={() => setSelectedStage(null)}
                  onBackToUnits={() => {
                    setSelectedStage(null);
                    setSelectedUnit(null);
                  }}
                  onStartStageLesson={(startLessonIdx) =>
                    startStageSession(selectedUnit, selectedStage, startLessonIdx)
                  }
                />
              );
            })()}

            {/* ---------- 1B. DRILL-DOWN UNIT -> 5 STAGES VIEW ---------- */}
            {section === 'learn' && selectedUnit && !selectedStage && (
              <UnitStagesView
                unit={selectedUnit}
                stageRecords={stageRecords}
                onBackToUnits={() => setSelectedUnit(null)}
                onSelectUnit={(nextNum) => {
                  const dest = getCurriculumUnit(nextNum);
                  const allCleared = selectedUnit.stages.every(
                    (s) => Boolean(stageRecords[s.stageKey]?.completed)
                  );
                  if (allCleared && nextNum === selectedUnit.unit + 1) {
                    const completedRecs = selectedUnit.stages
                      .map((s) => stageRecords[s.stageKey])
                      .filter((r): r is StageCompletionRecord => Boolean(r?.completed));
                    const avgPct = completedRecs.length
                      ? Math.round(
                          completedRecs.reduce((a, r) => a + r.scorePct, 0) / completedRecs.length
                        )
                      : 100;
                    playUnitTransitionSound();
                    setUnitTransition({
                      completedUnit: selectedUnit,
                      nextUnit: dest,
                      overallUnitPct: avgPct,
                    });
                    return;
                  }
                  setSelectedUnit(dest);
                }}
                onSelectStage={(stage) => {
                  setSelectedStage(stage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenNotes={(unitObj) => {
                  setGuidebookTab('items');
                  setGuidebookUnit(unitObj);
                }}
              />
            )}

            {/* ---------- 1C. UNLIMITED UNITS HOME ROAD: PETS INSIDE COLORED CIRCLES ---------- */}
            {section === 'learn' && !selectedUnit && (
              <UnitsPathView
                visibleUnits={visibleUnits}
                pageStart={pageStart}
                pageEnd={pageEnd}
                unitPage={unitPage}
                activeUnitNumber={activeUnitNumber}
                stageRecords={stageRecords}
                activeLanguagesCount={activeLanguages.length}
                jumpInput={jumpInput}
                setJumpInput={setJumpInput}
                setUnitPage={setUnitPage}
                onJumpToUnit={jumpToUnit}
                onSelectUnit={(unitObj) => {
                  setSelectedUnit(unitObj);
                  setSelectedStage(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenNotes={(unitObj) => {
                  setGuidebookTab('items');
                  setGuidebookUnit(unitObj);
                }}
                onExploreMatrix={() => setSection('matrix')}
              />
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
                          onClick={() => handleSpeak(lt.glyph, selectedScript, k, 0.8, lt.caption)}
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
                          onClick={() => handleSpeak(lt.glyph, selectedScript, k, 0.8, lt.caption)}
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
                <div className="rounded-3xl border lm-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                        Complete Notes · All {activeLanguages.length} Chosen Languages + Level &amp; Stage Map
                      </p>
                      <h1 className="font-display text-2xl font-extrabold">
                        {notesScope === 'catalog'
                          ? `Words & Sentences (${filteredCatalogNotes.length})`
                          : `Grammar Handbook (${notesScope === 'all' ? '23' : activeLanguages.length} Languages)`}
                      </h1>
                    </div>
                    <div className="inline-flex flex-wrap rounded-full border lm-card-alt p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setNotesScope('catalog')}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          notesScope === 'catalog' ? 'bg-emerald-500 text-white' : 'lm-muted'
                        }`}
                      >
                        All Words &amp; Sentences
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesScope('active')}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          notesScope === 'active' ? 'bg-[#1cb0f6] text-white' : 'lm-muted'
                        }`}
                      >
                        Grammar ({activeLanguages.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesScope('all')}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          notesScope === 'all' ? 'bg-purple-500 text-white' : 'lm-muted'
                        }`}
                      >
                        All 23
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 lm-muted" />
                      <input
                        type="search"
                        value={notesSearch}
                        onChange={(e) => setNotesSearch(e.target.value)}
                        placeholder={
                          notesScope === 'catalog'
                            ? 'Search word, sentence, script, caption, or level (e.g. Level 20, Water)...'
                            : 'Filter notes by language, script, or family...'
                        }
                        className="w-full rounded-full border lm-card-alt py-2 pl-10 pr-4 text-xs focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    {notesScope === 'catalog' && (
                      <div className="inline-flex rounded-full border lm-card-alt p-1 gap-1">
                        {[
                          { id: 'all', label: `All (${catalogNotes.length})` },
                          { id: 'words', label: `Words (${catalogNotes.filter((n) => !n.isSentence).length})` },
                          { id: 'sentences', label: `Sentences (${catalogNotes.filter((n) => n.isSentence).length})` },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setNotesFilter(f.id as 'all' | 'words' | 'sentences')}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              notesFilter === f.id ? 'bg-white/15 text-[var(--lm-text)]' : 'lm-muted'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* ALL WORDS & SENTENCES IN ALL 6 CHOSEN LANGUAGES WITH LEVEL & STAGE */}
                {notesScope === 'catalog' ? (
                  <div className="space-y-4">
                    {filteredCatalogNotes.map((entry) => (
                      <article
                        key={entry.item.id}
                        className="rounded-3xl border lm-card p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap mb-1">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                                  entry.isSentence
                                    ? 'bg-sky-500/20 text-sky-400'
                                    : 'bg-purple-500/20 text-purple-300'
                                }`}
                              >
                                {entry.isSentence ? 'Sentence' : 'Word'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const u = getCurriculumUnit(entry.primaryLevel);
                                  const st = u.stages[(entry.primaryStages[0] ?? 1) - 1] ?? u.stages[0];
                                  setSelectedUnit(u);
                                  setSelectedStage(st);
                                  startStageSession(u, st, 0);
                                }}
                                title="Open this exact Unit & Stage"
                                className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                              >
                                Unit {entry.primaryLevel} · Stage {entry.primaryStages.join(', ')}
                              </button>
                              {entry.additionalLevels.map((extra) => (
                                <span
                                  key={`${entry.item.id}-${extra.level}`}
                                  className="rounded-full border lm-card-alt px-2 py-0.5 font-mono-tech text-[9px] lm-muted"
                                >
                                  Also Lv {extra.level} · Stg {extra.stages.join(', ')}
                                </span>
                              ))}
                            </div>
                            <h2 className="font-sans text-base sm:text-lg font-extrabold">
                              {entry.item.english_word}
                            </h2>
                            <p className="text-xs lm-muted">{entry.item.meaning}</p>
                            {entry.literalOrder && (
                              <p className="mt-1 text-[11px] text-sky-400">
                                <strong>Word order:</strong> {entry.literalOrder}
                                {entry.grammarTip ? ` · ${entry.grammarTip}` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* All 6 Chosen Languages Grid */}
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {activeLanguages.map((lang) => {
                            const tr = getTranslation(entry.item, lang.code);
                            const spKey = `cat-${entry.item.id}-${lang.code}`;
                            return (
                              <div
                                key={lang.code}
                                className="rounded-2xl border lm-card-alt p-3 flex flex-col justify-between gap-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="text-[10px] font-extrabold uppercase tracking-wider"
                                    style={{ color: lang.accent }}
                                  >
                                    {lang.name} ({lang.nativeName})
                                  </span>
                                  <button
                                    type="button"
                                    title={`Edit ${lang.name} translation`}
                                    onClick={() => {
                                      setCorrectionTarget({ word: entry.item, lang: lang.code });
                                      setCorrNative(tr?.native_script ?? '');
                                      setCorrTranslit(tr?.transliteration ?? '');
                                    }}
                                    className="rounded p-0.5 lm-muted hover:text-white"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                  </button>
                                </div>

                                {tr ? (
                                  <>
                                    <p dir={lang.dir ?? 'ltr'} className="text-lg font-bold leading-snug break-words">
                                      {tr.native_script}
                                    </p>
                                    <p className="text-[11px] font-semibold text-sky-400">
                                      {tr.transliteration}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSpeak(tr.native_script, lang.code, spKey, 0.9, tr.transliteration)
                                      }
                                      className={`mt-0.5 inline-flex items-center justify-center gap-1 rounded-full border lm-pill py-1 text-[10px] font-bold ${
                                        speakingKey === spKey ? 'border-emerald-400 text-emerald-300' : ''
                                      }`}
                                    >
                                      <Volume2 className="h-3 w-3" style={{ color: lang.accent }} />
                                      {speakingKey === spKey ? 'Speaking...' : 'Speak'}
                                    </button>
                                  </>
                                ) : (
                                  <div className="py-2 text-center">
                                    <p className="text-[10px] lm-muted">Not added yet</p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCorrectionTarget({ word: entry.item, lang: lang.code });
                                        setCorrNative('');
                                        setCorrTranslit('');
                                      }}
                                      className="mt-1 text-[10px] font-bold text-sky-400 hover:underline"
                                    >
                                      + Add translation
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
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
                                handleSpeak(
                                  note.starterExample.native,
                                  lang.code,
                                  `note-${lang.code}`,
                                  0.85,
                                  note.starterExample.transliteration
                                )
                              }
                              className="mt-1 inline-flex items-center gap-1.5 rounded-full lm-pill border px-3.5 py-1.5 text-[11px] font-bold hover:border-white/25"
                            >
                              <Volume2 className="h-3.5 w-3.5" style={{ color: lang.accent }} /> Speak Example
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
                )}
              </div>
            )}

            {/* ---------- 5. VERBA-STYLE VOICE STUDIO ---------- */}
            {section === 'studio' && (
              <VerbaTtsStudio
                initialLanguage={
                  (['en', 'hi', 'kn', 'ta', 'te', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as'].includes(
                    activeLangCodes.find((c) => c !== 'en') ?? 'kn'
                  )
                    ? (activeLangCodes.find((c) => c !== 'en') ?? 'kn')
                    : 'kn') as TtsLanguageCode
                }
              />
            )}

            {/* ---------- 6. UNIFIED AI LANGUAGE MATRIX (20 Languages + Existing 6-Lang Cards) ---------- */}
            {section === 'matrix' && (
              <AiLanguageMatrix
                onRewardXp={() => recordLanguageAnswer(true)}
                simultaneousSlot={
                  <div className="space-y-5">
                    <SoapBubbleSurface radius={18} className="p-4 space-y-3">
                      <div className="relative z-10 flex items-center gap-2">
                        <SoapBubbleSearch
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Search any word in English or Indian script (Water, Hello, Book, Home...)"
                          aria-label="Search vocabulary word"
                          className="w-full"
                        />
                        {query && (
                          <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="relative z-10 flex flex-wrap gap-1.5">
                        {suggestions.length === 0 ? (
                          <p className="text-xs lm-muted">
                            No words match “{query}”.{' '}
                            <button
                              type="button"
                              onClick={() => setQuery('')}
                              className="text-cyan-300 hover:underline font-semibold"
                            >
                              Show all words
                            </button>
                          </p>
                        ) : (
                          suggestions.map((v) => (
                            <SoapBubbleButton
                              key={v.id}
                              onClick={() => setSelectedWord(v)}
                              className={`h-7 px-3 text-xs font-semibold ${
                                selectedWord.id === v.id
                                  ? 'text-cyan-300'
                                  : 'text-slate-300'
                              }`}
                            >
                              {v.english_word}
                            </SoapBubbleButton>
                          ))
                        )}
                      </div>
                    </SoapBubbleSurface>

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
                }
              />
            )}
          </div>

          {/* RIGHT STICKY STATUS RAIL — Visible only in ROAD (learn) session */}
          {section === 'learn' && (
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
              <button
                type="button"
                onClick={() =>
                  setStreakModal({
                    previousStreak: Math.max(0, dayStreak.currentStreak - 1),
                    newStreak: dayStreak.currentStreak,
                  })
                }
                title="View Days Streak"
                className="flex items-center gap-1 text-sm font-extrabold text-[#ff4757] hover:brightness-110"
              >
                <Flame className="h-4 w-4" /> {dayStreak.currentStreak}
              </button>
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

            {/* Days Streak Card — Transparent over live cursor background */}
            <div
              data-transparent-card="streak"
              className="rounded-2xl border border-white/15 bg-transparent p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl border border-rose-400/40 bg-transparent text-[#ff4757]">
                    <Flame className="h-4 w-4 fill-[#ff4757]" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-white leading-none">
                      {dayStreak.currentStreak} Day Streak
                    </h3>
                    <p className="mt-0.5 text-[10px] font-semibold text-white/65">
                      Best: {dayStreak.longestStreak}d · {practicedToday ? 'Logged today ✓' : 'Complete a stage today'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setStreakModal({
                      previousStreak: Math.max(0, dayStreak.currentStreak - 1),
                      newStreak: dayStreak.currentStreak,
                    })
                  }
                  className="rounded-full border border-rose-400/45 bg-transparent px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-300 hover:bg-rose-500/15"
                >
                  Open
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {weekStrip.map((slot) => (
                  <div key={slot.dateKey} className="flex flex-col items-center gap-1">
                    <span className={`text-[9px] font-bold ${slot.isToday ? 'text-white' : 'text-white/55'}`}>
                      {slot.label}
                    </span>
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold ${
                        slot.completed
                          ? 'border-rose-400 bg-gradient-to-br from-[#ff6ec7] to-[#ff3b5c] text-white'
                          : slot.isToday
                          ? 'border-rose-400/60 bg-transparent text-rose-300'
                          : 'border-white/15 bg-transparent text-white/30'
                      }`}
                    >
                      {slot.completed ? <Check className="h-3 w-3 stroke-[3]" /> : '·'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Unlock Leaderboards Card — Transparent over live cursor background */}
            <div data-transparent-card="leaderboard" className="rounded-2xl border border-white/15 bg-transparent p-4 space-y-3">
              <h3 className="font-display text-base font-extrabold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {leaderboardUnlocked ? 'Gold League Active' : 'Unlock Leaderboards!'}
              </h3>
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/20 bg-transparent">
                  {leaderboardUnlocked ? (
                    <Shield className="h-6 w-6 text-[#ffc800]" />
                  ) : (
                    <Lock className="h-6 w-6 text-white/70" />
                  )}
                </div>
                <p className="text-xs leading-relaxed text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  {leaderboardUnlocked
                    ? `Keep earning XP & 5× combo packs (${bestCombo}× best streak).`
                    : `Complete ${lessonsNeeded} more lesson${lessonsNeeded === 1 ? '' : 's'} to start competing.`}
                </p>
              </div>
            </div>

            {/* Structured Non-Repeating Curriculum — Transparent over live cursor background */}
            <div data-transparent-card="curriculum" className="rounded-2xl border border-white/15 bg-transparent p-4 space-y-3">
              <h3 className="font-display text-sm font-extrabold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                Structured Non-Repeating Curriculum
              </h3>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => openUnitOrNextStage(activeUnitNumber)}
                  className="w-full h-11 rounded-2xl border border-emerald-400/55 bg-transparent px-4 text-xs font-extrabold uppercase tracking-wider text-emerald-300 transition hover:bg-emerald-500/15 hover:border-emerald-300"
                >
                  Open Unit {activeUnitNumber} / ∞
                </button>
                <button
                  type="button"
                  onClick={() => openUnitOrNextStage(SENTENCE_START_UNIT)}
                  className="w-full h-11 rounded-2xl border border-sky-400/55 bg-transparent px-4 text-xs font-extrabold uppercase tracking-wider text-sky-300 transition hover:bg-sky-500/15 hover:border-sky-300"
                >
                  Unit {SENTENCE_START_UNIT} Beginner Sentences
                </button>
                <button
                  type="button"
                  onClick={() => setShowLangManager((v) => !v)}
                  className="w-full h-11 rounded-2xl border border-cyan-400/45 bg-transparent px-4 text-xs font-extrabold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-500/15 hover:border-cyan-300"
                >
                  Choose Languages ({activeLanguages.length}/6)
                </button>
              </div>
            </div>
          </aside>
          )}
        </div>
      </div>

      {/* Always-Visible Choose Languages Modal (works from ANY scroll position!) */}
      {showLangManager && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onClick={() => setShowLangManager(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-3xl border border-sky-400/50 lm-card p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold">
                  Choose up to {MAX_ACTIVE_LANGUAGES} Indian Languages
                </h2>
                <p className="text-xs lm-muted">
                  Select from all 22 official Indian languages + English (learn up to 6 together).
                </p>
              </div>
              <button
                type="button"
                aria-label="Close language picker"
                onClick={() => setShowLangManager(false)}
                className="rounded-full border lm-pill p-2 lm-muted hover:text-white"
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
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowLangManager(false)}
                className="rounded-full bg-emerald-500/20 border border-emerald-400/45 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guidebook & Complete Unit Notes Modal */}
      {guidebookUnit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-3xl border-2 lm-card p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Unit {guidebookUnit.unit} · {STAGES_PER_UNIT} Stages · Guidebook &amp; Notes
                </p>
                <h2 className="font-display text-2xl font-extrabold">
                  {guidebookUnit.topic}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close guidebook"
                onClick={() => setGuidebookUnit(null)}
                className="rounded-lg p-1.5 lm-muted hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm lm-muted">{guidebookUnit.subtitle}</p>
            <div className="rounded-xl border border-[#1cb0f6]/40 bg-[#1cb0f6]/10 px-3.5 py-2.5 text-xs">
              <strong className="text-[#0284c7] dark:text-[#49c0f8]">Grammar Focus:</strong> {guidebookUnit.grammarFocus}
            </div>

            {/* Modal Tabs */}
            <div className="inline-flex flex-wrap rounded-full border lm-card-alt p-1 gap-1">
              <button
                type="button"
                onClick={() => setGuidebookTab('items')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  guidebookTab === 'items' ? 'bg-[#1cb0f6] text-white' : 'lm-muted'
                }`}
              >
                All 40 {guidebookUnit.kind === 'sentences' ? 'Sentences' : 'Words'} ({activeLanguages.length} Languages)
              </button>
              <button
                type="button"
                onClick={() => setGuidebookTab('notes')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  guidebookTab === 'notes' ? 'bg-emerald-500 text-white' : 'lm-muted'
                }`}
              >
                Grammar Notes ({activeLanguages.length} Languages)
              </button>
            </div>

            {guidebookTab === 'items' ? (
              <div className="space-y-3">
                {guidebookUnit.allItems.map(({ item: w, isSentence, literalOrder }, idx) => {
                  const stageNum = Math.floor(idx / LESSONS_PER_STAGE) + 1;
                  const lessonNum = (idx % LESSONS_PER_STAGE) + 1;
                  const stageObj = guidebookUnit.stages[stageNum - 1] ?? guidebookUnit.stages[0];
                  return (
                    <div key={`${w.id}-gb-${idx}`} className="rounded-2xl border lm-card-alt p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300">
                              Unit {guidebookUnit.unit} · Stage {stageNum} · Lesson {lessonNum}
                            </span>
                            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-400">
                              {isSentence ? 'Sentence' : 'Word'}
                            </span>
                          </div>
                          <p className="mt-1 font-bold text-sm">{w.english_word}</p>
                          <p className="text-[11px] lm-muted">{w.meaning}</p>
                          {literalOrder && (
                            <p className="text-[11px] text-emerald-400">
                              Word order: <strong>{literalOrder}</strong>
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const targetUnit = guidebookUnit;
                            setGuidebookUnit(null);
                            setSelectedUnit(targetUnit);
                            setSelectedStage(stageObj);
                            startStageSession(targetUnit, stageObj, lessonNum - 1);
                          }}
                          className="rounded-full border lm-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400"
                        >
                          Open Stage {stageNum}
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {activeLanguages.map((l) => {
                          const tr = getTranslation(w, l.code);
                          return (
                            <div key={l.code} className="rounded-xl lm-card border px-2.5 py-2 text-xs space-y-1">
                              <span className="text-[10px] font-bold" style={{ color: l.accent }}>{l.name}</span>
                              {tr ? (
                                <>
                                  <p dir={l.dir ?? 'ltr'} className="font-bold text-sm leading-snug">{tr.native_script}</p>
                                  <button
                                    type="button"
                                    onClick={() => handleSpeak(tr.native_script, l.code, `gb-${idx}-${l.code}`, 0.9, tr.transliteration)}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400 hover:underline"
                                  >
                                    <Volume2 className="h-3 w-3" /> {tr.transliteration}
                                  </button>
                                </>
                              ) : (
                                <p className="text-[10px] lm-muted">Not added yet</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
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
                        onClick={() => handleSpeak(note.starterExample.native, l.code, `gbn-${l.code}`, 0.88, note.starterExample.transliteration)}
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
                    setGuidebookUnit(null);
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
                const targetUnit = guidebookUnit;
                setGuidebookUnit(null);
                setSelectedUnit(targetUnit);
                setSelectedStage(null);
              }}
              className="w-full rounded-xl border-b-4 border-[#46a302] bg-[#58cc02] py-3 text-xs font-extrabold uppercase tracking-wider text-white"
            >
              Open Unit {guidebookUnit.unit} Stages →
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
      <AnimatePresence>
        {unitTransition && (
          <UnitTransitionShow
            completedUnit={unitTransition.completedUnit}
            nextUnit={unitTransition.nextUnit}
            overallUnitPct={unitTransition.overallUnitPct}
            onComplete={() => {
              stopUnitTransitionSound();
              const dest = unitTransition.nextUnit;
              setUnitTransition(null);
              setSelectedUnit(dest);
              setSelectedStage(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {streakModal && (
          <DaysStreakModal
            previousStreak={streakModal.previousStreak}
            newStreak={streakModal.newStreak}
            weekStrip={weekStrip}
            onContinue={() => setStreakModal(null)}
          />
        )}
      </AnimatePresence>
    </AppShell>
  );
};
