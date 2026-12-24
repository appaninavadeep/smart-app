import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_CHARS = 5000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const ipHits = new Map<string, number[]>();

const translateCache = new Map<string, unknown>();
const MAX_CACHE = 100;

const SUPPORTED_LANGS: Record<string, string> = {
  auto: 'Auto-detect',
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
  kn: 'Kannada',
  ta: 'Tamil',
  ml: 'Malayalam',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ur: 'Urdu',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  zh: 'Chinese',
  ko: 'Korean',
  ar: 'Arabic',
  pt: 'Portuguese',
  ru: 'Russian',
};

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

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
) {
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

function splitIntoChunks(text: string, maxLen = 1400): string[] {
  if (text.length <= maxLen) return [text];
  const paragraphs = text.split(/\n/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    const candidate = current === '' ? para : `${current}\n${para}`;
    if (candidate.length <= maxLen) {
      current = candidate;
    } else {
      if (current !== '') chunks.push(current);
      if (para.length <= maxLen) {
        current = para;
      } else {
        // Hard split very long single paragraph on sentence boundaries
        const sentences = para.match(/[^.!?।॥]+[.!?।॥]*\s*/g) ?? [para];
        let sBuf = '';
        for (const s of sentences) {
          if ((sBuf + s).length <= maxLen) {
            sBuf += s;
          } else {
            if (sBuf) chunks.push(sBuf.trimEnd());
            sBuf = s;
          }
        }
        current = sBuf.trimEnd();
      }
    }
  }
  if (current !== '') chunks.push(current);
  return chunks;
}

interface VocabOut {
  word: string;
  translated: string;
  pronunciation?: string;
  partOfSpeech?: string;
  note?: string;
}

interface GrammarOut {
  hasIssues: boolean;
  correctedText: string;
  issues: Array<{
    original: string;
    suggestion: string;
    explanation: string;
  }>;
}

interface TranslateResponsePayload {
  translatedText: string;
  detectedSourceLang: string;
  targetLang: string;
  pronunciation: string;
  difficultWords: string[];
  vocabulary: VocabOut[];
  grammar: GrammarOut;
  provider: 'ai' | 'gtx';
  tone: string;
}

/**
 * Lightweight rule-based English grammar & mechanics check used when no AI LLM key is configured.
 * Clearly honest — focuses on real mechanical issues rather than fabricating explanations.
 */
function basicGrammarCheck(text: string, sourceLang: string): GrammarOut {
  const issues: GrammarOut['issues'] = [];
  let corrected = text;

  const isLikelyEnglish = sourceLang === 'en' || /^[A-Za-z0-9\s.,!?'"():;\-–—]+$/.test(text.trim());
  if (!isLikelyEnglish) {
    return { hasIssues: false, correctedText: text, issues: [] };
  }

  // Common English typos & grammar slips
  const rules: Array<{ re: RegExp; repl: string; label: string; exp: string }> = [
    { re: /\bi\b/g, repl: 'I', label: 'i', exp: 'Capitalize the pronoun "I".' },
    { re: /\bteh\b/gi, repl: 'the', label: 'teh', exp: 'Common typo for "the".' },
    { re: /\brecieve\b/gi, repl: 'receive', label: 'recieve', exp: 'Spelling rule: "i before e except after c".' },
    { re: /\bseperate\b/gi, repl: 'separate', label: 'seperate', exp: 'Correct spelling is "separate".' },
    { re: /\bdefinately\b/gi, repl: 'definitely', label: 'definately', exp: 'Correct spelling is "definitely".' },
    { re: /\bdont\b/gi, repl: "don't", label: 'dont', exp: 'Add an apostrophe for the contraction "don\'t".' },
    { re: /\bcant\b/gi, repl: "can't", label: 'cant', exp: 'Add an apostrophe for the contraction "can\'t".' },
    { re: /\bwont\b/gi, repl: "won't", label: 'wont', exp: 'Add an apostrophe for the contraction "won\'t".' },
    { re: /\bdoesnt\b/gi, repl: "doesn't", label: 'doesnt', exp: 'Add an apostrophe for "doesn\'t".' },
    { re: /\bdidnt\b/gi, repl: "didn't", label: 'didnt', exp: 'Add an apostrophe for "didn\'t".' },
    { re: /\bhes\b/gi, repl: "he's", label: 'hes', exp: 'Use "he\'s" as a contraction for "he is".' },
    { re: /\s{2,}/g, repl: ' ', label: 'extra spaces', exp: 'Remove repeated consecutive spaces.' },
    { re: /\s+([.,!?;:])/g, repl: '$1', label: 'space before punctuation', exp: 'Remove spaces before punctuation marks.' },
  ];

  for (const r of rules) {
    const match = corrected.match(r.re);
    if (match && match.length > 0) {
      // Avoid flagging already capitalized "I"
      if (r.label === 'i' && !/\bi\b/.test(corrected)) continue;
      corrected = corrected.replace(r.re, r.repl);
      issues.push({
        original: match[0],
        suggestion: r.repl === ' ' ? 'single space' : r.repl,
        explanation: r.exp,
      });
    }
  }

  // Capitalize start of text if lowercase letter
  if (/^[a-z]/.test(corrected)) {
    const orig = corrected.slice(0, 1);
    corrected = orig.toUpperCase() + corrected.slice(1);
    issues.push({
      original: orig,
      suggestion: orig.toUpperCase(),
      explanation: 'Capitalize the first letter of a sentence.',
    });
  }

  return {
    hasIssues: issues.length > 0 && corrected !== text,
    correctedText: corrected,
    issues: issues.slice(0, 8),
  };
}

function extractKeyWords(text: string, limit = 6): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'been', 'will', 'would', 'could', 'should',
    'what', 'when', 'where', 'which', 'about', 'there', 'their', 'they', 'your', 'into', 'than', 'then',
    'them', 'some', 'very', 'just', 'like', 'also', 'only', 'more', 'most', 'over', 'such', 'after', 'before',
    'are', 'was', 'were', 'has', 'had', 'not', 'but', 'you', 'our', 'out', 'all', 'can', 'how', 'why', 'who',
  ]);
  const tokens = text
    .split(/[\s,.;:!?()[\]{}"'“”‘’/\\—–।॥、。！？-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !stop.has(w.toLowerCase()) && !/^\d+$/.test(w));

  const seen = new Set<string>();
  const picked: string[] = [];
  for (const t of tokens) {
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      picked.push(t);
    }
  }
  return picked.sort((a, b) => b.length - a.length).slice(0, limit);
}

async function callClients5Translate(
  text: string,
  sl: string,
  tl: string
): Promise<{ translated: string; detected: string; translit: string }> {
  const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(
    sl
  )}&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`;

  const resp = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SmartLifeHub/1.0)' },
  });
  if (!resp.ok) {
    throw new Error(`Fallback translation upstream returned HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as unknown;
  let translated = '';
  let detected = sl === 'auto' ? 'en' : sl;

  if (Array.isArray(data)) {
    const first = data[0];
    if (typeof first === 'string') {
      translated = data.filter((v): v is string => typeof v === 'string').join(' ');
    } else if (Array.isArray(first)) {
      if (typeof first[0] === 'string') translated = first[0];
      if (typeof first[1] === 'string' && sl === 'auto') detected = first[1];
    }
  }
  if (!translated) {
    throw new Error('Fallback translation returned an empty result');
  }
  return { translated, detected, translit: '' };
}

async function callGtxTranslate(
  text: string,
  sl: string,
  tl: string
): Promise<{ translated: string; detected: string; translit: string }> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
    sl
  )}&tl=${encodeURIComponent(tl)}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SmartLifeHub/1.0)' },
    });
    if (!resp.ok) {
      throw new Error(`Translation upstream returned HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as unknown[];
    const segs = Array.isArray(data[0]) ? (data[0] as unknown[][]) : [];
    let translated = '';
    let translit = '';
    for (const seg of segs) {
      if (typeof seg[0] === 'string') translated += seg[0];
      // dt=rm transliteration segment has null first item and string at index 2 or 3
      if (seg[0] === null) {
        if (typeof seg[2] === 'string' && seg[2].trim()) translit += (translit ? ' ' : '') + seg[2].trim();
        else if (typeof seg[3] === 'string' && seg[3].trim()) translit += (translit ? ' ' : '') + seg[3].trim();
      }
    }
    const detected = typeof data[2] === 'string' ? data[2] : sl === 'auto' ? 'en' : sl;
    if (!translated) throw new Error('Empty GTX translation');
    return { translated, detected, translit };
  } catch {
    return await callClients5Translate(text, sl, tl);
  }
}

async function translateWithAiProvider(
  text: string,
  sourceLang: string,
  targetLang: string,
  tone: string
): Promise<TranslateResponsePayload | null> {
  const apiKey = process.env.TRANSLATE_API_KEY?.trim();
  if (!apiKey) return null;

  const baseUrl = (process.env.TRANSLATE_API_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.TRANSLATE_MODEL?.trim() || 'gpt-4o-mini';

  const srcName = SUPPORTED_LANGS[sourceLang] ?? sourceLang;
  const tgtName = SUPPORTED_LANGS[targetLang] ?? targetLang;

  const systemPrompt = `You are an expert multilingual translator and language tutor.
Return STRICT JSON ONLY with keys:
- "translatedText": string (accurate, context-aware translation preserving paragraph breaks, in ${tone} tone)
- "detectedSourceLang": string (ISO 639-1 code such as "en", "te", "hi", "kn", "ta", "ml", "bn", "mr", "gu", "pa", "ur", "es", "fr", "de", "ja", "zh", "ko", "ar", "pt", "ru")
- "pronunciation": string (readable phonetic transliteration of the translated text in English letters)
- "difficultWords": string[] (up to 6 challenging words from the translated text)
- "vocabulary": array of up to 6 objects { "word": string (from original), "translated": string (in target), "pronunciation": string, "partOfSpeech": string, "note": string }
- "grammar": { "hasIssues": boolean, "correctedText": string, "issues": array of { "original": string, "suggestion": string, "explanation": string } }`;

  const userPrompt = `Source language: ${sourceLang === 'auto' ? 'Auto-detect' : srcName}
Target language: ${tgtName}
Tone: ${tone}
Text:
${text}`;

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!resp.ok) {
    throw new Error(`AI translation provider returned HTTP ${resp.status}`);
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) return null;

  const parsed = JSON.parse(content) as Partial<TranslateResponsePayload>;
  if (!parsed.translatedText) return null;

  return {
    translatedText: parsed.translatedText,
    detectedSourceLang: parsed.detectedSourceLang || (sourceLang === 'auto' ? 'en' : sourceLang),
    targetLang,
    pronunciation: parsed.pronunciation || '',
    difficultWords: Array.isArray(parsed.difficultWords) ? parsed.difficultWords.slice(0, 8) : [],
    vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.slice(0, 8) : [],
    grammar: parsed.grammar ?? { hasIssues: false, correctedText: text, issues: [] },
    provider: 'ai',
    tone,
  };
}

const LATIN_SCRIPT_LANGS = new Set(['en', 'es', 'fr', 'de', 'pt']);

async function translateWithGtxFallback(
  text: string,
  sourceLang: string,
  targetLang: string,
  tone: string
): Promise<TranslateResponsePayload> {
  const chunks = splitIntoChunks(text, 1400);
  const translatedParts: string[] = [];
  const translitParts: string[] = [];
  let detected = sourceLang === 'auto' ? 'en' : sourceLang;

  for (const chunk of chunks) {
    const res = await callGtxTranslate(chunk, sourceLang, targetLang);
    translatedParts.push(res.translated);
    if (res.translit) translitParts.push(res.translit);
    if (sourceLang === 'auto' && res.detected) detected = res.detected;
  }

  const translatedText = translatedParts.join('\n');
  const isLatinTarget = LATIN_SCRIPT_LANGS.has(targetLang);
  const pronunciation = isLatinTarget ? '' : translitParts.join(' ');

  // Extract key vocabulary from the source in a single batched upstream request (prevents 429 rate-limits)
  const keyWords = extractKeyWords(text, 6);
  const vocabulary: VocabOut[] = [];
  if (keyWords.length > 0) {
    try {
      const batch = await callGtxTranslate(keyWords.join('\n'), detected || sourceLang, targetLang);
      const translatedLines = batch.translated.split(/\r?\n/).map((s) => s.trim());
      if (translatedLines.length === keyWords.length) {
        for (let i = 0; i < keyWords.length; i++) {
          if (translatedLines[i]) {
            vocabulary.push({
              word: keyWords[i],
              translated: translatedLines[i],
            });
          }
        }
      }
    } catch {
      // Non-fatal: keep main translation even if optional vocab extraction hits upstream limits
    }
  }
  const difficultWords = translatedText
    .split(/[\s,.;:!?()[\]{}"'“”‘’/\\—–।॥、。！？-]+/)
    .filter((w) => w.length >= 6)
    .filter((w, i, arr) => arr.indexOf(w) === i)
    .slice(0, 6);

  const grammar = basicGrammarCheck(text, detected);

  return {
    translatedText,
    detectedSourceLang: detected,
    targetLang,
    pronunciation,
    difficultWords,
    vocabulary,
    grammar,
    provider: 'gtx',
    tone,
  };
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.socket?.remoteAddress) || 'local';

  const rl = isRateLimited(ip);
  if (rl.limited) {
    sendJson(
      res,
      429,
      { error: `Rate limit exceeded. Please wait ${rl.retryAfterSec}s before translating again.`, code: 'RATE_LIMIT' },
      { 'Retry-After': String(rl.retryAfterSec) }
    );
    return;
  }

  const body = await readJsonBody(req);
  if (!body) {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const sourceLang = typeof body.sourceLang === 'string' ? body.sourceLang.toLowerCase() : 'auto';
  const targetLang = typeof body.targetLang === 'string' ? body.targetLang.toLowerCase() : 'te';
  const tone =
    body.tone === 'conversational' || body.tone === 'professional' ? body.tone : 'natural';

  if (!text) {
    sendJson(res, 400, { error: 'Please enter text to translate.', code: 'EMPTY_TEXT' });
    return;
  }
  if (text.length > MAX_CHARS) {
    sendJson(res, 400, {
      error: `Text exceeds maximum length of ${MAX_CHARS} characters (${text.length} entered).`,
      code: 'TEXT_TOO_LONG',
    });
    return;
  }
  if (!SUPPORTED_LANGS[sourceLang]) {
    sendJson(res, 400, { error: `Unsupported source language: ${sourceLang}.` });
    return;
  }
  if (!SUPPORTED_LANGS[targetLang] || targetLang === 'auto') {
    sendJson(res, 400, { error: `Unsupported target language: ${targetLang}.` });
    return;
  }

  const cacheKey = `${sourceLang}|${targetLang}|${tone}|${text}`;
  const cached = translateCache.get(cacheKey);
  if (cached) {
    sendJson(res, 200, cached);
    return;
  }

  try {
    let result: TranslateResponsePayload | null = null;
    try {
      result = await translateWithAiProvider(text, sourceLang, targetLang, tone);
    } catch {
      result = null;
    }

    if (!result) {
      result = await translateWithGtxFallback(text, sourceLang, targetLang, tone);
    }

    if (translateCache.size >= MAX_CACHE) {
      const oldest = translateCache.keys().next().value;
      if (oldest) translateCache.delete(oldest);
    }
    translateCache.set(cacheKey, result);
    sendJson(res, 200, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Translation failed.';
    sendJson(res, 502, {
      error: `Translation service error: ${message}. Please try again shortly.`,
      code: 'UPSTREAM_ERROR',
    });
  }
}
