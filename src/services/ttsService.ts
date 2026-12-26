import {
  countUnicodeChars,
  MAX_TTS_CHARS,
  MAX_TTS_SPEED,
  MIN_TTS_SPEED,
  type TtsProviderId,
  type TtsSynthesisRequest,
  type TtsSynthesisResult,
} from '@/types/tts';
import { normalizeBlobToWav } from '@/utils/audioWav';

const MAX_CACHE_ENTRIES = 64;

interface CacheValue {
  audioBlob: Blob;
  mimeType: string;
  sampleRate: number;
  provider: TtsProviderId;
  voiceId: string;
}

const ttsCache = new Map<string, CacheValue>();

// Fast synchronous cache key (no main-thread SHA-256 cost on every click)
function buildCacheKey(language: string, voice: string, speed: number, text: string): string {
  return `${language}|${voice}|${speed.toFixed(2)}|${text}`;
}

function setCachedEntry(key: string, value: CacheValue): void {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, value);
  if (ttsCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
}

/** Fast synchronous cache hit check so click handlers can play cached audio with zero await lag. */
export function getCachedSpeech(
  language: string,
  voice: string,
  speed: number,
  text: string
): TtsSynthesisResult | null {
  const cleanText = text.trim();
  if (!cleanText) return null;
  const clampedSpeed = Math.max(MIN_TTS_SPEED, Math.min(MAX_TTS_SPEED, Number(speed) || 1));
  const hit = ttsCache.get(buildCacheKey(language, voice, clampedSpeed, cleanText));
  if (!hit) return null;
  return {
    audioBlob: hit.audioBlob,
    mimeType: hit.mimeType,
    sampleRate: hit.sampleRate,
    provider: hit.provider,
    voiceId: hit.voiceId,
    cached: true,
    fallbackUsed: false,
    researchPreview: false,
  };
}

/** Silently warm audio cache in background so pressing Speak plays instantaneously (0ms delay). */
export async function prefetchSpeech(request: TtsSynthesisRequest): Promise<void> {
  try {
    if (getCachedSpeech(request.language, request.voice, request.speed, request.text)) return;
    await synthesizeSpeech(request);
  } catch {
    // Silent background warmup — ignore network failures
  }
}

export function clearTtsCache(): void {
  ttsCache.clear();
}

/** Lazy WAV conversion — call ONLY when user clicks Download WAV, never during live Speak playback! */
export async function convertAudioBlobToWav(
  blob: Blob,
  mimeType: string,
  sampleRate = 24000
): Promise<Blob> {
  const normalized = await normalizeBlobToWav(blob, mimeType, sampleRate);
  return normalized.blob;
}

export class TtsRequestError extends Error {
  status: number;
  code: string;
  canFallback: boolean;

  constructor(message: string, status: number, code: string, canFallback: boolean) {
    super(message);
    this.name = 'TtsRequestError';
    this.status = status;
    this.code = code;
    this.canFallback = canFallback;
  }
}

/**
 * Unified multilingual TTS synthesis adapter.
 * Plays raw audio/mpeg or audio/wav directly from POST /api/tts with ZERO AudioContext decode lag.
 * WAV encoding happens lazily only when Download WAV is requested.
 */
export async function synthesizeSpeech(
  request: TtsSynthesisRequest
): Promise<TtsSynthesisResult> {
  const cleanText = request.text.trim();
  const charCount = countUnicodeChars(cleanText);
  const clampedSpeed = Math.max(MIN_TTS_SPEED, Math.min(MAX_TTS_SPEED, Number(request.speed) || 1));

  if (!cleanText) {
    throw new TtsRequestError('Please enter text to synthesize.', 400, 'EMPTY_TEXT', false);
  }
  if (charCount > MAX_TTS_CHARS) {
    throw new TtsRequestError(
      `Text exceeds ${MAX_TTS_CHARS} characters (${charCount} entered).`,
      400,
      'TEXT_TOO_LONG',
      false
    );
  }

  const cacheKey = buildCacheKey(request.language, request.voice, clampedSpeed, cleanText);
  const hit = ttsCache.get(cacheKey);
  if (hit) {
    return {
      audioBlob: hit.audioBlob,
      mimeType: hit.mimeType,
      sampleRate: hit.sampleRate,
      provider: hit.provider,
      voiceId: hit.voiceId,
      cached: true,
      fallbackUsed: false,
      researchPreview: false,
    };
  }

  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        text: cleanText,
        language: request.language,
        voice: request.voice,
        speed: clampedSpeed,
      }),
    });

    if (!response.ok) {
      let errMsg = `TTS request failed (HTTP ${response.status}).`;
      let errCode = 'HTTP_ERROR';
      let canFallback = response.status >= 500 || response.status === 404;

      try {
        const data = (await response.json()) as { error?: string; code?: string; fallback?: string };
        if (data.error) errMsg = data.error;
        if (data.code) errCode = data.code;
        if (data.fallback === 'browser') canFallback = true;
      } catch {
        // non-JSON error body
      }

      if (response.status === 400 || response.status === 429) {
        throw new TtsRequestError(errMsg, response.status, errCode, false);
      }

      if (canFallback) {
        return {
          audioBlob: null,
          mimeType: 'audio/mpeg',
          sampleRate: 24000,
          provider: 'browser-fallback',
          voiceId: request.voice,
          cached: false,
          fallbackUsed: true,
          researchPreview: false,
          warning: errMsg,
        };
      }

      throw new TtsRequestError(errMsg, response.status, errCode, false);
    }

    const rawMime = response.headers.get('content-type') ?? 'audio/mpeg';
    const providerHeader = (response.headers.get('x-tts-provider') ?? 'neural-indic') as TtsProviderId;
    const voiceHeader = response.headers.get('x-tts-voice') ?? request.voice;
    const sampleRateHeader = Number(response.headers.get('x-sample-rate') ?? 24000) || 24000;
    const rawBlob = await response.blob();

    if (!rawBlob.size) {
      return {
        audioBlob: null,
        mimeType: 'audio/mpeg',
        sampleRate: sampleRateHeader,
        provider: 'browser-fallback',
        voiceId: request.voice,
        cached: false,
        fallbackUsed: true,
        researchPreview: false,
        warning: 'Server returned empty audio — using browser voice fallback.',
      };
    }

    setCachedEntry(cacheKey, {
      audioBlob: rawBlob,
      mimeType: rawMime,
      sampleRate: sampleRateHeader,
      provider: providerHeader,
      voiceId: voiceHeader,
    });

    return {
      audioBlob: rawBlob,
      mimeType: rawMime,
      sampleRate: sampleRateHeader,
      provider: providerHeader,
      voiceId: voiceHeader,
      cached: false,
      fallbackUsed: false,
      researchPreview: providerHeader === 'verba-custom',
    };
  } catch (err) {
    if (err instanceof TtsRequestError) throw err;
    if (err instanceof Error && err.name === 'AbortError') throw err;

    return {
      audioBlob: null,
      mimeType: 'audio/mpeg',
      sampleRate: 24000,
      provider: 'browser-fallback',
      voiceId: request.voice,
      cached: false,
      fallbackUsed: true,
      researchPreview: false,
      warning: 'Server TTS is unreachable — using browser voice fallback (WAV download disabled).',
    };
  }
}
