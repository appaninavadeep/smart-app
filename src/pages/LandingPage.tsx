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
  Sparkles,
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
import {
  SoapBubbleButton,
  SoapBubbleMaterial,
} from '@/components/soap-bubble';
import { translateText } from '@/services/translateService';
import type { MatrixLangCode } from '@/types/matrix';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';

/**
 * Strict 3-Color System — Classic 60 / 30 / 10 Visual Ratio
 *  - 60% Dominant:  #070c14  (Canvas, hero, footer, structural voids)
 *  - 30% Secondary: #e6ebf2  (Surfaces at low alpha, borders, typography via opacity hierarchy)
 *  - 10% Accent:    #61dca3  (Primary CTAs, key highlights, active indicators only)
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
      className="relative min-h-dvh w-full overflow-x-clip bg-[#070c14] text-[#e6ebf2]"
    >
      {/* Volumetric Top Spotlight Beam sweeping in upon Landing reveal */}
      <motion.div
        aria-hidden="true"
        initial={prefersReduced ? false : { opacity: 0, scale: 0.72, y: -40 }}
        animate={introReady ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0 }}
        transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[12] mx-auto h-[55vh] w-[90vw] max-w-4xl"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 0%, rgba(97, 220, 163, 0.19) 0%, rgba(34, 211, 238, 0.08) 42%, transparent 76%)',
        }}
      />

      {/* Official Fixed Top Navbar with scroll depth + sliding active indicator (60% Dominant · 30% Secondary · 10% Accent) */}
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b backdrop-blur-md pt-safe transition-[background-color,border-color,box-shadow] duration-300 ${
          isHeaderCompact
            ? 'border-[#e6ebf2]/18 bg-[#070c14]/96 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.9)]'
            : 'border-[#e6ebf2]/10 bg-[#070c14]/88'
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
            <span className="font-display text-xs sm:text-sm font-bold tracking-[0.16em] text-[#e6ebf2]">
              ZEN<span className="text-[#61dca3]">VORA</span>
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
                      ? 'text-[#e6ebf2]'
                      : 'text-[#e6ebf2]/68 hover:text-[#e6ebf2] hover:bg-[#e6ebf2]/[0.04]'
                  }`}
                >
                  <span>{label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="landing-active-nav"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-x-3 bottom-0.5 h-[2px] rounded-full bg-[#61dca3]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/login', { state: { allowAuthSwitch: true } })}
              className="slh-mobile-target rounded-lg border border-[#e6ebf2]/20 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs font-semibold text-[#e6ebf2] transition duration-200 hover:border-[#e6ebf2]/45 hover:bg-[#e6ebf2]/[0.07] active:scale-[0.97] touch-manipulation"
            >
              Sign In
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => openRoute('/language')}
                className="group hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#61dca3] px-4 py-2 text-xs font-bold text-[#070c14] transition duration-200 hover:brightness-110 active:scale-[0.97]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            )}
            <FullscreenMenu
              buttonClassName="slh-mobile-target relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e6ebf2]/20 bg-[#070c14]/75 text-[#e6ebf2] transition duration-200 hover:border-[#61dca3]/60 hover:text-[#61dca3] active:scale-[0.96] touch-manipulation"
            />
          </div>
        </div>

        {/* Hairline Scroll Progress Bar */}
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothScrollProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-gradient-to-r from-[#61dca3]/40 via-[#61dca3] to-[#22d3ee]"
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

        {/* Centerpiece Typography (Cinematic Reveal + Pointer & Scroll Depth Parallax) */}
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
            className="inline-flex items-center gap-2.5 rounded-full border border-[#e6ebf2]/18 bg-[#070c14]/75 px-4 py-1.5 text-xs transition hover:border-[#61dca3]/60"
            title="Click to cycle Indian script greetings"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#61dca3]" />
            <span className="font-semibold text-[#e6ebf2]">{SCRIPT_GREETINGS[activeGreeting].script}</span>
            <span className="text-[#e6ebf2]/30">·</span>
            <span className="text-[#e6ebf2]/75">
              {SCRIPT_GREETINGS[activeGreeting].translit} ({SCRIPT_GREETINGS[activeGreeting].lang})
            </span>
          </motion.button>

          {/* Combined Interactive Multilingual Heading + Paragraph Zone */}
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
              className="font-display font-bold leading-[1.08] tracking-[0.04em] text-[#e6ebf2] text-[clamp(1.45rem,1rem+4vw,5rem)] max-w-full whitespace-nowrap drop-shadow-[0_12px_36px_rgba(7,12,20,0.85)] min-h-[1.15em]"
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
                scrambleColor="#2bb673"
                loop={false}
                loopDelay={2000}
                useOriginalCharsOnly={false}
                characters={activeScramble}
                parentClassName="!whitespace-nowrap"
                className="revealed"
                encryptedClassName="encrypted"
              />
            </motion.h1>

            {/* 10% Accent precision rule */}
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0, opacity: 0 }}
              animate={introReady ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.65, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 h-[1.5px] w-40 sm:w-56 origin-center bg-gradient-to-r from-transparent via-[#61dca3] to-transparent"
            />
          </div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.45, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 flex flex-wrap justify-center gap-2"
          >
            {HERO_BADGES.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e6ebf2]/15 bg-[#070c14]/65 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e6ebf2]/80"
              >
                <Icon className="h-3 w-3 text-[#61dca3]" />
                <span>{label}</span>
              </span>
            ))}
          </motion.div>

          {/* Soap Bubble Hero CTA Buttons */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={
              introReady
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 14 }
            }
            transition={{ duration: 0.5, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="hero-bubble-scope mt-8 flex w-full max-w-md sm:max-w-none flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3"
          >
            <SoapBubbleMaterial
              glass={0.92}
              iridescence={1.4}
              filmScale={4.85}
              oilOpacity={0.9}
              oilCoverage={0.85}
              oilEdge={16}
              oilEdgeFade={1.2}
              clearCenter={0.65}
              thickness={460}
              drainage={0.35}
              swirl={0.45}
              reflectivity={1.2}
              refraction={0.14}
              dispersion={0.9}
              bevel={12}
              environment="auto"
            >
              <SoapBubbleButton
                onClick={() => openRoute('/language')}
                className="h-12 px-7 text-xs sm:text-sm font-bold text-[#e6ebf2]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#61dca3]" />
                  Get Started Free
                </span>
              </SoapBubbleButton>
              <SoapBubbleButton
                onClick={() => navigate('/login', { state: { allowAuthSwitch: true } })}
                className="h-12 px-6 text-xs sm:text-sm font-semibold text-[#e6ebf2]"
              >
                <span className="inline-flex items-center gap-2">
                  Sign In <ArrowRight className="h-4 w-4" />
                </span>
              </SoapBubbleButton>
            </SoapBubbleMaterial>
          </motion.div>
          </motion.div>
        </motion.div>

        {/* Bottom 5-Tile Quick Workspace Dock (Inverted cursor depth + scroll depth) */}
        <motion.div
          style={prefersReduced ? undefined : { x: dockShiftX, y: heroDockLift }}
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={introReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.55, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 mx-auto w-full max-w-6xl"
        >
          <motion.div
            style={prefersReduced ? undefined : { y: dockShiftY }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
          >
            {QUICK_MODULES.map(({ num, title, desc, to, icon: Icon }) => (
              <button
                key={title}
                type="button"
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                onClick={() => openRoute(to)}
                className="zv-cursor-card group relative overflow-hidden rounded-xl border border-[#e6ebf2]/14 bg-[#070c14]/78 p-4 text-left transition duration-200 hover:-translate-y-1 hover:border-[#61dca3]/50"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-[#61dca3] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[#e6ebf2]/55">{num}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#e6ebf2]/55 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#61dca3]" />
                </div>
                <div className="relative z-10 mt-2.5 flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-[#61dca3]" />
                  <h2 className="font-display text-sm font-bold text-[#e6ebf2]">{title}</h2>
                </div>
                <p className="relative z-10 mt-1 text-[11px] leading-relaxed text-[#e6ebf2]/68">{desc}</p>
              </button>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ==================== 2. KEY METRICS BAR (Count-up + Stagger) ==================== */}
      <section className="border-y border-[#e6ebf2]/10 bg-[#070c14]">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 py-14 grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
          {STATS.map((s, idx) => (
            <motion.div
              key={s.label}
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-[#e6ebf2]/[0.06] bg-[#e6ebf2]/[0.02] px-3 py-5 transition hover:border-[#61dca3]/30"
            >
              <CountUpMetric
                value={s.value}
                className="font-display text-3xl sm:text-4xl font-bold text-[#e6ebf2]"
              />
              <p className="mt-1.5 text-[11px] uppercase tracking-[0.16em] text-[#e6ebf2]/62">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Scroll-Driven Oversized Typography Section Transition */}
      <ScrollTypographyBand />

      {/* ==================== 3. CORE FEATURES (Masked Heading + Staggered Checklists) ==================== */}
      <section id="features" className="bg-[#070c14] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="max-w-2xl">
            <MaskedReveal>
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#61dca3]">Platform Modules</p>
            </MaskedReveal>
            <MaskedReveal delay={0.06} className="mt-2">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e6ebf2]">
                Everything you need to plan, learn, and organise.
              </h2>
            </MaskedReveal>
            <MaskedReveal delay={0.12} className="mt-3">
              <p className="text-sm sm:text-base text-[#e6ebf2]/72 leading-relaxed">
                Five tightly integrated tools built to stay fast, responsive, and easy to use across desktop and mobile.
              </p>
            </MaskedReveal>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {QUICK_MODULES.map(({ num, title, desc, to, icon: Icon, points }, idx) => (
              <motion.div
                key={title}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.48, delay: Math.min(idx * 0.07, 0.28), ease: [0.22, 1, 0.36, 1] }}
                className="zv-cursor-card group flex flex-col justify-between rounded-2xl border border-[#e6ebf2]/12 bg-[#e6ebf2]/[0.035] p-6 sm:p-8 transition hover:border-[#e6ebf2]/28 md:last:col-span-2"
              >
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-[#e6ebf2]/14 bg-[#e6ebf2]/[0.05] text-[#61dca3] transition-transform duration-300 group-hover:scale-110">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-tech text-xs text-[#e6ebf2]/48">{num}</span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-[#e6ebf2]">{title}</h3>
                  <p className="mt-2 text-sm text-[#e6ebf2]/72 leading-relaxed">{desc}</p>
                  <ul className="mt-5 space-y-2.5">
                    {points.map((pt, ptIdx) => (
                      <motion.li
                        key={pt}
                        initial={prefersReduced ? false : { opacity: 0, x: -8 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.1 }}
                        transition={{ duration: 0.32, delay: Math.min(ptIdx * 0.06, 0.18) }}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#e6ebf2]/85"
                      >
                        <Check className="h-4 w-4 shrink-0 mt-0.5 text-[#61dca3]" />
                        <span>{pt}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => openRoute(to)}
                  className="group/btn relative z-10 mt-7 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#61dca3] hover:text-[#e6ebf2] transition w-fit"
                >
                  <span>Open {title}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 4. MULTILINGUAL SHOWCASE ==================== */}
      <section id="languages" className="border-t border-[#e6ebf2]/10 bg-[#070c14] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <MaskedReveal>
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#61dca3]">Language Matrix</p>
              </MaskedReveal>
              <MaskedReveal delay={0.06} className="mt-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e6ebf2]">
                  Built for multilingual clarity.
                </h2>
              </MaskedReveal>
              <MaskedReveal delay={0.12} className="mt-3">
                <p className="text-sm sm:text-base text-[#e6ebf2]/72">
                  Translate, hear native HD voices, follow live captions, and practise up to six Indian languages side by side.
                </p>
              </MaskedReveal>
            </div>
            <button
              type="button"
              onClick={() => openRoute('/language')}
              className="group inline-flex items-center gap-2 rounded-lg border border-[#e6ebf2]/20 bg-[#e6ebf2]/[0.04] px-5 py-2.5 text-xs font-semibold text-[#e6ebf2] hover:border-[#61dca3]/55 hover:bg-[#e6ebf2]/[0.08] active:scale-[0.97] transition w-fit"
            >
              <span>Launch Language Matrix</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {SCRIPT_GREETINGS.map((item, idx) => (
              <motion.button
                key={item.lang}
                type="button"
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                onClick={() => openRoute('/language')}
                initial={prefersReduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.38, delay: Math.min(idx * 0.035, 0.32), ease: [0.22, 1, 0.36, 1] }}
                className="zv-cursor-card rounded-xl border border-[#e6ebf2]/12 bg-[#e6ebf2]/[0.03] p-4 text-left transition hover:-translate-y-1 hover:border-[#61dca3]/55"
              >
                <p className="relative z-10 text-lg sm:text-xl font-semibold text-[#e6ebf2]">{item.script}</p>
                <p className="relative z-10 mt-1 text-xs font-semibold text-[#61dca3]">{item.lang}</p>
                <p className="relative z-10 text-[11px] text-[#e6ebf2]/60">{item.translit}</p>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 5. HOW IT WORKS (Interactive Active Step Highlight) ==================== */}
      <section id="workflow" className="border-t border-[#e6ebf2]/10 bg-[#070c14] px-4 sm:px-8 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl">
              <MaskedReveal>
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#61dca3]">How It Works</p>
              </MaskedReveal>
              <MaskedReveal delay={0.06} className="mt-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e6ebf2]">
                  Simple daily workflow.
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
                    activeWorkflowStep === idx ? 'w-8 bg-[#61dca3]' : 'w-2.5 bg-[#e6ebf2]/25 hover:bg-[#e6ebf2]/45'
                  }`}
                  aria-label={`Highlight step ${s.step}: ${s.title}`}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((s, idx) => {
              const isSelected = activeWorkflowStep === idx;
              return (
                <motion.div
                  key={s.step}
                  onPointerEnter={() => setActiveWorkflowStep(idx)}
                  onClick={() => setActiveWorkflowStep(idx)}
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                  initial={prefersReduced ? false : { opacity: 0, y: 18, filter: 'blur(6px)' }}
                  whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className={`zv-cursor-card cursor-pointer rounded-2xl border p-6 sm:p-7 transition duration-300 ${
                    isSelected
                      ? 'border-[#61dca3]/60 bg-[#e6ebf2]/[0.06] shadow-[0_18px_48px_-20px_rgba(97,220,163,0.28)]'
                      : 'border-[#e6ebf2]/12 bg-[#e6ebf2]/[0.035] hover:border-[#e6ebf2]/30'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="font-mono-tech text-xs font-semibold text-[#61dca3]">{s.step}</span>
                    {isSelected && (
                      <motion.span
                        layoutId="workflow-step-dot"
                        className="h-2 w-2 rounded-full bg-[#61dca3]"
                      />
                    )}
                  </div>
                  <h3 className="relative z-10 mt-3 font-display text-lg font-bold text-[#e6ebf2]">{s.title}</h3>
                  <p className="relative z-10 mt-2 text-sm text-[#e6ebf2]/72 leading-relaxed">{s.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 6. CLOSING CTA BANNER ==================== */}
      <section className="border-t border-[#e6ebf2]/10 bg-[#070c14] px-4 sm:px-8 py-20">
        <motion.div
          onPointerMove={handleCardPointerMove}
          onPointerLeave={handleCardPointerLeave}
          initial={prefersReduced ? false : { opacity: 0, y: 20, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="zv-cursor-card mx-auto max-w-4xl rounded-3xl border border-[#e6ebf2]/14 bg-[#e6ebf2]/[0.04] px-6 py-14 sm:px-12 text-center space-y-5"
        >
          <MaskedReveal>
            <h2 className="relative z-10 font-display text-3xl sm:text-4xl font-bold text-[#e6ebf2]">
              Start organising and learning in one place.
            </h2>
          </MaskedReveal>
          <p className="relative z-10 mx-auto max-w-xl text-sm sm:text-base text-[#e6ebf2]/72">
            Jump straight into Zenvora Planner, Language Matrix, Camera Scanner, and Document Vault — free and ready on desktop or mobile.
          </p>
          <div className="relative z-10 pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openRoute('/language')}
              className="group inline-flex items-center gap-2 rounded-lg bg-[#61dca3] px-6 py-3 text-sm font-bold text-[#070c14] transition duration-200 hover:brightness-110 active:scale-[0.97]"
            >
              <span>Get Started Free</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/login', { state: { allowAuthSwitch: true } })}
              className="rounded-lg border border-[#e6ebf2]/20 px-6 py-3 text-sm font-semibold text-[#e6ebf2] transition duration-200 hover:bg-[#e6ebf2]/[0.08] active:scale-[0.97]"
            >
              Sign In
            </button>
          </div>
        </motion.div>
      </section>

      {/* ==================== 7. OFFICIAL FOOTER ==================== */}
      <footer className="border-t border-[#e6ebf2]/10 bg-[#070c14] px-4 sm:px-8 py-12">
        <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-lg" />
              <span className="font-display text-sm font-bold tracking-[0.16em] text-[#e6ebf2]">
                ZEN<span className="text-[#61dca3]">VORA</span>
              </span>
            </Link>
            <p className="text-xs text-[#e6ebf2]/60 leading-relaxed">
              Unified personal productivity, multilingual learning, document scanning, and private storage.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-4 text-xs">
            <div className="space-y-2">
              <p className="font-semibold uppercase tracking-[0.14em] text-[#e6ebf2]">Workspaces</p>
              <ul className="space-y-1.5 text-[#e6ebf2]/62">
                <li><button type="button" onClick={() => openRoute('/planner')} className="hover:text-[#e6ebf2] transition">Zenvora Planner</button></li>
                <li><button type="button" onClick={() => openRoute('/language')} className="hover:text-[#e6ebf2] transition">Language Matrix</button></li>
                <li><button type="button" onClick={() => openRoute('/scanner')} className="hover:text-[#e6ebf2] transition">Camera Scanner</button></li>
                <li><button type="button" onClick={() => openRoute('/vault')} className="hover:text-[#e6ebf2] transition">Document Vault</button></li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold uppercase tracking-[0.14em] text-[#e6ebf2]">Account</p>
              <ul className="space-y-1.5 text-[#e6ebf2]/62">
                <li><Link to="/login" className="hover:text-[#e6ebf2] transition">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-[#e6ebf2] transition">Create Account</Link></li>
                <li><a href="#features" className="hover:text-[#e6ebf2] transition">Features</a></li>
                <li><a href="#languages" className="hover:text-[#e6ebf2] transition">Languages</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-6xl border-t border-[#e6ebf2]/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#e6ebf2]/48">
          <p>© {new Date().getFullYear()} Zenvora. All rights reserved.</p>
          <p>Built for desktop, tablet &amp; mobile.</p>
        </div>
      </footer>
    </div>
  );
};
