import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  Camera,
  Check,
  FolderLock,
  Globe2,
  Infinity as InfinityIcon,
  Moon,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { HeroBackground } from '@/components/common/HeroBackground';
import { DecryptedText } from '@/components/common/DecryptedText';
import {
  CountUpMetric,
  MaskedReveal,
  ScrollTypographyBand,
} from '@/components/common/ScrollMotionPrimitives';
import { FullscreenMenu } from '@/components/navigation/FullscreenMenu';
import { translateText } from '@/services/translateService';
import type { MatrixLangCode } from '@/types/matrix';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';

/**
 * ZENVORA Editorial 4-Color System:
 *  - Forest Green (#1F3D2B): Primary CTAs, signature surfaces, active navigation highlights
 *  - Sand Beige (#E8DCC4): Primary light canvas, warm contrast panels, typography accents
 *  - Obsidian Black (#0C0C0C): Primary dark canvas, feature specimen cards, closing footer
 *  - Electric Purple (#8B5CF6): Restraint interactive highlights, focus states, active pips
 */

const HERO_EN_TITLE = 'Zenvora';

const CYCLE_LANGS: Array<{ code: MatrixLangCode; label: string; scramble: string }> = [
  { code: 'en', label: 'English', scramble: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  { code: 'te', label: 'Telugu', scramble: 'అఆఇఈఉఊఎఏఐఒఓऔకఖగఘచఛజటఠడతథదధనపబభమయరలవశసహ' },
  { code: 'hi', label: 'Hindi', scramble: 'अआइईउऊएऐओऔकखगघचछजटठडतथदधनपबभमयरलवशसह' },
  { code: 'kn', label: 'Kannada', scramble: 'ಅಆಇಈಉಊಎಏಐಒಓಔಕಖಗಘಚಛಜಟಠಡತಥದಧನಪಬಭಮಯರಲವಶಸಹ' },
  { code: 'ta', label: 'Tamil', scramble: 'அஆஇஈஉஊஎஏஐஒஓஔகஙசஞடணதநபமயரலவழளறன' },
  { code: 'ml', label: 'Malayalam', scramble: 'അആഇഈഉഊഎഏഐഒഓഔകഖഗഘചഛജടഠഡതഥദധനപബഭമയരലവശസഹ' },
  { code: 'bn', label: 'Bengali', scramble: 'অআইঈউঊএঐওঔকখগঘচছজটঠডতথদধনপবভমযরলশসহ' },
  { code: 'mr', label: 'Marathi', scramble: 'अआइईउऊएऐओऔकखगघचछजटठडतथदधनपबभमयरलवशसळ' },
  { code: 'gu', label: 'Gujarati', scramble: 'અઆઇઈઉઊએઐઓઔકખગઘચછજટઠડતથદધનપબભમયરલવશસહ' },
  { code: 'pa', label: 'Punjabi', scramble: 'ਅਆਇਈਉਊਏਐਓਔਕਖਗਘਚਛਜਟਠਡਤਥਦਧਨਪਬਭਮਯਰਲਵਸਹ' },
  { code: 'ur', label: 'Urdu', scramble: 'ابپتٹجچحخدڈرزژسشصضطظعغفقکگلمنوہی' },
];

const HERO_BADGES = [
  { icon: Globe2, label: '23 Indian Languages' },
  { icon: InfinityIcon, label: 'Free Unlimited Learning' },
];

const SCRIPT_GREETINGS = [
  { script: 'ನಮಸ್ಕಾರ', lang: 'Kannada', translit: 'Namaskāra' },
  { script: 'నమస్కారం', lang: 'Telugu', translit: 'Namaskāram' },
  { script: 'नमस्ते', lang: 'Hindi', translit: 'Namaste' },
  { script: 'வணக்கம்', lang: 'Tamil', translit: 'Vaṇakkam' },
  { script: 'നമസ്കാരം', lang: 'Malayalam', translit: 'Namaskāram' },
  { script: 'নমস্কার', lang: 'Bengali', translit: 'Namaskār' },
  { script: 'नमस्कार', lang: 'Marathi', translit: 'Namaskār' },
  { script: 'નમસ્તે', lang: 'Gujarati', translit: 'Namaste' },
  { script: 'ਆਦਾਬ', lang: 'Punjabi', translit: 'Ādāb' },
  { script: 'آداب', lang: 'Urdu', translit: 'Ādāb' },
];

const QUICK_MODULES = [
  {
    num: '01',
    title: 'Languages',
    desc: 'Translate, listen with captions & practise 20+ languages',
    to: '/language',
    icon: Globe2,
    points: [
      'Auto-translate text into target language & HD voice',
      'Live synced captions with pronunciation guide',
      'Vocabulary builder, grammar check & quizzes',
    ],
  },
  {
    num: '02',
    title: 'Planner',
    desc: 'Adaptive daily goals, calendar & workspace notes',
    to: '/planner',
    icon: CalendarCheck2,
    points: [
      'Workspaces, nested notes & block editor',
      'Kanban, table, calendar & timeline views',
      'Focus timer & global Ctrl+K search',
    ],
  },
  {
    num: '03',
    title: 'Scanner',
    desc: 'Capture documents & export clean A4 PDFs',
    to: '/scanner',
    icon: Camera,
    points: [
      'Direct phone & laptop camera capture',
      'Color, grayscale & black-and-white enhancement',
      'Reorder, rotate & merge pages into A4 PDF',
    ],
  },
  {
    num: '04',
    title: 'Vault',
    desc: 'Private folder storage & instant search',
    to: '/vault',
    icon: FolderLock,
    points: [
      'Organized folders for IDs, notes & bills',
      'Private per-user storage access control',
      'Instant file preview, search & download',
    ],
  },
  {
    num: '05',
    title: 'Profile',
    desc: 'XP streaks, language preferences & account settings',
    to: '/profile',
    icon: User,
    points: [
      'Track XP streaks, combo packs & active goals',
      'Manage your 6 chosen Indian languages',
      'View cloud sync status & account details',
    ],
  },
];

const STATS = [
  { value: '23', label: 'Indian & Script Languages' },
  { value: '20+', label: 'Live Translation Targets' },
  { value: '6', label: 'Languages Learned Together' },
  { value: '100%', label: 'Free Unlimited Practice' },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Organise Your Workspace',
    desc: 'Structure tasks, schedules, and study notes in one distraction-free planner with instant search.',
  },
  {
    step: '02',
    title: 'Translate & Speak Naturally',
    desc: 'Enter text or speak to translate across languages with native HD voices, live captions, and interactive drills.',
  },
  {
    step: '03',
    title: 'Scan & Archive Securely',
    desc: 'Turn paper notes and receipts into clean multi-page PDFs and store them neatly inside private folders.',
  },
];

const LANDING_NAV_SECTIONS = [
  { id: 'features', label: 'Features' },
  { id: 'languages', label: 'Languages' },
  { id: 'workflow', label: 'How It Works' },
] as const;

export const LandingPage: React.FC<{ introReady?: boolean }> = ({
  introReady = true,
}) => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const resolvedLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);
  const prefersReduced = useReducedMotion();
  const heroRef = useRef<HTMLDivElement | null>(null);
  const textZoneRef = useRef<HTMLDivElement | null>(null);
  const [activeGreeting, setActiveGreeting] = useState(0);
  const [activeNavSection, setActiveNavSection] = useState<string>('hero');
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [activeWorkflowStep, setActiveWorkflowStep] = useState(0);

  // Page & hero scroll progress (GPU transforms with zero React state per-pixel churn)
  const { scrollY, scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const compact = latest > 32;
    setIsHeaderCompact((prev) => (prev !== compact ? compact : prev));
  });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroScrollLift = useTransform(heroScrollProgress, [0, 1], [0, 34]);
  const heroDockLift = useTransform(heroScrollProgress, [0, 1], [0, 18]);

  // Smooth depth parallax values driven by pointer position (no circular cursor spotlight)
  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const smoothPointerX = useSpring(rawPointerX, { stiffness: 90, damping: 22 });
  const smoothPointerY = useSpring(rawPointerY, { stiffness: 90, damping: 22 });
  const heroShiftX = useTransform(smoothPointerX, [-1, 1], [-8, 8]);
  const heroShiftY = useTransform(smoothPointerY, [-1, 1], [-6, 6]);
  const dockShiftX = useTransform(smoothPointerX, [-1, 1], [5, -5]);
  const dockShiftY = useTransform(smoothPointerY, [-1, 1], [4, -4]);

  // Track active landing section via IntersectionObserver for animated nav indicator
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const ids = ['hero', 'features', 'languages', 'workflow'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveNavSection(visible[0].target.id);
        }
      },
      { rootMargin: '-28% 0px -48% 0px', threshold: [0.1, 0.25, 0.5] }
    );
    elements.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
      e.preventDefault();
      const target = document.getElementById(sectionId);
      if (!target) return;
      setActiveNavSection(sectionId);
      target.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
      if (window.history?.replaceState) {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    },
    [prefersReduced]
  );

  const handleCursorMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReduced || e.pointerType === 'touch') return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (e.clientY / vh) * 2 - 1));
      rawPointerX.set(nx);
      rawPointerY.set(ny);
    },
    [prefersReduced, rawPointerX, rawPointerY]
  );

  const handleCursorLeave = useCallback(() => {
    rawPointerX.set(0);
    rawPointerY.set(0);
  }, [rawPointerX, rawPointerY]);

  const handleCardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      e.currentTarget.style.setProperty('--card-mx', `${x}px`);
      e.currentTarget.style.setProperty('--card-my', `${y}px`);
      if (!prefersReduced && rect.width > 0 && rect.height > 0) {
        const rx = ((y / rect.height) - 0.5) * -5.5;
        const ry = ((x / rect.width) - 0.5) * 5.5;
        e.currentTarget.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`);
        e.currentTarget.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`);
      }
    },
    [prefersReduced]
  );

  const handleCardPointerLeave = useCallback((e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--tilt-rx', '0deg');
    e.currentTarget.style.setProperty('--tilt-ry', '0deg');
  }, []);

  // Synchronized multilingual hover/tap state for "Zenvora" heading
  const [isCycling, setIsCycling] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [langIndex, setLangIndex] = useState(0);
  const [displayTitle, setDisplayTitle] = useState(HERO_EN_TITLE);
  const translationCacheRef = useRef<Record<string, string>>({
    en: HERO_EN_TITLE,
  });
  const abortRef = useRef<AbortController | null>(null);
  const langIndexRef = useRef(0);
  langIndexRef.current = langIndex;

  const loadAndShowLang = useCallback(async (idx: number) => {
    const lang = CYCLE_LANGS[idx];
    if (!lang) return;
    if (lang.code === 'en') {
      langIndexRef.current = 0;
      setLangIndex(0);
      setDisplayTitle(HERO_EN_TITLE);
      return;
    }

    const cached = translationCacheRef.current[lang.code];
    if (cached) {
      langIndexRef.current = idx;
      setLangIndex(idx);
      setDisplayTitle(cached);
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const tRes = await translateText({
        text: HERO_EN_TITLE,
        sourceLang: 'en',
        targetLang: lang.code,
        tone: 'natural',
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      const title = tRes.translatedText.trim() || HERO_EN_TITLE;
      translationCacheRef.current[lang.code] = title;
      langIndexRef.current = idx;
      setLangIndex(idx);
      setDisplayTitle(title);
    } catch {
      // Keep current display text calmly on abort or network failure
    }
  }, []);

  useEffect(() => {
    const el = textZoneRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => setIsInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isCycling || !isInView) return;
    const immediate = window.setTimeout(() => {
      void loadAndShowLang((langIndexRef.current + 1) % CYCLE_LANGS.length);
    }, 80);
    const interval = window.setInterval(() => {
      void loadAndShowLang((langIndexRef.current + 1) % CYCLE_LANGS.length);
    }, 2800);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [isCycling, isInView, loadAndShowLang]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleEnterTextZone = () => setIsCycling(true);

  const handleLeaveTextZone = () => {
    setIsCycling(false);
    abortRef.current?.abort();
    langIndexRef.current = 0;
    setLangIndex(0);
    setDisplayTitle(HERO_EN_TITLE);
  };

  const handleTapTextZone = () => {
    if (isCycling) handleLeaveTextZone();
    else setIsCycling(true);
  };

  const activeScramble = CYCLE_LANGS[langIndex]?.scramble ?? CYCLE_LANGS[0].scramble;
  const activeLangCode = CYCLE_LANGS[langIndex]?.code ?? 'en';

  const openRoute = (to: string) => {
    useStatusStore.getState().runPetGateNavigation(() => {
      if (!user || user.id === 'guest-local') {
        navigate('/login', { state: { from: to } });
        return;
      }
      navigate(to);
    });
  };

  const navigateWithPet = (to: string, state?: Record<string, unknown>) => {
    useStatusStore.getState().runPetGateNavigation(() => {
      navigate(to, state ? { state } : undefined);
    });
  };

  useEffect(() => {
    const hasOAuthReturn =
      window.location.search.includes('code=') ||
      window.location.hash.includes('access_token=');
    if (hasOAuthReturn && user && user.id !== 'guest-local') {
      navigate('/language', { replace: true });
    }
  }, [user, navigate]);

  return (
    <div
      onPointerMove={handleCursorMove}
      onPointerLeave={handleCursorLeave}
      className="relative min-h-dvh w-full overflow-x-clip bg-[var(--bg-base)] text-[var(--fg-primary)]"
    >
      {/* Architectural Top Navigation Bar (Sand Beige Light / Obsidian Dark + Forest Green CTA) */}
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b backdrop-blur-md pt-safe transition-[background-color,border-color,box-shadow] duration-300 ${
          isHeaderCompact
            ? 'border-[var(--border-editorial)] bg-[var(--bg-base)]/95 shadow-[0_8px_28px_-18px_rgba(12,12,12,0.35)]'
            : 'border-[var(--border-editorial)] bg-[var(--bg-base)]/85'
        }`}
      >
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-8 transition-[height] duration-300 ${
            isHeaderCompact ? 'h-13 sm:h-14' : 'h-14 sm:h-16'
          }`}
        >
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' })}
            className="group inline-flex items-center gap-2.5 min-h-[44px]"
          >
            <img
              src="/icons/icon.svg"
              alt="Zenvora logo"
              className="h-7 w-7 rounded-lg transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-display text-xs sm:text-sm font-semibold tracking-[0.14em] text-[var(--fg-primary)]">
              ZEN<span className="text-[#1F3D2B] dark:text-[#E8DCC4]">VORA</span>
            </span>
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-2 text-xs font-medium">
            {LANDING_NAV_SECTIONS.map(({ id, label }) => {
              const isActive = activeNavSection === id;
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={(e) => handleNavClick(e, id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`relative px-3.5 py-2 rounded-lg transition-colors duration-200 ${
                    isActive
                      ? 'text-[var(--fg-primary)] font-semibold'
                      : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="landing-active-nav"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-x-3 bottom-0.5 h-[2px] rounded-full bg-[#8B5CF6]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(resolvedLight ? 'dark' : 'light')}
              aria-label={resolvedLight ? 'Switch to Obsidian Dark theme' : 'Switch to Sand Beige Light theme'}
              title={resolvedLight ? 'Switch to Obsidian Dark' : 'Switch to Sand Beige Light'}
              className="slh-mobile-target inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)]/90 text-[var(--fg-secondary)] transition hover:border-[#1F3D2B] hover:text-[var(--fg-primary)] touch-manipulation"
            >
              {resolvedLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigateWithPet('/login', { allowAuthSwitch: true })}
              className="slh-mobile-target rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)]/70 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs font-semibold text-[var(--fg-primary)] transition duration-200 hover:border-[#1F3D2B] hover:bg-[var(--bg-card)] active:scale-[0.97] touch-manipulation"
            >
              Sign In
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => openRoute('/language')}
                className="zv-btn-primary group hidden sm:inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold active:scale-[0.97]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            )}
            <FullscreenMenu
              buttonClassName="slh-mobile-target relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)]/90 text-[var(--fg-primary)] transition duration-200 hover:border-[#1F3D2B] hover:text-[#1F3D2B] dark:hover:text-[#E8DCC4] active:scale-[0.96] touch-manipulation"
            />
          </div>
        </div>

        {/* Hairline Scroll Progress Bar */}
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothScrollProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-gradient-to-r from-[#1F3D2B] via-[#8B5CF6] to-[#1F3D2B]"
          />
        )}
      </header>

      {/* ==================== 1. FULL-VIEWPORT HERO ==================== */}
      <section
        id="hero"
        ref={heroRef}
        className="relative min-h-dvh w-full overflow-hidden flex flex-col justify-between px-4 sm:px-8 pt-24 pb-10 select-none"
      >
        <HeroBackground containerRef={heroRef} />

        {/* Centerpiece Typography */}
        <motion.div
          style={prefersReduced ? undefined : { x: heroShiftX, y: heroScrollLift }}
          className="relative z-20 my-auto mx-auto flex max-w-4xl flex-col items-center text-center py-6"
        >
          <motion.div style={prefersReduced ? undefined : { y: heroShiftY }} className="flex flex-col items-center">
          <motion.button
            type="button"
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={
              introReady
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 12 }
            }
            transition={{ duration: 0.48, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setActiveGreeting((i) => (i + 1) % SCRIPT_GREETINGS.length)}
            className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-editorial)] bg-[var(--bg-card)]/92 px-4 py-1.5 text-xs shadow-sm transition hover:border-[#1F3D2B]"
            title="Click to cycle Indian script greetings"
          >
            <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
            <span className="font-semibold text-[var(--fg-primary)]">{SCRIPT_GREETINGS[activeGreeting].script}</span>
            <span className="opacity-30">·</span>
            <span className="text-[var(--fg-secondary)]">
              {SCRIPT_GREETINGS[activeGreeting].translit} ({SCRIPT_GREETINGS[activeGreeting].lang})
            </span>
          </motion.button>

          {/* Interactive Multilingual Display Lockup */}
          <div
            ref={textZoneRef}
            onMouseEnter={handleEnterTextZone}
            onMouseLeave={handleLeaveTextZone}
            onClick={handleTapTextZone}
            className="mt-6 flex flex-col items-center cursor-pointer"
            title="Hover (or tap on mobile) to cycle languages"
          >
            <motion.h1
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              animate={
                introReady
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 18 }
              }
              transition={{ duration: 0.62, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              lang={activeLangCode}
              className="font-display font-bold leading-[1.06] tracking-[-0.02em] text-[var(--fg-primary)] text-[clamp(2rem,1.2rem+4.5vw,5.25rem)] max-w-full whitespace-nowrap min-h-[1.12em]"
            >
              <DecryptedText
                text={displayTitle}
                animateOn="inViewHover"
                effect="scramble"
                sequential={true}
                revealDirection="start"
                speed={60}
                maxIterations={10}
                hoverRadius={100}
                scrambleColor="#8B5CF6"
                loop={false}
                loopDelay={2000}
                useOriginalCharsOnly={false}
                characters={activeScramble}
                parentClassName="!whitespace-nowrap"
                className="revealed"
                encryptedClassName="encrypted"
              />
            </motion.h1>

            {/* Architectural Forest & Electric Purple Rule */}
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0, opacity: 0 }}
              animate={introReady ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.65, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 h-[2px] w-36 sm:w-52 origin-center bg-gradient-to-r from-[#1F3D2B] via-[#8B5CF6] to-[#1F3D2B]"
            />
          </div>

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.48, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 max-w-xl text-sm sm:text-base text-[var(--fg-body)] leading-relaxed"
          >
            Multilingual mastery, daily goal planning, camera scanning, and private document storage — structured in one calm workspace.
          </motion.p>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.45, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex flex-wrap justify-center gap-2"
          >
            {HERO_BADGES.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-secondary)]"
              >
                <Icon className="h-3 w-3 text-[#1F3D2B] dark:text-[#62AD80]" />
                <span>{label}</span>
              </span>
            ))}
          </motion.div>

          {/* Editorial Primary & Secondary Hero Actions */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={
              introReady
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 14 }
            }
            transition={{ duration: 0.5, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 flex w-full max-w-md sm:max-w-none flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={() => openRoute('/language')}
              className="zv-btn-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-xs sm:text-sm font-semibold shadow-sm active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4 text-[#E8DCC4]" />
              <span>Get Started Free</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateWithPet('/login', { allowAuthSwitch: true })}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/92 px-6 text-xs sm:text-sm font-semibold text-[var(--fg-primary)] transition hover:border-[#1F3D2B] hover:bg-[var(--bg-subcard)] active:scale-[0.98]"
            >
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
          </motion.div>
        </motion.div>

        {/* Bottom Architectural 5-Slot Module Index Bar */}
        <motion.div
          style={prefersReduced ? undefined : { x: dockShiftX, y: heroDockLift }}
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.55, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 mx-auto w-full max-w-6xl"
        >
          <motion.div
            style={prefersReduced ? undefined : { y: dockShiftY }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-editorial)] rounded-2xl border border-[var(--border-editorial)] bg-[var(--bg-card)]/94 overflow-hidden shadow-lg"
          >
            {QUICK_MODULES.map(({ num, title, desc, to, icon: Icon }) => (
              <button
                key={title}
                type="button"
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                onClick={() => openRoute(to)}
                className="group relative p-4 text-left transition duration-200 hover:bg-[var(--bg-subcard)]"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#1F3D2B] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--fg-secondary)]">{num}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--fg-secondary)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#8B5CF6]" />
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-[#1F3D2B] dark:text-[#62AD80]" />
                  <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)]">{title}</h2>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--fg-secondary)]">{desc}</p>
              </button>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ==================== 2. KEY METRICS SPECIMEN BAR ==================== */}
      <section className="border-y border-[var(--border-editorial)] bg-[var(--bg-card)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 py-14 grid grid-cols-2 lg:grid-cols-4 divide-x-0 lg:divide-x divide-[var(--border-editorial)] gap-6 lg:gap-0 text-center">
          {STATS.map((s, idx) => (
            <motion.div
              key={s.label}
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="px-4 py-3"
            >
              <CountUpMetric
                value={s.value}
                className="font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]"
              />
              <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--fg-secondary)]">
                {s.label}
              </p>
              <span
                aria-hidden="true"
                className={`mx-auto mt-3 block h-0.5 w-8 ${idx === 1 ? 'bg-[#8B5CF6]' : 'bg-[#1F3D2B]'}`}
              />
            </motion.div>
          ))}
        </div>
      </section>

      {/* Forest Green Contrast Connector Band */}
      <ScrollTypographyBand />

      {/* ==================== 3. CORE FEATURES (Asymmetric Editorial Bento) ==================== */}
      <section id="features" className="bg-[var(--bg-base)] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-editorial)] pb-8">
            <div className="max-w-2xl">
              <MaskedReveal>
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
                  Platform Architecture
                </p>
              </MaskedReveal>
              <MaskedReveal delay={0.06} className="mt-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--fg-primary)]">
                  Five focused instruments. One editorial workspace.
                </h2>
              </MaskedReveal>
            </div>
            <MaskedReveal delay={0.12} className="max-w-md">
              <p className="text-sm sm:text-base text-[var(--fg-body)] leading-relaxed">
                Designed with purposeful contrast between warm workspace surfaces and deep Obsidian tools—free of visual clutter.
              </p>
            </MaskedReveal>
          </div>

          <div className="grid gap-5 md:grid-cols-12">
            {QUICK_MODULES.map(({ num, title, desc, to, icon: Icon, points }, idx) => {
              const spanClass =
                idx === 0
                  ? 'md:col-span-7 bg-[#0C0C0C] text-[#F4EFE6] border-[#262626]'
                  : idx === 1
                  ? 'md:col-span-5 bg-[var(--bg-card)] text-[var(--fg-primary)] border-[var(--border-editorial)]'
                  : idx === 4
                  ? 'md:col-span-4 bg-[#1F3D2B] text-[#F4EFE6] border-[#15291D]'
                  : idx === 3
                  ? 'md:col-span-4 bg-[var(--bg-subcard)] text-[var(--fg-primary)] border-[var(--border-editorial)]'
                  : 'md:col-span-4 bg-[var(--bg-card)] text-[var(--fg-primary)] border-[var(--border-editorial)]';

              const isDarkTile = idx === 0 || idx === 4;

              return (
                <motion.div
                  key={title}
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                  initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.48, delay: Math.min(idx * 0.07, 0.28), ease: [0.22, 1, 0.36, 1] }}
                  className={`group flex flex-col justify-between rounded-2xl border p-6 sm:p-8 transition duration-200 hover:-translate-y-0.5 ${spanClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-current/15 pb-4">
                      <div
                        className={`grid h-10 w-10 place-items-center rounded-lg border ${
                          isDarkTile
                            ? 'border-[#E8DCC4]/25 bg-[#E8DCC4]/10 text-[#E8DCC4]'
                            : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[#1F3D2B] dark:text-[#62AD80]'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono-tech text-xs font-medium opacity-70 flex items-center gap-2">
                        {idx === 0 && <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />}
                        {num}
                      </span>
                    </div>

                    <h3
                      className={`mt-5 font-display text-xl sm:text-2xl font-semibold ${
                        isDarkTile ? '!text-[#F4EFE6]' : 'text-[var(--fg-primary)]'
                      }`}
                    >
                      {title}
                    </h3>
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        isDarkTile ? '!text-[#D6CBB8]' : 'text-[var(--fg-body)]'
                      }`}
                    >
                      {desc}
                    </p>
                    <ul className="mt-5 space-y-2.5">
                      {points.map((pt) => (
                        <li
                          key={pt}
                          className={`flex items-start gap-2.5 text-xs sm:text-sm ${
                            isDarkTile ? '!text-[#E8DCC4]/90' : 'text-[var(--fg-body)]'
                          }`}
                        >
                          <Check
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              idx === 0
                                ? 'text-[#8B5CF6]'
                                : idx === 4
                                ? 'text-[#E8DCC4]'
                                : 'text-[#1F3D2B] dark:text-[#62AD80]'
                            }`}
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openRoute(to)}
                    className={`group/btn mt-7 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] transition w-fit ${
                      isDarkTile
                        ? 'text-[#E8DCC4] hover:text-white'
                        : 'text-[#1F3D2B] dark:text-[#E8DCC4] hover:opacity-80'
                    }`}
                  >
                    <span>Open {title}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 4. MULTILINGUAL SHOWCASE ==================== */}
      <section id="languages" className="border-t border-[var(--border-editorial)] bg-[var(--bg-card)] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <MaskedReveal>
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
                  Language Matrix
                </p>
              </MaskedReveal>
              <MaskedReveal delay={0.06} className="mt-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
                  Built for multilingual clarity.
                </h2>
              </MaskedReveal>
              <MaskedReveal delay={0.12} className="mt-3">
                <p className="text-sm sm:text-base text-[var(--fg-body)]">
                  Translate, hear native voices, follow live captions, and practise up to six Indian languages side by side.
                </p>
              </MaskedReveal>
            </div>
            <button
              type="button"
              onClick={() => openRoute('/language')}
              className="zv-btn-primary group inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold active:scale-[0.97] w-fit"
            >
              <span>Launch Language Matrix</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-[var(--border-editorial)] rounded-2xl overflow-hidden bg-[var(--bg-base)] divide-x divide-y divide-[var(--border-editorial)]">
            {SCRIPT_GREETINGS.map((item, idx) => (
              <motion.button
                key={item.lang}
                type="button"
                onClick={() => openRoute('/language')}
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.28), ease: [0.22, 1, 0.36, 1] }}
                className="group p-5 text-left transition hover:bg-[var(--bg-card)] focus-visible:bg-[var(--bg-card)]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] text-[var(--fg-secondary)]">
                    0{idx + 1 > 9 ? idx + 1 : idx + 1}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6] opacity-0 transition group-hover:opacity-100" />
                </div>
                <p className="mt-2 text-lg sm:text-xl font-semibold text-[var(--fg-primary)]">{item.script}</p>
                <p className="mt-1 text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]">{item.lang}</p>
                <p className="text-[11px] text-[var(--fg-secondary)]">{item.translit}</p>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 5. HOW IT WORKS ==================== */}
      <section id="workflow" className="border-t border-[var(--border-editorial)] bg-[var(--bg-base)] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl">
              <MaskedReveal>
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
                  How It Works
                </p>
              </MaskedReveal>
              <MaskedReveal delay={0.06} className="mt-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
                  Simple daily rhythm.
                </h2>
              </MaskedReveal>
            </div>
            <div className="flex items-center gap-2" aria-label="Workflow steps progress">
              {WORKFLOW_STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setActiveWorkflowStep(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    activeWorkflowStep === idx ? 'w-8 bg-[#1F3D2B] dark:bg-[#8B5CF6]' : 'w-2.5 bg-[var(--border-editorial)] hover:opacity-80'
                  }`}
                  aria-label={`Highlight step ${s.step}: ${s.title}`}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map((s, idx) => {
              const isSelected = activeWorkflowStep === idx;
              return (
                <motion.div
                  key={s.step}
                  onPointerEnter={() => setActiveWorkflowStep(idx)}
                  onClick={() => setActiveWorkflowStep(idx)}
                  initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className={`cursor-pointer rounded-2xl border p-6 sm:p-7 transition duration-200 ${
                    isSelected
                      ? 'border-[#1F3D2B] bg-[var(--bg-card)] shadow-md ring-1 ring-[#8B5CF6]/40'
                      : 'border-[var(--border-editorial)] bg-[var(--bg-card)]/65 hover:border-[#1F3D2B]/55'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]">
                      STEP {s.step}
                    </span>
                    {isSelected && (
                      <motion.span
                        layoutId="workflow-step-dot"
                        className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]"
                      />
                    )}
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-[var(--fg-primary)]">{s.title}</h3>
                  <p className="mt-2 text-sm text-[var(--fg-body)] leading-relaxed">{s.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 6. FOREST GREEN CLOSING CALLOUT ==================== */}
      <section className="border-t border-[var(--border-editorial)] bg-[var(--bg-card)] px-4 sm:px-8 py-20">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-5xl rounded-2xl border border-[#15291D] bg-[#1F3D2B] px-6 py-14 sm:px-14 text-center space-y-5 shadow-xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E8DCC4]/25 bg-[#0C0C0C]/30 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#E8DCC4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" /> Ready When You Are
          </span>
          <MaskedReveal>
            <h2 className="font-display text-3xl sm:text-4xl font-bold !text-[#F4EFE6]">
              Start organising and learning in one calm space.
            </h2>
          </MaskedReveal>
          <p className="mx-auto max-w-xl text-sm sm:text-base !text-[#E8DCC4]/88">
            Jump straight into Zenvora Language Matrix, Smart Planner, Camera Scanner, and Document Vault across desktop and mobile.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openRoute('/language')}
              className="group inline-flex items-center gap-2 rounded-xl bg-[#E8DCC4] px-6 py-3 text-sm font-semibold text-[#0C0C0C] transition duration-200 hover:bg-[#F4EFE6] active:scale-[0.98]"
            >
              <span>Get Started Free</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={() => navigateWithPet('/login', { allowAuthSwitch: true })}
              className="rounded-xl border border-[#E8DCC4]/30 px-6 py-3 text-sm font-semibold text-[#F4EFE6] transition duration-200 hover:bg-white/10 active:scale-[0.98]"
            >
              Sign In
            </button>
          </div>
        </motion.div>
      </section>

      {/* ==================== 7. OBSIDIAN BLACK EDITORIAL FOOTER ==================== */}
      <footer className="border-t border-[rgba(232,220,196,0.14)] bg-[#0C0C0C] px-4 sm:px-8 py-14 text-[#F4EFE6]">
        <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between gap-10">
          <div className="space-y-3 max-w-sm">
            <Link
              to="/"
              onClick={(e) => {
                e.preventDefault();
                navigateWithPet('/', { showLanding: true });
              }}
              className="inline-flex items-center gap-2.5"
            >
              <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-lg" />
              <span className="font-display text-sm font-semibold tracking-[0.14em] text-[#F4EFE6]">
                ZEN<span className="text-[#E8DCC4]">VORA</span>
              </span>
            </Link>
            <p className="text-xs !text-[#B5AC9D] leading-relaxed">
              Unified personal productivity, multilingual learning, document scanning, and private storage.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-6 text-xs">
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-[0.16em] !text-[#E8DCC4]">Workspaces</p>
              <ul className="space-y-2 !text-[#B5AC9D]">
                <li><button type="button" onClick={() => openRoute('/language')} className="hover:text-[#F4EFE6] transition">Language Matrix</button></li>
                <li><button type="button" onClick={() => openRoute('/planner')} className="hover:text-[#F4EFE6] transition">Smart Planner</button></li>
                <li><button type="button" onClick={() => openRoute('/scanner')} className="hover:text-[#F4EFE6] transition">Camera Scanner</button></li>
                <li><button type="button" onClick={() => openRoute('/vault')} className="hover:text-[#F4EFE6] transition">Document Vault</button></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-[0.16em] !text-[#E8DCC4]">Account</p>
              <ul className="space-y-2 !text-[#B5AC9D]">
                <li><button type="button" onClick={() => navigateWithPet('/login', { allowAuthSwitch: true })} className="hover:text-[#F4EFE6] transition">Sign In</button></li>
                <li><button type="button" onClick={() => navigateWithPet('/register', { allowAuthSwitch: true })} className="hover:text-[#F4EFE6] transition">Create Account</button></li>
                <li><a href="#features" className="hover:text-[#F4EFE6] transition">Features</a></li>
                <li><a href="#languages" className="hover:text-[#F4EFE6] transition">Languages</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-6xl border-t border-[rgba(232,220,196,0.12)] pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] !text-[#8F877A]">
          <p className="!text-[#8F877A]">© {new Date().getFullYear()} Zenvora. All rights reserved.</p>
          <p className="!text-[#8F877A]">Built for desktop, tablet &amp; mobile.</p>
        </div>
      </footer>
    </div>
  );
};
