import type { MatrixLangCode, MatrixTone, MatrixTranslateResult } from '@/types/matrix';
import { useStatusStore } from '@/stores/useStatusStore';

const MAX_CLIENT_CACHE = 40;
const clientCache = new Map<string, MatrixTranslateResult>();

export class TranslateApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'TranslateApiError';
    this.status = status;
    this.code = code;
  }
}

export async function translateText(params: {
  text: string;
  sourceLang: MatrixLangCode;
  targetLang: MatrixLangCode;
  tone: MatrixTone;
  signal?: AbortSignal;
}): Promise<MatrixTranslateResult> {
  const cleanText = params.text.trim();
  if (!cleanText) {
    throw new TranslateApiError('Please enter text to translate.', 400, 'EMPTY_TEXT');
  }
  if (cleanText.length > 5000) {
    throw new TranslateApiError(
      `Text exceeds 5,000 characters (${cleanText.length} entered).`,
      400,
      'TEXT_TOO_LONG'
    );
  }

  const key = `${params.sourceLang}|${params.targetLang}|${params.tone}|${cleanText}`;
  const hit = clientCache.get(key);
  if (hit) return hit;

  let response: Response;
  try {
    response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        text: cleanText,
        sourceLang: params.sourceLang,
        targetLang: params.targetLang,
        tone: params.tone,
      }),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    useStatusStore.getState().reportNetworkFailure(err);
    throw new TranslateApiError(
      'Unable to reach the translation service. Check your internet connection and retry.',
      0,
      'NETWORK_ERROR'
    );
  }
  useStatusStore.getState().reportNetworkSuccess();

  if (!response.ok) {
    let msg = `Translation failed (HTTP ${response.status}).`;
    let code = 'HTTP_ERROR';
    try {
      const err = (await response.json()) as { error?: string; code?: string };
      if (err.error) msg = err.error;
      if (err.code) code = err.code;
    } catch {
      // ignore non-JSON body
    }
    throw new TranslateApiError(msg, response.status, code);
  }

  const data = (await response.json()) as MatrixTranslateResult;
  if (clientCache.size >= MAX_CLIENT_CACHE) {
    const oldest = clientCache.keys().next().value;
    if (oldest) clientCache.delete(oldest);
  }
  clientCache.set(key, data);
  return data;
}

export function downloadTranslationTxt(params: {
  sourceText: string;
  translatedText: string;
  sourceLabel: string;
  targetLabel: string;
  pronunciation?: string;
}): void {
  const lines = [
    `ZENVORA — AI LANGUAGE MATRIX`,
    `Date: ${new Date().toLocaleString()}`,
    `Direction: ${params.sourceLabel} → ${params.targetLabel}`,
    ``,
    `--- ORIGINAL (${params.sourceLabel}) ---`,
    params.sourceText,
    ``,
    `--- TRANSLATION (${params.targetLabel}) ---`,
    params.translatedText,
  ];
  if (params.pronunciation?.trim()) {
    lines.push('', '--- PRONUNCIATION GUIDE ---', params.pronunciation.trim());
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `translation-${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function readSupportedTextFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (!name.endsWith('.txt') && !name.endsWith('.md') && !name.endsWith('.csv') && !file.type.startsWith('text/')) {
    throw new Error('Please upload a plain text file (.txt, .md, or .csv).');
  }
  if (file.size > 512 * 1024) {
    throw new Error('File is too large. Please upload a text file under 512 KB.');
  }
  const raw = await file.text();
  return raw.slice(0, 5000);
}
