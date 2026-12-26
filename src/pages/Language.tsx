import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
  MessageSquareText,
  Plus,
  Search,
  Sparkles,
  Star,
  Trophy,
  Turtle,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppShell } from '@/components/navigation/AppShell';
import { GlassSidebar } from '@/components/navigation/GlassSidebar';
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
import {
  playLevelWinSound,
  playQuizRightSound,
  playQuizWrongSound,
  playStageWinSound,
  playUnitTransitionSound,
  prefetchLessonSpeech,
  preloadLevelWinSound,
  speakText,
  stopUnitTransitionSound,
} from '@/utils/speech';
import { AiLanguageMatrix } from '@/components/language/AiLanguageMatrix';
import { LevelOrbBotPet } from '@/components/language/BotPets3D';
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

type SidebarSection = 'learn' | 'letters' | 'notes' | 'matrix';

type LessonStep =
  | { kind: 'learn'; word: VocabEntry; isSentence: boolean; literalOrder?: string; grammarTip?: string }
  | { kind: 'mcq'; word: VocabEntry; isSentence: boolean; targetLang: LanguageCode; options: VocabEntry[] };

const UNIT_COLORS = [
  { bg: '#1F3D2B', border: '#15291D', text: '#F4EFE6' }, // Forest Green
  { bg: '#8B5CF6', border: '#6D28D9', text: '#F4EFE6' }, // Electric Purple
  { bg: '#295039', border: '#1F3D2B', text: '#E8DCC4' }, // Deep Sage
  { bg: '#C49B57', border: '#9A763B', text: '#0C0C0C' }, // Warm Brass Sand
  { bg: '#1B1B1B', border: '#0C0C0C', text: '#E8DCC4' }, // Matte Obsidian
  { bg: '#5B4B8A', border: '#43356B', text: '#F4EFE6' }, // Editorial Plum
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [visibleNotesLimit, setVisibleNotesLimit] = useState(40);
  const [showLangManager, setShowLangManager] = useState(false);

  const switchSection = (next: SidebarSection) => {
    if (next === 'learn' && section === 'learn') {
      setSelectedStage(null);
      setSelectedUnit(null);
    }
    if (next === 'notes') {
      setVisibleNotesLimit(40);
    }
    setSection(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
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
                className="h-7 w-7 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </SoapBubbleIconButton>
            </div>

            {tr ? (
              <div className="relative z-10 space-y-2.5">
                <p dir={lang.dir ?? 'ltr'} className="text-3xl font-bold leading-snug break-words text-[var(--fg-primary)]">
                  {tr.native_script}
                </p>
                {/* English Caption below every word */}
                <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider lm-muted">English Caption</p>
                  <p className="text-sm font-bold text-[#1F3D2B] dark:text-[#62AD80]">{tr.transliteration}</p>
                  <p className="text-[11px] lm-muted">{word.english_word}</p>
                </div>
                {/* Voice Assistant below every word */}
                <div className="flex items-center gap-2 pt-0.5">
                  <SoapBubbleButton
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.92, tr.transliteration)}
                    className={`flex-1 h-9 px-3 text-xs font-bold ${
                      isSpeaking ? 'text-[#8B5CF6]' : 'text-[var(--fg-primary)]'
                    }`}
                  >
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse text-[#8B5CF6]' : ''}`} style={!isSpeaking ? { color: lang.accent } : undefined} />
                      {isSpeaking ? 'Speaking...' : 'Speak'}
                    </span>
                  </SoapBubbleButton>
                  <SoapBubbleIconButton
                    aria-label={`Slow pronunciation in ${lang.name}`}
                    title="Slow pronunciation"
                    onClick={() => handleSpeak(tr.native_script, lang.code, spKey, 0.62, tr.transliteration)}
                    className="h-9 w-9 text-[#1F3D2B] dark:text-[#62AD80]"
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
                  className="mt-2 h-8 px-3 text-xs font-bold text-[#1F3D2B] dark:text-[#62AD80]"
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
              className="lm-card w-full max-w-lg rounded-3xl border p-6 sm:p-8 text-center space-y-5 shadow-2xl"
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
                    className={`h-8 w-8 ${s <= stars ? 'fill-[#C49B57] text-[#C49B57]' : 'text-[var(--fg-secondary)] opacity-30'}`}
                  />
                ))}
              </div>

              {/* Architectural Metric Pills */}
              <div className="grid grid-cols-3 gap-3">
                <div className="lm-card-alt rounded-2xl border p-3">
                  <p className="text-[10px] font-bold uppercase text-[#8C6422] dark:text-[#C49B57]">Total XP</p>
                  <p className="text-xl font-extrabold text-[var(--fg-primary)]">{langXp}</p>
                </div>
                <div className="lm-card-alt rounded-2xl border p-3">
                  <p className="text-[10px] font-bold uppercase text-[#8B5CF6]">
                    {stage.isQuizStage ? 'Quiz Score' : 'Spoken'}
                  </p>
                  <p className="text-xl font-extrabold text-[var(--fg-primary)]">
                    {stage.isQuizStage ? `${correctCount}/${totalMcq}` : `${spokenCount}×`}
                  </p>
                </div>
                <div className="lm-card-alt rounded-2xl border p-3">
                  <p className="text-[10px] font-bold uppercase text-[#1F3D2B] dark:text-[#62AD80]">
                    {unitCompletedNow ? 'Unit Avg' : 'Accuracy'}
                  </p>
                  <p className="text-xl font-extrabold text-[var(--fg-primary)]">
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
                  className="zv-btn-secondary flex-1 rounded-2xl py-3 text-xs font-extrabold uppercase tracking-wider"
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
                    className="zv-btn-primary flex-1 rounded-2xl py-3 text-xs font-extrabold uppercase tracking-wider"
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
                    className="zv-btn-primary flex-1 rounded-2xl py-3 text-xs font-extrabold uppercase tracking-wider"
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
                className="zv-btn-secondary rounded-full p-2"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[var(--fg-primary)]">
                    Unit {unit.unit}: {unit.topic} · Stage {stage.stageNumber} ·{' '}
                    {stage.isQuizStage ? 'Quiz' : 'Lesson'} {index + 1} / {steps.length}
                  </span>
                  <span className="text-[#1F3D2B] dark:text-[#62AD80]">{pct}%</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: LESSONS_PER_STAGE }).map((_, sIdx) => (
                    <div
                      key={sIdx}
                      className={`h-2.5 rounded-full transition-all duration-300 ${
                        sIdx < index
                          ? 'bg-[#1F3D2B] dark:bg-[#62AD80]'
                          : sIdx === index
                          ? 'bg-[#8B5CF6]'
                          : 'bg-[var(--bg-subcard)] border border-[var(--border-editorial)]'
                      }`}
                    />
                  ))}
                </div>
              </div>
              {stage.isQuizStage && (
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#8B5CF6]">
                  <Flame className="h-5 w-5" /> {currentCombo}×
                </div>
              )}
              <div className="shrink-0">
                <div
                  className="grid h-14 w-14 place-items-center rounded-full border-2 shadow-lg"
                  style={{
                    background: `radial-gradient(circle at 32% 28%, ${unit.petPalette.bellTop}55, ${unit.petPalette.bellBottom}35 70%, rgba(12,12,12,0.9))`,
                    borderColor: unit.petPalette.accent,
                  }}
                >
                  <LevelOrbBotPet
                    asDiv
                    mood={feedback?.ok ? 'happy' : unit.petExpression}
                    palette={unit.petPalette}
                    motionStyle={unit.petMotion}
                    size="xs"
                  />
                </div>
              </div>
            </div>

            {step.kind === 'learn' ? (
              <div className="space-y-5">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
                      step.isSentence ? 'text-[#8B5CF6]' : 'text-[#1F3D2B] dark:text-[#62AD80]'
                    }`}
                  >
                    {step.isSentence && <MessageSquareText className="h-3.5 w-3.5" />}
                    {step.isSentence ? 'Beginner Sentence' : 'Topic Word'} · Unit {unit.unit} · Stage {stage.stageNumber} · Lesson {index + 1}/{LESSONS_PER_STAGE}
                  </span>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-[var(--fg-primary)]">
                    {step.word.english_word}
                  </h2>
                  <p className="text-sm text-[var(--fg-secondary)]">{step.word.meaning}</p>
                  {step.isSentence && (step.literalOrder || step.grammarTip) && (
                    <div className="lm-card mt-3 rounded-2xl border p-3.5 space-y-1">
                      {step.literalOrder && (
                        <p className="text-xs font-bold text-[var(--fg-primary)]">
                          <span className="text-[#1F3D2B] dark:text-[#62AD80]">Word order note:</span>{' '}
                          {step.literalOrder}
                        </p>
                      )}
                      {step.grammarTip && (
                        <p className="text-xs text-[var(--fg-secondary)]">Tip: {step.grammarTip}</p>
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
                  className="zv-btn-primary w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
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
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8B5CF6]">
                      Stage 5 Topic Quiz · Question {index + 1} / {steps.length}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--fg-primary)]">
                      Select &ldquo;{step.word.english_word}&rdquo; in {LANGUAGE_MAP[step.targetLang].name}
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/45 px-3 py-1 text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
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
                        className={`rounded-2xl border-2 p-4 transition ${
                          pickedId
                            ? isCorrect
                              ? 'border-[#1F3D2B] dark:border-[#62AD80] bg-[#1F3D2B]/15 dark:bg-[#1F3D2B]/35'
                              : picked
                              ? 'border-[#C85A68] bg-[#C85A68]/15'
                              : 'lm-card opacity-55'
                            : 'lm-card hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={Boolean(pickedId)}
                          onClick={() => {
                            const ok = opt.id === step.word.id;
                            if (ok) playQuizRightSound();
                            else playQuizWrongSound();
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
                          <p dir={LANGUAGE_MAP[step.targetLang].dir ?? 'ltr'} className="text-2xl font-bold text-[var(--fg-primary)]">
                            {tr?.native_script ?? opt.english_word}
                          </p>
                          <p className="mt-1 text-xs font-bold text-[#1F3D2B] dark:text-[#62AD80]">
                            Caption: {tr?.transliteration ?? opt.english_word}
                          </p>
                        </button>
                        {tr && (
                          <button
                            type="button"
                            onClick={() => handleSpeak(tr.native_script, step.targetLang, `q-${opt.id}`, 0.9, tr.transliteration)}
                            className="zv-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Listen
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
                          ? 'border-[#1F3D2B] dark:border-[#62AD80] bg-[#1F3D2B]/15 dark:bg-[#14281D] text-[#1F3D2B] dark:text-[#E8DCC4]'
                          : 'border-[#C85A68] bg-[#C85A68]/15 dark:bg-[#2A1417] text-[#8E2430] dark:text-[#FCA5A5]'
                      }`}
                    >
                      <div>
                        <p className="text-base font-extrabold flex items-center gap-2">
                          {feedback.ok ? (
                            <>
                              <CheckCircle2 className="h-5 w-5 text-[#1F3D2B] dark:text-[#62AD80]" />
                              Amazing! +{feedback.points} XP
                              {feedback.combo >= 2 && (
                                <span className="rounded-full bg-[#8B5CF6]/20 px-2 py-0.5 text-xs text-[#6D28D9] dark:text-[#C4B5FD]">
                                  {feedback.combo}× COMBO!
                                </span>
                              )}
                            </>
                          ) : (
                            <>Not quite — keep learning!</>
                          )}
                        </p>
                        {feedback.comboPack && (
                          <p className="mt-1 text-xs font-extrabold text-[#8B5CF6]">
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
                        className={`rounded-xl px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#F4EFE6] ${
                          feedback.ok ? 'zv-btn-primary' : 'bg-[#C85A68] hover:brightness-110'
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

  /* -------------------- MAIN 3-COLUMN ZENVORA LANGUAGE WORKSPACE -------------------- */
  const SIDEBAR_ITEMS: Array<{
    id: SidebarSection;
    label: string;
    icon: typeof Home;
    color: string;
  }> = [
    { id: 'learn', label: 'ROAD (∞)', icon: Home, color: '#62AD80' },
    { id: 'matrix', label: 'MATRIX', icon: Globe2, color: '#8B5CF6' },
    { id: 'letters', label: 'LETTERS', icon: BookOpen, color: '#C49B57' },
    { id: 'notes', label: 'ALL NOTES', icon: FileText, color: '#62AD80' },
  ];

  return (
    <AppShell fullBleed>
      <div
        className={`min-h-dvh theme-language pt-20 pb-24 md:pb-8 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? 'lg:pl-[92px]' : 'lg:pl-[248px]'
        }`}
      >
        <div className="px-3 sm:px-6 lg:px-0">
          <GlassSidebar
            scopeId="language"
            ariaLabel="Language Matrix sections"
            mobileTriggerLabel="Sections"
            onCollapsedChange={setSidebarCollapsed}
            title={
              <>
                life <span className="text-[#1F3D2B] dark:text-[#62AD80]">lingvo</span>
              </>
            }
            subtitle="∞ Units · 5 Stages · 10 Lessons"
            items={SIDEBAR_ITEMS.map(({ id, label, icon, color }) => ({
              id,
              label,
              icon,
              iconColor: color,
              active: section === id,
              onClick: () => switchSection(id),
            }))}
          />
        </div>

        <div
          className={`mx-auto max-w-[1320px] grid grid-cols-1 gap-6 px-3 sm:px-6 ${
            section === 'learn' && !selectedUnit && !selectedStage
              ? 'lg:grid-cols-[minmax(0,1fr)_320px]'
              : 'lg:grid-cols-1'
          }`}
        >
          {/* CENTER MAIN COLUMN */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="min-w-0 space-y-6"
            >
            {speechNotice && (
              <div className="rounded-xl border border-[#C49B57]/50 bg-[#C49B57]/12 px-4 py-2.5 text-xs font-semibold text-[#6B4A14] dark:text-[#E8DCC4]">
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
                onExploreMatrix={() => switchSection('matrix')}
              />
            )}

            {/* ---------- 2. LETTERS: INDIAN SCRIPTS CHART ---------- */}
            {section === 'letters' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-[var(--fg-primary)]">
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
                      className={`rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
                        selectedScript === chart.code
                          ? 'lm-card-active border-[#1F3D2B] dark:border-[#8B5CF6]'
                          : 'lm-card hover:border-[#1F3D2B]'
                      }`}
                    >
                      {chart.name}
                    </button>
                  ))}
                </div>

                {/* Vowels Grid */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                    <span className="font-display text-sm font-extrabold text-[var(--fg-primary)]">Vowels</span>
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
                          className={`rounded-2xl border-2 p-4 flex flex-col items-center gap-1 transition active:translate-y-0.5 ${
                            speakingKey === k
                              ? 'border-[#1F3D2B] dark:border-[#62AD80] bg-[#1F3D2B]/15'
                              : 'lm-card hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]'
                          }`}
                        >
                          <span className="text-3xl font-bold text-[var(--fg-primary)]">{lt.glyph}</span>
                          <span className="text-xs font-bold lm-muted">{lt.caption}</span>
                          <div className={`mt-1 h-1.5 w-10 rounded-full ${speakingKey === k ? 'bg-[#8B5CF6]' : 'bg-[var(--border-editorial)]'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Consonants Grid */}
                <div>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-[var(--lm-border)]" />
                    <span className="font-display text-sm font-extrabold text-[var(--fg-primary)]">Consonants</span>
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
                          className={`rounded-2xl border-2 p-3.5 flex flex-col items-center gap-1 transition active:translate-y-0.5 ${
                            speakingKey === k
                              ? 'border-[#1F3D2B] dark:border-[#62AD80] bg-[#1F3D2B]/15'
                              : 'lm-card hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]'
                          }`}
                        >
                          <span className="text-2xl font-bold text-[var(--fg-primary)]">{lt.glyph}</span>
                          <span className="text-[11px] font-bold lm-muted">{lt.caption}</span>
                          <div className={`mt-1 h-1.5 w-8 rounded-full ${speakingKey === k ? 'bg-[#8B5CF6]' : 'bg-[var(--border-editorial)]'}`} />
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
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]">
                        Complete Notes · All {activeLanguages.length} Chosen Languages + Level &amp; Stage Map
                      </p>
                      <h1 className="font-display text-2xl font-extrabold text-[var(--fg-primary)]">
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
                          notesScope === 'catalog' ? 'bg-[#1F3D2B] text-[#F4EFE6]' : 'lm-muted'
                        }`}
                      >
                        All Words &amp; Sentences
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesScope('active')}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          notesScope === 'active' ? 'bg-[#1F3D2B] text-[#F4EFE6]' : 'lm-muted'
                        }`}
                      >
                        Grammar ({activeLanguages.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesScope('all')}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          notesScope === 'all' ? 'bg-[#8B5CF6] text-[#F4EFE6]' : 'lm-muted'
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
                        className="w-full rounded-full border lm-card-alt py-2 pl-10 pr-4 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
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
                              notesFilter === f.id ? 'bg-[#1F3D2B] text-[#F4EFE6]' : 'lm-muted'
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
                    {filteredCatalogNotes.slice(0, visibleNotesLimit).map((entry) => (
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
                                    ? 'bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-[#C4B5FD]'
                                    : 'bg-[#1F3D2B]/15 dark:bg-[#1F3D2B]/45 text-[#1F3D2B] dark:text-[#62AD80]'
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
                                className="rounded-full border border-[#1F3D2B]/40 dark:border-[#62AD80]/40 bg-[#1F3D2B]/12 dark:bg-[#1F3D2B]/35 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-[#1F3D2B] dark:text-[#62AD80] hover:bg-[#1F3D2B] hover:text-[#F4EFE6] transition"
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
                            <h2 className="font-sans text-base sm:text-lg font-extrabold text-[var(--fg-primary)]">
                              {entry.item.english_word}
                            </h2>
                            <p className="text-xs lm-muted">{entry.item.meaning}</p>
                            {entry.literalOrder && (
                              <p className="mt-1 text-[11px] text-[#1F3D2B] dark:text-[#62AD80]">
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
                                    className="rounded p-0.5 lm-muted hover:text-[var(--fg-primary)]"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                  </button>
                                </div>

                                {tr ? (
                                  <>
                                    <p dir={lang.dir ?? 'ltr'} className="text-lg font-bold leading-snug break-words text-[var(--fg-primary)]">
                                      {tr.native_script}
                                    </p>
                                    <p className="text-[11px] font-semibold text-[#1F3D2B] dark:text-[#62AD80]">
                                      {tr.transliteration}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSpeak(tr.native_script, lang.code, spKey, 0.9, tr.transliteration)
                                      }
                                      className={`mt-0.5 inline-flex items-center justify-center gap-1 rounded-full border lm-pill py-1 text-[10px] font-bold ${
                                        speakingKey === spKey ? 'border-[#8B5CF6] text-[#8B5CF6]' : ''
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
                                      className="mt-1 text-[10px] font-bold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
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
                    {filteredCatalogNotes.length > visibleNotesLimit && (
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => setVisibleNotesLimit((v) => v + 40)}
                          className="zv-btn-primary rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider active:scale-95"
                        >
                          Load More Notes ({filteredCatalogNotes.length - visibleNotesLimit} remaining)
                        </button>
                      </div>
                    )}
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
                              <h2 className="font-display text-xl font-extrabold text-[var(--fg-primary)]">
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
                          <span className="rounded-xl border lm-card-alt px-3 py-1 text-[11px] font-extrabold text-[#1F3D2B] dark:text-[#62AD80]">
                            {note.wordOrder}
                          </span>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl border lm-card-alt p-3 space-y-1">
                            <p className="font-extrabold text-[#1F3D2B] dark:text-[#62AD80]">Sentence Formula</p>
                            <p className="text-[var(--fg-primary)]">{note.sentenceFormula}</p>
                            <p className="pt-1 font-extrabold text-[#8C6422] dark:text-[#C49B57]">Politeness Rule</p>
                            <p className="lm-muted">{note.politenessRule}</p>
                          </div>
                          <div className="rounded-xl border lm-card-alt p-3 space-y-1">
                            <p className="font-extrabold text-[#1F3D2B] dark:text-[#62AD80]">Starter Sentence Example</p>
                            <p dir={lang.dir ?? 'ltr'} className="text-lg font-bold leading-snug text-[var(--fg-primary)]">
                              {note.starterExample.native}
                            </p>
                            <p className="font-semibold text-[#1F3D2B] dark:text-[#62AD80]">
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
                              className="mt-1 inline-flex items-center gap-1.5 rounded-full lm-pill border px-3.5 py-1.5 text-[11px] font-bold"
                            >
                              <Volume2 className="h-3.5 w-3.5" style={{ color: lang.accent }} /> Speak Example
                            </button>
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="font-extrabold mb-1 text-[var(--fg-primary)]">Pronunciation Tips</p>
                            <ul className="list-disc pl-4 space-y-0.5 lm-muted">
                              {note.pronunciationTips.map((tip) => (
                                <li key={tip}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-extrabold mb-1 text-[var(--fg-primary)]">Key Grammar Notes</p>
                            <ul className="list-disc pl-4 space-y-0.5 lm-muted">
                              {note.keyGrammarNotes.map((g) => (
                                <li key={g}>{g}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#C49B57]/40 bg-[#C49B57]/10 px-3 py-2 text-xs text-[var(--fg-body)]">
                          <strong className="text-[#8C6422] dark:text-[#C49B57]">Common mistake to avoid:</strong>{' '}
                          {note.commonMistake}
                        </div>
                      </article>
                    );
                  })}
                </div>
                )}
              </div>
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
                            className="zv-btn-secondary shrink-0 rounded-xl px-3 py-2 text-xs font-semibold"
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
                              className="text-[#1F3D2B] dark:text-[#62AD80] hover:underline font-semibold"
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
                                  ? 'text-[#1F3D2B] dark:text-[#62AD80]'
                                  : 'text-[var(--fg-secondary)]'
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
                        <h2 className="font-display text-2xl font-extrabold text-[var(--fg-primary)]">
                          {selectedWord.english_word}
                        </h2>
                        <p className="text-xs lm-muted">{selectedWord.meaning}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteWord(selectedWord.id)}
                        className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold ${
                          favorites.includes(selectedWord.id)
                            ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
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
            </motion.div>
          </AnimatePresence>

          {/* RIGHT STICKY STATUS RAIL — Visible only on Language Matrix Home (Units view), hidden in Stages & Levels */}
          {section === 'learn' && !selectedUnit && !selectedStage && (
          <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
            {/* Top Stat Strip: Languages, Streak, XP, Combo Packs, Unlimited Free */}
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => setShowLangManager((v) => !v)}
                className="flex items-center gap-1.5 text-sm font-extrabold text-[var(--fg-primary)] hover:text-[#1F3D2B] dark:hover:text-[#62AD80]"
                title="Select up to 6 Indian languages"
              >
                <span className="rounded bg-[#1F3D2B] text-[#F4EFE6] px-1.5 py-0.5 text-xs">IN</span>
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
                className="flex items-center gap-1 text-sm font-extrabold text-[#8B5CF6] hover:brightness-110"
              >
                <Flame className="h-4 w-4" /> {dayStreak.currentStreak}
              </button>
              <span className="flex items-center gap-1 text-sm font-extrabold text-[#1F3D2B] dark:text-[#62AD80]">
                <Zap className="h-4 w-4" /> {langXp}
              </span>
              <span className="flex items-center gap-1 text-sm font-extrabold text-[#8B5CF6]">
                <Sparkles className="h-4 w-4" /> {comboPacks}
              </span>
              <span className="flex items-center gap-0.5 text-sm font-extrabold text-[#1F3D2B] dark:text-[#62AD80]" title="Unlimited Free Learning">
                <InfinityIcon className="h-5 w-5" />
              </span>
            </div>

            {/* Days Streak Card */}
            <div
              data-transparent-card="streak"
              className="lm-card rounded-2xl border p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/12 text-[#8B5CF6]">
                    <Flame className="h-4 w-4 fill-[#8B5CF6]" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[var(--fg-primary)] leading-none">
                      {dayStreak.currentStreak} Day Streak
                    </h3>
                    <p className="mt-0.5 text-[10px] font-semibold text-[var(--fg-secondary)]">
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
                  className="zv-btn-secondary rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                >
                  Open
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {weekStrip.map((slot) => (
                  <div key={slot.dateKey} className="flex flex-col items-center gap-1">
                    <span className={`text-[9px] font-bold ${slot.isToday ? 'text-[var(--fg-primary)]' : 'text-[var(--fg-secondary)]'}`}>
                      {slot.label}
                    </span>
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold ${
                        slot.completed
                          ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6] ring-1 ring-[#8B5CF6]/55'
                          : slot.isToday
                          ? 'border-[#8B5CF6]/70 bg-[#8B5CF6]/15 text-[#8B5CF6]'
                          : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-secondary)]'
                      }`}
                    >
                      {slot.completed ? <Check className="h-3 w-3 stroke-[3]" /> : '·'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Structured Non-Repeating Curriculum */}
            <div data-transparent-card="curriculum" className="lm-card rounded-2xl border p-4 space-y-3">
              <h3 className="font-display text-sm font-extrabold text-[var(--fg-primary)]">
                Structured Non-Repeating Curriculum
              </h3>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => openUnitOrNextStage(activeUnitNumber)}
                  className="zv-btn-primary w-full h-11 rounded-2xl px-4 text-xs font-extrabold uppercase tracking-wider"
                >
                  Open Unit {activeUnitNumber} / ∞
                </button>
                <button
                  type="button"
                  onClick={() => setShowLangManager((v) => !v)}
                  className="zv-btn-secondary w-full h-11 rounded-2xl px-4 text-xs font-extrabold uppercase tracking-wider"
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
            className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-3xl border lm-card p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--fg-primary)]">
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
                className="rounded-full border lm-pill p-2 lm-muted hover:text-[var(--fg-primary)]"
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
                className="zv-btn-primary rounded-full px-5 py-2 text-xs font-extrabold uppercase tracking-wider"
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
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]">
                  Unit {guidebookUnit.unit} · {STAGES_PER_UNIT} Stages · Guidebook &amp; Notes
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[var(--fg-primary)]">
                  {guidebookUnit.topic}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close guidebook"
                onClick={() => setGuidebookUnit(null)}
                className="rounded-lg p-1.5 lm-muted hover:bg-[var(--bg-subcard)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm lm-muted">{guidebookUnit.subtitle}</p>
            <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-xs">
              <strong className="text-[#1F3D2B] dark:text-[#62AD80]">Grammar Focus:</strong> {guidebookUnit.grammarFocus}
            </div>

            {/* Modal Tabs */}
            <div className="inline-flex flex-wrap rounded-full border lm-card-alt p-1 gap-1">
              <button
                type="button"
                onClick={() => setGuidebookTab('items')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  guidebookTab === 'items' ? 'bg-[#1F3D2B] text-[#F4EFE6]' : 'lm-muted'
                }`}
              >
                All 40 {guidebookUnit.kind === 'sentences' ? 'Sentences' : 'Words'} ({activeLanguages.length} Languages)
              </button>
              <button
                type="button"
                onClick={() => setGuidebookTab('notes')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  guidebookTab === 'notes' ? 'bg-[#1F3D2B] text-[#F4EFE6]' : 'lm-muted'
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
                            <span className="rounded-full border border-[#1F3D2B]/40 dark:border-[#62AD80]/40 bg-[#1F3D2B]/12 dark:bg-[#1F3D2B]/35 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-[#1F3D2B] dark:text-[#62AD80]">
                              Unit {guidebookUnit.unit} · Stage {stageNum} · Lesson {lessonNum}
                            </span>
                            <span className="rounded-full bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                              {isSentence ? 'Sentence' : 'Word'}
                            </span>
                          </div>
                          <p className="mt-1 font-bold text-sm text-[var(--fg-primary)]">{w.english_word}</p>
                          <p className="text-[11px] lm-muted">{w.meaning}</p>
                          {literalOrder && (
                            <p className="text-[11px] text-[#1F3D2B] dark:text-[#62AD80]">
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
                          className="rounded-full border lm-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]"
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
                                  <p dir={l.dir ?? 'ltr'} className="font-bold text-sm leading-snug text-[var(--fg-primary)]">{tr.native_script}</p>
                                  <button
                                    type="button"
                                    onClick={() => handleSpeak(tr.native_script, l.code, `gb-${idx}-${l.code}`, 0.9, tr.transliteration)}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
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
                      <p className="text-[#8C6422] dark:text-[#C49B57]"><strong>Tip:</strong> {note.pronunciationTips[0]}</p>
                      <button
                        type="button"
                        onClick={() => handleSpeak(note.starterExample.native, l.code, `gbn-${l.code}`, 0.88, note.starterExample.transliteration)}
                        className="zv-btn-primary mt-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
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
                  className="zv-btn-secondary w-full rounded-xl py-2 text-xs font-extrabold text-[#1F3D2B] dark:text-[#62AD80]"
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
              className="zv-btn-primary w-full rounded-xl py-3 text-xs font-extrabold uppercase tracking-wider"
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
              <h3 className="font-display text-lg font-extrabold text-[var(--fg-primary)]">Edit / Contribute Word</h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCorrectionTarget(null)}
                className="rounded-lg p-1 lm-muted hover:bg-[var(--bg-subcard)]"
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
              className="w-full rounded-xl border-2 lm-card-alt px-3 py-2 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
            />
            <input
              type="text"
              value={corrTranslit}
              onChange={(e) => setCorrTranslit(e.target.value)}
              placeholder="English caption / pronunciation"
              className="w-full rounded-xl border-2 lm-card-alt px-3 py-2 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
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
              className="zv-btn-primary w-full rounded-xl py-2.5 text-xs font-extrabold uppercase disabled:opacity-45"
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
