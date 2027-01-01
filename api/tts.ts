import type { IncomingMessage, ServerResponse } from 'node:http';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ALLOWED_LANGS = new Set([
  'en', 'hi', 'kn', 'ta', 'te', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', 'sa', 'kok', 'mai', 'ne', 'doi', 'brx',
  'es', 'fr', 'de', 'ja', 'zh', 'ko', 'ar', 'pt', 'ru',
]);

// High-quality Microsoft Neural voices (Male & Female) — zero API key required!
const NEURAL_VOICE_MAP: Record<string, { f: string; m: string }> = {
  en: { f: 'en-IN-NeerjaNeural', m: 'en-IN-PrabhatNeural' },
  hi: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  kn: { f: 'kn-IN-SapnaNeural', m: 'kn-IN-GaganNeural' },
  ta: { f: 'ta-IN-PallaviNeural', m: 'ta-IN-ValluvarNeural' },
  te: { f: 'te-IN-ShrutiNeural', m: 'te-IN-MohanNeural' },
  ml: { f: 'ml-IN-SobhanaNeural', m: 'ml-IN-MidhunNeural' },
  bn: { f: 'bn-IN-TanishaaNeural', m: 'bn-IN-BashkarNeural' },
  mr: { f: 'mr-IN-AarohiNeural', m: 'mr-IN-ManoharNeural' },
  gu: { f: 'gu-IN-DhwaniNeural', m: 'gu-IN-NiranjanNeural' },
  ur: { f: 'ur-IN-GulNeural', m: 'ur-IN-SalmanNeural' },
  // Regional script cousins mapped to closest accurate Neural Indian voice
  pa: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  or: { f: 'bn-IN-TanishaaNeural', m: 'bn-IN-BashkarNeural' },
  as: { f: 'bn-IN-TanishaaNeural', m: 'bn-IN-BashkarNeural' },
  sa: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  kok: { f: 'mr-IN-AarohiNeural', m: 'mr-IN-ManoharNeural' },
  mai: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  ne: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  doi: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  brx: { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  // Global languages
  es: { f: 'es-ES-ElviraNeural', m: 'es-ES-AlvaroNeural' },
  fr: { f: 'fr-FR-DeniseNeural', m: 'fr-FR-HenriNeural' },
  de: { f: 'de-DE-KatjaNeural', m: 'de-DE-ConradNeural' },
  ja: { f: 'ja-JP-NanamiNeural', m: 'ja-JP-KeitaNeural' },
  zh: { f: 'zh-CN-XiaoxiaoNeural', m: 'zh-CN-YunxiNeural' },
  ko: { f: 'ko-KR-SunHiNeural', m: 'ko-KR-InJoonNeural' },
  ar: { f: 'ar-SA-ZariyahNeural', m: 'ar-SA-HamedNeural' },
  pt: { f: 'pt-BR-FranciscaNeural', m: 'pt-BR-AntonioNeural' },
  ru: { f: 'ru-RU-SvetlanaNeural', m: 'ru-RU-DmitryNeural' },
};

const MAX_CHARS = 1000;
const MIN_SPEED = 0.75;
const MAX_SPEED = 1.5;

// Sliding-window in-memory rate limit (per IP, 40 requests / minute)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 40;
const ipHits = new Map<string, number[]>();

// Small server-side audio buffer cache keyed by (voice, speed, text)
const serverAudioCache = new Map<string, Buffer>();
const MAX_SERVER_CACHE = 80;

function isRateLimited(ip: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = (ipHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    ipHits.set(ip, prev);
    return { limited: true, retryAfterSec };
  }
  prev.push(now);
  ipHits.set(ip, prev);
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return { limited: false, retryAfterSec: 0 };
}

function sendJson(res: ServerResponse, status: number, payload: unknown, extraHeaders?: Record<string, string>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function speedToRatePercent(speed: number): string {
  const pct = Math.round((speed - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

function resolveNeuralVoice(language: string, voiceId: string): string {
  const entry = NEURAL_VOICE_MAP[language] ?? NEURAL_VOICE_MAP.en;
  const isMale = voiceId.toLowerCase().endsWith('_m') || voiceId.toLowerCase() === 'm';
  return isMale ? entry.m : entry.f;
}

async function synthesizeWithNeuralIndic(
  text: string,
  neuralVoice: string,
  speed: number
): Promise<Buffer> {
  const rateStr = speedToRatePercent(speed);
  const cacheKey = `${neuralVoice}|${rateStr}|${text}`;
  const cached = serverAudioCache.get(cacheKey);
  if (cached) return cached;

  const runOnce = async (): Promise<Buffer> => {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(neuralVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: rateStr });
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const buf = Buffer.concat(chunks);
      if (!buf.length) {
        throw new Error('Neural TTS returned empty audio stream.');
      }
      return buf;
    } finally {
      try {
        tts.close();
      } catch {
        // ignore close errors
      }
    }
  };

  let buf: Buffer;
  try {
    buf = await runOnce();
  } catch {
    // Cold WebSocket handshakes occasionally drop on the very first call; retry once cleanly
    buf = await runOnce();
  }

  serverAudioCache.set(cacheKey, buf);
  if (serverAudioCache.size > MAX_SERVER_CACHE) {
    const firstKey = serverAudioCache.keys().next().value;
    if (firstKey) serverAudioCache.delete(firstKey);
  }
  return buf;
}

export default async function handler(
  req: IncomingMessage & { body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST /api/tts.' }, { Allow: 'POST' });
    return;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  const rate = isRateLimited(clientIp);
  if (rate.limited) {
    sendJson(
      res,
      429,
      {
        error: `Rate limit exceeded. Please wait ${rate.retryAfterSec}s before generating again.`,
        code: 'RATE_LIMITED',
      },
      { 'Retry-After': String(rate.retryAfterSec) }
    );
    return;
  }

  const body = await readJsonBody(req);
  if (!body) {
    sendJson(res, 400, { error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
    return;
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  const language = typeof body.language === 'string' ? body.language.trim().toLowerCase() : '';
  const voice = typeof body.voice === 'string' ? body.voice.trim() : `${language}_f`;
  const speedNum = typeof body.speed === 'number' ? body.speed : Number(body.speed ?? 1);

  if (!rawText) {
    sendJson(res, 400, { error: 'Text input cannot be empty.', code: 'EMPTY_TEXT' });
    return;
  }
  const codePointCount = Array.from(rawText).length;
  if (codePointCount > MAX_CHARS) {
    sendJson(res, 400, {
      error: `Text is too long (${codePointCount} / ${MAX_CHARS} characters max).`,
      code: 'TEXT_TOO_LONG',
    });
    return;
  }
  if (!ALLOWED_LANGS.has(language)) {
    sendJson(res, 400, {
      error: `Unsupported language "${language}".`,
      code: 'UNSUPPORTED_LANGUAGE',
    });
    return;
  }
  if (!Number.isFinite(speedNum) || speedNum < MIN_SPEED || speedNum > MAX_SPEED) {
    sendJson(res, 400, {
      error: `Speed must be between ${MIN_SPEED}x and ${MAX_SPEED}x.`,
      code: 'INVALID_SPEED',
    });
    return;
  }

  const provider = (process.env.TTS_PROVIDER ?? '').trim().toLowerCase();
  const verbaEndpoint = (process.env.TTS_VERBA_ENDPOINT_URL ?? '').trim().replace(/\/+$/, '');
  const verbaApiKey = (process.env.TTS_VERBA_API_KEY ?? '').trim();
  const openAiBase = (process.env.TTS_OPENAI_BASE_URL ?? 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
  const openAiKey = (process.env.TTS_OPENAI_API_KEY ?? '').trim();
  const openAiModel = (process.env.TTS_OPENAI_MODEL ?? 'verba/tts-v1').trim();

  // Optional custom Verba or OpenAI-compatible override
  const useVerba = provider === 'verba-custom' && Boolean(verbaEndpoint);
  const useOpenAi = provider === 'openai-compat' && Boolean(openAiKey);

  try {
    if (useVerba || useOpenAi) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18_000);
      let upstream: Response;
      let providerLabel: string;

      if (useVerba) {
        providerLabel = 'verba-custom';
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (verbaApiKey) headers.Authorization = `Bearer ${verbaApiKey}`;
        upstream = await fetch(verbaEndpoint, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({ text: rawText, language, voice, speed: speedNum, format: 'wav' }),
        });
      } else {
        providerLabel = 'openai-compat';
        upstream = await fetch(`${openAiBase}/audio/speech`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openAiKey}` },
          signal: controller.signal,
          body: JSON.stringify({ model: openAiModel, input: rawText, voice, speed: speedNum, response_format: 'wav' }),
        });
      }
      clearTimeout(timeout);

      if (upstream.ok) {
        const contentType = upstream.headers.get('content-type') ?? 'audio/wav';
        const sampleRateHeader = upstream.headers.get('x-sample-rate') ?? '16000';
        if (contentType.includes('application/json')) {
          const json = (await upstream.json()) as { audio_base64?: string; sampleRate?: number; mimeType?: string };
          if (json.audio_base64) {
            res.statusCode = 200;
            res.setHeader('Content-Type', json.mimeType ?? 'audio/wav');
            res.setHeader('X-TTS-Provider', providerLabel);
            res.setHeader('X-Sample-Rate', String(json.sampleRate ?? sampleRateHeader));
            res.setHeader('Cache-Control', 'no-store');
            res.end(Buffer.from(json.audio_base64, 'base64'));
            return;
          }
        } else {
          const buf = Buffer.from(await upstream.arrayBuffer());
          if (buf.length) {
            res.statusCode = 200;
            res.setHeader('Content-Type', contentType);
            res.setHeader('X-TTS-Provider', providerLabel);
            res.setHeader('X-Sample-Rate', sampleRateHeader);
            res.setHeader('Cache-Control', 'no-store');
            res.end(buf);
            return;
          }
        }
      }
    }

    // Default built-in studio-grade Neural Indian voices (Male & Female, zero API key!)
    const neuralVoice = resolveNeuralVoice(language, voice);
    const mp3Buffer = await synthesizeWithNeuralIndic(rawText, neuralVoice, speedNum);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Provider', 'neural-indic');
    res.setHeader('X-TTS-Voice', neuralVoice);
    res.setHeader('X-Sample-Rate', '24000');
    res.setHeader('Cache-Control', 'no-store');
    res.end(mp3Buffer);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    sendJson(res, isAbort ? 504 : 502, {
      error: isAbort
        ? 'TTS synthesis timed out. Falling back to browser voice.'
        : err instanceof Error
        ? `TTS synthesis error: ${err.message}`
        : 'Could not synthesize audio right now.',
      code: isAbort ? 'TIMEOUT' : 'SYNTHESIS_ERROR',
      fallback: 'browser',
    });
  }
}
