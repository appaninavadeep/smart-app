import type { LanguageCode } from '@/types';

export type VerbaGender = 'f' | 'm';

export interface VerbaVoice {
  id: string;
  index: number;
  language: LanguageCode;
  gender: VerbaGender;
  name: string;
}

/**
 * Official Verba-TTS-Indic-Zero (PiVo-Multi-1.8M) voice catalog.
 * 12 languages × 2 voices (female & male) = 24 voices at 16 kHz.
 * Reference: https://verba-tts.suryatk.in/manifest.json
 */
export const VERBA_VOICES: VerbaVoice[] = [
  { id: 'en_f', index: 0, language: 'en', gender: 'f', name: 'English Female' },
  { id: 'en_m', index: 1, language: 'en', gender: 'm', name: 'English Male' },
  { id: 'kn_f', index: 2, language: 'kn', gender: 'f', name: 'Kannada Female' },
  { id: 'kn_m', index: 3, language: 'kn', gender: 'm', name: 'Kannada Male' },
  { id: 'hi_f', index: 4, language: 'hi', gender: 'f', name: 'Hindi Female' },
  { id: 'hi_m', index: 5, language: 'hi', gender: 'm', name: 'Hindi Male' },
  { id: 'te_f', index: 6, language: 'te', gender: 'f', name: 'Telugu Female' },
  { id: 'te_m', index: 7, language: 'te', gender: 'm', name: 'Telugu Male' },
  { id: 'ta_f', index: 8, language: 'ta', gender: 'f', name: 'Tamil Female' },
  { id: 'ta_m', index: 9, language: 'ta', gender: 'm', name: 'Tamil Male' },
  { id: 'bn_f', index: 10, language: 'bn', gender: 'f', name: 'Bengali Female' },
  { id: 'bn_m', index: 11, language: 'bn', gender: 'm', name: 'Bengali Male' },
  { id: 'mr_f', index: 12, language: 'mr', gender: 'f', name: 'Marathi Female' },
  { id: 'mr_m', index: 13, language: 'mr', gender: 'm', name: 'Marathi Male' },
  { id: 'gu_f', index: 14, language: 'gu', gender: 'f', name: 'Gujarati Female' },
  { id: 'gu_m', index: 15, language: 'gu', gender: 'm', name: 'Gujarati Male' },
  { id: 'pa_f', index: 16, language: 'pa', gender: 'f', name: 'Punjabi Female' },
  { id: 'pa_m', index: 17, language: 'pa', gender: 'm', name: 'Punjabi Male' },
  { id: 'ml_f', index: 18, language: 'ml', gender: 'f', name: 'Malayalam Female' },
  { id: 'ml_m', index: 19, language: 'ml', gender: 'm', name: 'Malayalam Male' },
  { id: 'or_f', index: 20, language: 'or', gender: 'f', name: 'Odia Female' },
  { id: 'or_m', index: 21, language: 'or', gender: 'm', name: 'Odia Male' },
  { id: 'as_f', index: 22, language: 'as', gender: 'f', name: 'Assamese Female' },
  { id: 'as_m', index: 23, language: 'as', gender: 'm', name: 'Assamese Male' },
];

export const VERBA_SUPPORTED_LANGS = new Set<LanguageCode>([
  'en', 'kn', 'hi', 'te', 'ta', 'bn', 'mr', 'gu', 'pa', 'ml', 'or', 'as',
]);

export const VERBA_DEMO_URL = 'https://verba-tts.suryatk.in/';

const LS_ENDPOINT_KEY = 'slh-verba-tts-url';
const LS_GENDER_KEY = 'slh-verba-tts-gender';
const LS_ENABLED_KEY = 'slh-verba-tts-enabled';

export interface VerbaConfig {
  endpointUrl: string;
  gender: VerbaGender;
  enabled: boolean;
}

export function getVerbaConfig(): VerbaConfig {
  const envUrl = (import.meta.env.VITE_VERBA_TTS_URL as string | undefined)?.trim() ?? '';
  if (typeof window === 'undefined') {
    return { endpointUrl: envUrl, gender: 'f', enabled: Boolean(envUrl) };
  }
  try {
    const storedUrl = window.localStorage.getItem(LS_ENDPOINT_KEY)?.trim() ?? '';
    const storedGender = window.localStorage.getItem(LS_GENDER_KEY);
    const storedEnabled = window.localStorage.getItem(LS_ENABLED_KEY);
    const endpointUrl = storedUrl || envUrl;
    return {
      endpointUrl,
      gender: storedGender === 'm' ? 'm' : 'f',
      enabled: storedEnabled !== null ? storedEnabled === 'true' : Boolean(endpointUrl),
    };
  } catch {
    return { endpointUrl: envUrl, gender: 'f', enabled: Boolean(envUrl) };
  }
}

export function saveVerbaConfig(patch: Partial<VerbaConfig>): VerbaConfig {
  const current = getVerbaConfig();
  const next: VerbaConfig = { ...current, ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LS_ENDPOINT_KEY, next.endpointUrl.trim());
      window.localStorage.setItem(LS_GENDER_KEY, next.gender);
      window.localStorage.setItem(LS_ENABLED_KEY, String(next.enabled));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getVerbaVoiceForLanguage(lang: LanguageCode, gender: VerbaGender): VerbaVoice | null {
  if (!VERBA_SUPPORTED_LANGS.has(lang)) return null;
  return VERBA_VOICES.find((v) => v.language === lang && v.gender === gender) ?? null;
}

// In-memory audio blob URL cache so replaying any word/sentence is instant.
const audioCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;

export function stopVerbaAudio(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
}

/**
 * Calls a user-configured Verba-TTS-Indic-Zero compatible HTTP endpoint.
 * Accepts either:
 *   - POST JSON `{ text, voice, language, speed }` returning audio/wav or audio/mpeg
 *   - or OpenAI-compatible `/v1/audio/speech` returning audio bytes.
 */
export async function speakWithVerba(
  text: string,
  lang: LanguageCode,
  rate = 0.95
): Promise<{ ok: boolean; voiceId?: string; message?: string }> {
  const cfg = getVerbaConfig();
  if (!cfg.enabled) {
    return { ok: false, message: 'Verba-TTS-Indic-Zero is turned off.' };
  }
  const voice = getVerbaVoiceForLanguage(lang, cfg.gender);
  if (!voice) {
    return {
      ok: false,
      message: `${lang.toUpperCase()} is outside Verba-TTS-Indic-Zero's 12 languages — using native device voice.`,
    };
  }
  const rawUrl = cfg.endpointUrl.trim();
  if (!rawUrl) {
    return {
      ok: false,
      message: 'No Verba-TTS-Indic-Zero server URL configured yet — set VITE_VERBA_TTS_URL or paste your self-hosted endpoint in Voice Settings.',
    };
  }

  const endpoint = rawUrl.replace(/\/+$/, '');
  const cacheKey = `${endpoint}|${voice.id}|${rate.toFixed(2)}|${text}`;
  let objectUrl = audioCache.get(cacheKey);

  if (!objectUrl) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      const isOpenAiCompat = endpoint.endsWith('/audio/speech');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(
          isOpenAiCompat
            ? {
                model: 'verba-tts-indic-zero',
                input: text,
                voice: voice.id,
                speed: Math.max(0.5, Math.min(1.5, rate)),
                response_format: 'wav',
              }
            : {
                text,
                language: lang,
                voice: voice.id,
                speed: Math.max(0.5, Math.min(1.5, rate)),
              }
        ),
      });
      window.clearTimeout(timeout);

      if (!res.ok) {
        return {
          ok: false,
          voiceId: voice.id,
          message: `Verba endpoint returned HTTP ${res.status}. Falling back to native device voice.`,
        };
      }

      const contentType = res.headers.get('content-type') ?? '';
      let blob: Blob;
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { audioUrl?: string; url?: string; audio_base64?: string };
        if (data.audioUrl || data.url) {
          objectUrl = data.audioUrl || data.url;
        } else if (data.audio_base64) {
          const bin = atob(data.audio_base64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          blob = new Blob([bytes], { type: 'audio/wav' });
          objectUrl = URL.createObjectURL(blob);
        } else {
          return { ok: false, message: 'Verba endpoint returned JSON without audio data.' };
        }
      } else {
        blob = await res.blob();
        if (!blob.size) {
          return { ok: false, message: 'Verba endpoint returned empty audio.' };
        }
        objectUrl = URL.createObjectURL(blob);
      }

      if (objectUrl) {
        audioCache.set(cacheKey, objectUrl);
        if (audioCache.size > 64) {
          const firstKey = audioCache.keys().next().value;
          if (firstKey) {
            const oldUrl = audioCache.get(firstKey);
            if (oldUrl?.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
            audioCache.delete(firstKey);
          }
        }
      }
    } catch (err) {
      return {
        ok: false,
        voiceId: voice.id,
        message:
          err instanceof Error
            ? `Could not reach Verba-TTS server (${err.message}). Using native device voice.`
            : 'Could not reach Verba-TTS server. Using native device voice.',
      };
    }
  }

  if (!objectUrl) return { ok: false, message: 'Failed to prepare Verba audio.' };

  stopVerbaAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  try {
    const audio = new Audio(objectUrl);
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
    };
    await audio.play();
    return {
      ok: true,
      voiceId: voice.id,
      message: `Playing Verba-TTS-Indic-Zero (${voice.name})`,
    };
  } catch (err) {
    return {
      ok: false,
      voiceId: voice.id,
      message:
        err instanceof Error
          ? `Audio playback blocked (${err.message}).`
          : 'Audio playback blocked by browser.',
    };
  }
}

export async function pingVerbaEndpoint(url: string): Promise<{ ok: boolean; message: string }> {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    return { ok: false, message: 'Please enter a Verba-TTS-Indic-Zero endpoint URL first.' };
  }
  const res = await speakWithVerba('ನಮಸ್ಕಾರ', 'kn', 0.95);
  if (res.ok) {
    return { ok: true, message: `Connected! Playing Verba-TTS-Indic-Zero (${res.voiceId}).` };
  }
  return { ok: false, message: res.message ?? 'Could not connect to endpoint.' };
}
