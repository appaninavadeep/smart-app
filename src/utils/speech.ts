import { LANGUAGE_MAP, type LanguageCode } from '@/types';
import { getVerbaConfig, speakWithVerba, stopVerbaAudio, VERBA_SUPPORTED_LANGS } from '@/services/verbaTts';
import { synthesizeSpeech } from '@/services/ttsService';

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
 * Always speaks the authentic NATIVE SCRIPT text with the language's exact BCP-47 locale
 * (kn-IN, ml-IN, hi-IN, ta-IN, te-IN, etc.) — never silently substituting English captions.
 */
export function speakText(
  nativeText: string,
  lang: LanguageCode,
  rate = 0.95,
  phoneticFallback?: string,
  onError?: (message: string) => void
): SpeechResult {
  const meta = LANGUAGE_MAP[lang];
  const verbaCfg = getVerbaConfig();
  const clampedRate = Math.max(0.75, Math.min(1.5, rate));

  stopNeuralAudio();
  stopVerbaAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  // Optional direct client Verba endpoint override if explicitly configured
  if (verbaCfg.enabled && verbaCfg.endpointUrl.trim() && VERBA_SUPPORTED_LANGS.has(lang)) {
    void speakWithVerba(nativeText, lang, clampedRate).then((res) => {
      if (!res.ok) {
        if (res.message) onError?.(res.message);
        speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback);
      }
    });
    return {
      ok: true,
      mode: 'verba-tts',
      voiceName: `${lang}_${verbaCfg.gender}`,
      message: `Verba-TTS (${meta?.name ?? lang} ${verbaCfg.gender === 'f' ? 'Female' : 'Male'})`,
    };
  }

  // Primary: Studio-grade Neural Indian Male/Female voices via POST /api/tts (zero API key!)
  const controller = new AbortController();
  activeNeuralAbort = controller;
  const voiceId = `${lang}_${verbaCfg.gender}`;

  void synthesizeSpeech({
    text: nativeText,
    language: (['en', 'hi', 'kn', 'ta', 'te', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as'].includes(lang)
      ? lang
      : 'hi') as 'en' | 'hi' | 'kn' | 'ta' | 'te' | 'ml' | 'bn' | 'mr' | 'gu' | 'pa' | 'or' | 'as',
    voice: voiceId,
    speed: clampedRate,
    signal: controller.signal,
  })
    .then(async (result) => {
      if (controller.signal.aborted) return;
      if (result.fallbackUsed || !result.audioBlob) {
        if (result.warning) onError?.(result.warning);
        speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback);
        return;
      }
      const url = URL.createObjectURL(result.audioBlob);
      activeNeuralObjectUrl = url;
      const audio = getSharedAudio();
      audio.src = url;
      audio.playbackRate = clampedRate;
      audio.onended = () => {
        if (activeNeuralObjectUrl === url) {
          URL.revokeObjectURL(url);
          activeNeuralObjectUrl = null;
        }
      };
      audio.onerror = () => {
        if (activeNeuralObjectUrl === url) {
          stopNeuralAudio();
          onError?.('Audio playback failed — using browser fallback voice.');
          speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback);
        }
      };
      try {
        await audio.play();
      } catch (playErr) {
        stopNeuralAudio();
        onError?.(
          playErr instanceof Error
            ? `Browser blocked audio playback (${playErr.message}). Click Speak again.`
            : 'Browser blocked audio playback. Click Speak again.'
        );
      }
    })
    .catch((err) => {
      if (err instanceof Error && err.name === 'AbortError') return;
      onError?.(
        err instanceof Error
          ? `Voice server error (${err.message}) — using browser fallback.`
          : 'Voice server unreachable — using browser fallback.'
      );
      speakWithNativeBrowser(nativeText, lang, clampedRate, phoneticFallback);
    });

  return {
    ok: true,
    mode: 'neural-indic',
    voiceName: voiceId,
    message: `Loading ${meta?.name ?? lang} (${verbaCfg.gender === 'f' ? 'Female' : 'Male'} Neural Voice)…`,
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
  phoneticFallback?: string
): SpeechResult {
  stopVerbaAudio();
  const meta = LANGUAGE_MAP[lang];
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    playAudioBeep(440, 140);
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
  };
  utterance.onerror = () => {
    if (activeUtterance === utterance) activeUtterance = null;
  };

  const dispatchSpeak = () => {
    try {
      synth.resume();
      synth.speak(utterance);
    } catch {
      playAudioBeep(440, 120);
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

export function testAudioOutput(): SpeechResult {
  playAudioBeep(660, 130);
  return speakText('Sound is working! Native language pronunciation is enabled.', 'en', 0.95);
}
