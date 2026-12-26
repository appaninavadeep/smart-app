import { LANGUAGE_MAP, type LanguageCode } from '@/types';
import { getVerbaConfig, speakWithVerba, stopVerbaAudio, VERBA_SUPPORTED_LANGS } from '@/services/verbaTts';
import { getCachedSpeech, prefetchSpeech, synthesizeSpeech } from '@/services/ttsService';

const TTS_LANG_SET = new Set([
  'en', 'hi', 'kn', 'ta', 'te', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as',
]);

function toTtsLang(lang: LanguageCode): 'en' | 'hi' | 'kn' | 'ta' | 'te' | 'ml' | 'bn' | 'mr' | 'gu' | 'pa' | 'or' | 'as' {
  return (TTS_LANG_SET.has(lang) ? lang : 'hi') as 'en' | 'hi' | 'kn' | 'ta' | 'te' | 'ml' | 'bn' | 'mr' | 'gu' | 'pa' | 'or' | 'as';
}

/** Pre-warms audio silently so Speak responds instantaneously when pressed. */
export function prefetchLessonSpeech(
  items: Array<{ text: string; lang: LanguageCode; rate?: number }>
): void {
  if (typeof window === 'undefined') return;
  const verbaCfg = getVerbaConfig();
  for (const item of items) {
    if (!item.text?.trim()) continue;
    const rate = Math.max(0.75, Math.min(1.5, item.rate ?? 0.92));
    const ttsLang = toTtsLang(item.lang);
    const voiceId = `${item.lang}_${verbaCfg.gender}`;
    void prefetchSpeech({ text: item.text, language: ttsLang, voice: voiceId, speed: rate });
  }
}

export interface SpeechResult {
  ok: boolean;
  mode: 'neural-indic' | 'verba-tts' | 'native' | 'native-cloud' | 'fallback-devanagari' | 'unavailable';
  voiceName?: string;
  message?: string;
}

// Reusable single HTMLAudioElement unlocked synchronously inside click handlers
let sharedAudio: HTMLAudioElement | null = null;
let activeNeuralObjectUrl: string | null = null;
let activeNeuralAbort: AbortController | null = null;

function getSharedAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

function stopNeuralAudio(): void {
  if (activeNeuralAbort) {
    activeNeuralAbort.abort();
    activeNeuralAbort = null;
  }
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (activeNeuralObjectUrl) {
    URL.revokeObjectURL(activeNeuralObjectUrl);
    activeNeuralObjectUrl = null;
  }
}

// Module-level strong reference prevents Chrome/Edge GC from cutting off speech mid-utterance.
let activeUtterance: SpeechSynthesisUtterance | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list && list.length > 0) cachedVoices = list;
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    try {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        const next = window.speechSynthesis.getVoices();
        if (next && next.length > 0) cachedVoices = next;
      });
    } catch {
      window.speechSynthesis.onvoiceschanged = () => {
        const next = window.speechSynthesis.getVoices();
        if (next && next.length > 0) cachedVoices = next;
      };
    }
  }
  return cachedVoices.length > 0 ? cachedVoices : list;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
}

export function playAudioBeep(freq = 580, durationMs = 120): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    window.setTimeout(() => void ctx.close().catch(() => undefined), durationMs + 100);
  } catch {
    // ignore if audio context blocked
  }
}

export function getInstalledVoiceSummary(): { total: number; indianCodes: string[] } {
  const voices = refreshVoices();
  const indianCodes = Array.from(
    new Set(
      voices
        .filter((v) => v.lang.toLowerCase().endsWith('-in'))
        .map((v) => v.lang)
    )
  );
  return { total: voices.length, indianCodes };
}

const FEMALE_VOICE_HINTS = [
  'female', 'woman', 'swara', 'sapna', 'sobhana', 'pallavi', 'shruti', 'tanishaa',
  'aarohi', 'dhwani', 'subhasini', 'yashica', 'gul', 'neerja', 'aira', 'zira',
  'aria', 'jenny', 'natasha', 'samantha', 'veena', 'lekha', 'heera',
];
const MALE_VOICE_HINTS = [
  'male', 'man', 'madhur', 'gagan', 'midhun', 'valluvar', 'mohan', 'bashkar',
  'manohar', 'niranjan', 'sukant', 'priyom', 'salman', 'prabhat', 'david',
  'guy', 'mark', 'ravi', 'george', 'daniel', 'rishi',
];

function scoreVoiceForGender(voice: SpeechSynthesisVoice, gender: 'f' | 'm'): number {
  const n = voice.name.toLowerCase();
  const isNatural = n.includes('online') || n.includes('natural') || n.includes('neural') || n.includes('google') ? 2 : 0;
  const preferred = gender === 'f' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const opposite = gender === 'f' ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  if (preferred.some((h) => n.includes(h))) return 10 + isNatural;
  if (opposite.some((h) => n.includes(h))) return -5 + isNatural;
  return isNatural;
}

function pickBestByGender(candidates: SpeechSynthesisVoice[], gender: 'f' | 'm'): SpeechSynthesisVoice | undefined {
  if (!candidates.length) return undefined;
  return [...candidates].sort((a, b) => scoreVoiceForGender(b, gender) - scoreVoiceForGender(a, gender))[0];
}

function findBestNativeVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode,
  targetCode: string,
  gender: 'f' | 'm'
): { voice?: SpeechSynthesisVoice; mode: SpeechResult['mode'] } {
  const lcTarget = targetCode.toLowerCase();
  const meta = LANGUAGE_MAP[lang];
  const metaName = meta?.name.toLowerCase() ?? '';
  const nativeName = meta?.nativeName.toLowerCase() ?? '';

  // 1. Exact BCP-47 locale match (e.g. kn-IN, ml-IN, hi-IN, ta-IN, te-IN), preferring Male/Female Neural voice
  const exactMatches = voices.filter((v) => v.lang.toLowerCase() === lcTarget);
  if (exactMatches.length > 0) {
    return { voice: pickBestByGender(exactMatches, gender), mode: 'native' };
  }

  // 2. Language prefix match (e.g. kn, kn-*, ml-*)
  const prefixMatches = voices.filter(
    (v) =>
      v.lang.toLowerCase().startsWith(lang.toLowerCase() + '-') ||
      v.lang.toLowerCase() === lang.toLowerCase()
  );
  if (prefixMatches.length > 0) {
    return { voice: pickBestByGender(prefixMatches, gender), mode: 'native' };
  }

  // 3. Match by English or Native voice name
  const byName = voices.filter(
    (v) =>
      (metaName && v.name.toLowerCase().includes(metaName)) ||
      (nativeName && v.name.toLowerCase().includes(nativeName))
  );
  if (byName.length > 0) {
    return { voice: pickBestByGender(byName, gender), mode: 'native' };
  }

  // 4. Devanagari cousins can read native script cleanly with a Hindi voice when their own pack is absent
  if (['sa', 'kok', 'mai', 'ne', 'doi', 'brx', 'mr'].includes(lang)) {
    const hiMatches = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiMatches.length > 0) {
      return { voice: pickBestByGender(hiMatches, gender), mode: 'fallback-devanagari' };
    }
  }

  return { voice: undefined, mode: 'native-cloud' };
}

/**
 * Native-language-first speech engine.
 * Plays cached neural audio or native speech synchronously on the spot (zero lag),
 * with a fast race for cold requests and automatic background caching.
 */
export function speakText(
  nativeText: string,
  lang: LanguageCode,
  rate = 0.95,
  phoneticFallback?: string,
  onError?: (message: string) => void,
  onComplete?: () => void
): SpeechResult {
  const meta = LANGUAGE_MAP[lang];
  const verbaCfg = getVerbaConfig();
  const clampedRate = Math.max(0.75, Math.min(1.5, rate));
  const ttsLang = toTtsLang(lang);
  const voiceId = `${lang}_${verbaCfg.gender}`;

  stopNeuralAudio();
  stopVerbaAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  const playBlobImmediately = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    activeNeuralObjectUrl = url;
    const audio = getSharedAudio();
    audio.src = url;
    audio.playbackRate = clampedRate;
    audio.onended = () => {
      if (activeNeuralObjectUrl === url) {
        URL.revokeObjectURL(url);
        activeNeuralObjectUrl = null;
      }
      onComplete?.();
    };
    audio.onerror = () => {
      if (activeNeuralObjectUrl === url) {
        stopNeuralAudio();
        speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
      }
    };
    void audio.play().catch(() => {
      stopNeuralAudio();
      speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
    });
  };

  // Optional direct client Verba endpoint override if explicitly configured
  if (verbaCfg.enabled && verbaCfg.endpointUrl.trim() && VERBA_SUPPORTED_LANGS.has(lang)) {
    void speakWithVerba(nativeText, lang, clampedRate).then((res) => {
      if (!res.ok) {
        if (res.message) onError?.(res.message);
        speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
      } else {
        onComplete?.();
      }
    });
    return {
      ok: true,
      mode: 'verba-tts',
      voiceName: voiceId,
    };
  }

  // 1. INSTANT CACHE HIT -> Plays synchronously at the exact click spot (0ms!)
  const cached = getCachedSpeech(ttsLang, voiceId, clampedRate, nativeText);
  if (cached?.audioBlob) {
    playBlobImmediately(cached.audioBlob);
    return { ok: true, mode: 'neural-indic', voiceName: voiceId };
  }

  // 2. INSTANT NATIVE VOICE -> If OS/Browser already has a native voice for this script,
  // speak immediately on the spot (0ms!) while quietly warming the Neural cache for future taps.
  const voices = refreshVoices();
  const targetCode = meta?.speechCode ?? 'en-US';
  const nativeMatch = findBestNativeVoice(voices, lang, targetCode, verbaCfg.gender);
  if (nativeMatch.voice) {
    const res = speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
    void prefetchSpeech({ text: nativeText, language: ttsLang, voice: voiceId, speed: clampedRate });
    return res;
  }

  // 3. COLD NON-LOCAL SCRIPT -> Race /api/tts for up to 450ms; if still waiting, speak phonetic
  // browser voice right away so user NEVER waits in silence, and let neural TTS cache silently.
  const controller = new AbortController();
  activeNeuralAbort = controller;
  let settled = false;

  const fallbackTimer = window.setTimeout(() => {
    if (settled || controller.signal.aborted) return;
    settled = true;
    speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
    // Keep silent warmup going in background without overlapping current speech
    void prefetchSpeech({ text: nativeText, language: ttsLang, voice: voiceId, speed: clampedRate });
  }, 450);

  void synthesizeSpeech({
    text: nativeText,
    language: ttsLang,
    voice: voiceId,
    speed: clampedRate,
    signal: controller.signal,
  })
    .then((result) => {
      window.clearTimeout(fallbackTimer);
      if (settled || controller.signal.aborted) return;
      settled = true;
      if (result.fallbackUsed || !result.audioBlob) {
        if (result.warning) onError?.(result.warning);
        speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
        return;
      }
      playBlobImmediately(result.audioBlob);
    })
    .catch((err) => {
      window.clearTimeout(fallbackTimer);
      if (settled || (err instanceof Error && err.name === 'AbortError')) return;
      settled = true;
      speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback, onComplete);
    });

  return {
    ok: true,
    mode: 'neural-indic',
    voiceName: voiceId,
  };
}

function findEnglishFallbackVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ??
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    voices[0]
  );
}

function speakWithNativeBrowser(
  nativeText: string,
  lang: LanguageCode,
  rate = 0.9,
  phoneticFallback?: string,
  onComplete?: () => void
): SpeechResult {
  stopVerbaAudio();
  const meta = LANGUAGE_MAP[lang];
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    playAudioBeep(440, 140);
    onComplete?.();
    return {
      ok: false,
      mode: 'unavailable',
      message: 'Speech synthesis is not supported on this browser. Please read the native script and caption.',
    };
  }

  const synth = window.speechSynthesis;
  const targetCode = meta?.speechCode ?? 'en-US';
  const voices = refreshVoices();

  try {
    if (synth.paused) synth.resume();
  } catch {
    // ignore
  }

  const gender = getVerbaConfig().gender;
  const match = findBestNativeVoice(voices, lang, targetCode, gender);

  let spokenText = nativeText;
  let spokenLang = match.voice?.lang || targetCode;
  let selectedVoice = match.voice;
  let usedPhoneticFallback = false;

  // On Windows Chrome (which only ships en-US David/Zira), feeding raw Indic Unicode into a missing
  // voice produces COMPLETE SILENCE. When no native voice is installed, speak the phonetic caption
  // aloud so every Speak button always produces clear audible pronunciation.
  if (!selectedVoice && lang !== 'en' && phoneticFallback?.trim()) {
    const enCandidates = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const enVoice = pickBestByGender(enCandidates, gender) ?? findEnglishFallbackVoice(voices);
    spokenText = phoneticFallback.trim();
    spokenLang = enVoice?.lang ?? 'en-US';
    selectedVoice = enVoice;
    usedPhoneticFallback = true;
  }

  const utterance = new SpeechSynthesisUtterance(spokenText);
  utterance.lang = spokenLang;
  utterance.rate = Math.max(0.5, Math.min(1.4, rate));
  utterance.pitch = 1;
  utterance.volume = 1;
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }

  activeUtterance = utterance;
  utterance.onend = () => {
    if (activeUtterance === utterance) activeUtterance = null;
    onComplete?.();
  };
  utterance.onerror = () => {
    if (activeUtterance === utterance) activeUtterance = null;
    onComplete?.();
  };

  const dispatchSpeak = () => {
    try {
      synth.resume();
      synth.speak(utterance);
    } catch {
      playAudioBeep(440, 120);
      onComplete?.();
    }
  };

  if (synth.speaking || synth.pending) {
    synth.cancel();
    window.setTimeout(dispatchSpeak, 60);
  } else {
    dispatchSpeak();
  }

  if (match.mode === 'fallback-devanagari') {
    return {
      ok: true,
      mode: 'fallback-devanagari',
      voiceName: match.voice?.name,
      message: `Speaking ${meta.name} native script using ${match.voice?.name ?? 'hi-IN'} voice.`,
    };
  }
  if (usedPhoneticFallback) {
    return {
      ok: true,
      mode: 'native-cloud',
      voiceName: selectedVoice?.name,
      message: `No ${meta.name} (${targetCode}) voice installed on this PC — speaking phonetic "${spokenText}". Open in Microsoft Edge for free built-in native Indian voices!`,
    };
  }
  if (match.mode === 'native-cloud' && lang !== 'en') {
    return {
      ok: true,
      mode: 'native-cloud',
      message: `No ${meta.name} (${targetCode}) voice installed on this PC. Open in Microsoft Edge or install the speech pack in Windows Settings.`,
    };
  }
  return { ok: true, mode: 'native', voiceName: match.voice?.name };
}

// Dedicated sound-effect audio players (never interrupt or get cancelled by lesson TTS)
let winAudioEl: HTMLAudioElement | null = null;
let stageWinAudioEl: HTMLAudioElement | null = null;
let unitTransitionAudioEl: HTMLAudioElement | null = null;
let quizRightAudioEl: HTMLAudioElement | null = null;
let quizWrongAudioEl: HTMLAudioElement | null = null;
let ghostTapAudioEl: HTMLAudioElement | null = null;
let stageTapAudioEl: HTMLAudioElement | null = null;
let levelTapAudioEl: HTMLAudioElement | null = null;

function ensureAudio(cur: HTMLAudioElement | null, src: string, volume: number): HTMLAudioElement {
  if (cur) return cur;
  const el = new Audio(src);
  el.preload = 'auto';
  el.volume = volume;
  return el;
}

function playEffect(el: HTMLAudioElement | null, fallbackHz: number, durationMs = 140, rate = 1): void {
  if (typeof window === 'undefined') return;
  try {
    if (!el) {
      playAudioBeep(fallbackHz, durationMs);
      return;
    }
    el.playbackRate = rate;
    el.currentTime = 0;
    void el.play().catch(() => {
      playAudioBeep(fallbackHz, durationMs);
    });
  } catch {
    playAudioBeep(fallbackHz, durationMs);
  }
}

export function preloadLevelWinSound(): void {
  if (typeof window === 'undefined') return;
  try {
    winAudioEl = ensureAudio(winAudioEl, '/sounds/level-win.mp3', 0.85);
    stageWinAudioEl = ensureAudio(stageWinAudioEl, '/sounds/stage-win.mp3', 0.88);
    unitTransitionAudioEl = ensureAudio(unitTransitionAudioEl, '/sounds/unit-transition.mp3', 0.9);
    quizRightAudioEl = ensureAudio(quizRightAudioEl, '/sounds/quiz-right.mp3', 0.88);
    quizWrongAudioEl = ensureAudio(quizWrongAudioEl, '/sounds/quiz-wrong.mp3', 0.85);
    ghostTapAudioEl = ensureAudio(ghostTapAudioEl, '/sounds/ghost-tap.mp3', 0.85);
    stageTapAudioEl = ensureAudio(stageTapAudioEl, '/sounds/stage-tap.mp3', 0.85);
    levelTapAudioEl = ensureAudio(levelTapAudioEl, '/sounds/stage-tap.mp3', 0.8);
  } catch {
    // ignore audio init error
  }
}

export function playLevelWinSound(): void {
  preloadLevelWinSound();
  playEffect(winAudioEl, 784, 140);
}

export function playStageWinSound(): void {
  preloadLevelWinSound();
  playEffect(stageWinAudioEl, 880, 160);
}

export function playQuizRightSound(): void {
  preloadLevelWinSound();
  playEffect(quizRightAudioEl, 988, 150);
}

export function playQuizWrongSound(): void {
  preloadLevelWinSound();
  playEffect(quizWrongAudioEl, 260, 180);
}

export function playGhostTapSound(): void {
  preloadLevelWinSound();
  playEffect(ghostTapAudioEl, 1046, 160);
}

export function playStageTapSound(): void {
  preloadLevelWinSound();
  playEffect(stageTapAudioEl, 740, 100);
}

export function playLevelTapSound(): void {
  preloadLevelWinSound();
  playEffect(levelTapAudioEl, 880, 90, 1.25);
}

export function playUnitTransitionSound(ifNotPlaying = false): void {
  if (typeof window === 'undefined') return;
  try {
    if (!unitTransitionAudioEl) {
      unitTransitionAudioEl = new Audio('/sounds/unit-transition.mp3');
      unitTransitionAudioEl.preload = 'auto';
      unitTransitionAudioEl.volume = 0.9;
    }
    if (ifNotPlaying && !unitTransitionAudioEl.paused && !unitTransitionAudioEl.ended) {
      return;
    }
    unitTransitionAudioEl.currentTime = 0;
    void unitTransitionAudioEl.play().catch(() => {
      playAudioBeep(988, 180);
    });
  } catch {
    playAudioBeep(988, 180);
  }
}

export function stopUnitTransitionSound(): void {
  if (typeof window === 'undefined' || !unitTransitionAudioEl) return;
  try {
    unitTransitionAudioEl.pause();
    unitTransitionAudioEl.currentTime = 0;
  } catch {
    // ignore stop error
  }
}

export function testAudioOutput(): SpeechResult {
  playAudioBeep(660, 130);
  return speakText('Sound is working! Native language pronunciation is enabled.', 'en', 0.95);
}
