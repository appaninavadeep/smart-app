import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Pause,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import {
  countUnicodeChars,
  DEFAULT_TTS_SPEED,
  getVoicesForLanguage,
  MAX_TTS_CHARS,
  MAX_TTS_SPEED,
  MIN_TTS_SPEED,
  TTS_LANGUAGE_MAP,
  TTS_LANGUAGES,
  type TtsLanguageCode,
  type TtsStatus,
} from '@/types/tts';
import { convertAudioBlobToWav, synthesizeSpeech, TtsRequestError } from '@/services/ttsService';
import { translateText } from '@/services/translateService';
import type { MatrixLangCode } from '@/types/matrix';
import { speakText } from '@/utils/speech';
import { SoapBubbleSlider } from '@/components/soap-bubble';
import { saveVerbaConfig } from '@/services/verbaTts';
import { LiveCaptions } from './LiveCaptions';
import type { LanguageCode } from '@/types';

interface VerbaTtsStudioProps {
  initialLanguage?: TtsLanguageCode;
  initialText?: string;
}

export const VerbaTtsStudio: React.FC<VerbaTtsStudioProps> = ({
  initialLanguage = 'kn',
  initialText,
}) => {
  const [language, setLanguage] = useState<TtsLanguageCode>(initialLanguage);
  const voices = useMemo(() => getVoicesForLanguage(language), [language]);
  const [voiceId, setVoiceId] = useState<string>(() => `${initialLanguage}_f`);
  const [speed, setSpeed] = useState<number>(DEFAULT_TTS_SPEED);
  const [text, setText] = useState<string>(
    () => initialText ?? TTS_LANGUAGE_MAP[initialLanguage].sampleText
  );

  const [status, setStatus] = useState<TtsStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('Ready to synthesize natural multilingual speech.');
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastProvider, setLastProvider] = useState<string | null>(null);
  const [isFallbackMode, setIsFallbackMode] = useState<boolean>(false);
  const [isCached, setIsCached] = useState<boolean>(false);
  const [autoTranslate, setAutoTranslate] = useState<boolean>(true);
  const [translatedPreview, setTranslatedPreview] = useState<{ text: string; from: string; pronunciation?: string } | null>(null);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [audioProgress, setAudioProgress] = useState<number>(0);
  const [wavUrl, setWavUrl] = useState<string | null>(null);
  const [lastBlob, setLastBlob] = useState<{ blob: Blob; mimeType: string; sampleRate: number } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const langMeta = TTS_LANGUAGE_MAP[language];
  const charCount = useMemo(() => countUnicodeChars(text), [text]);
  const overLimit = charCount > MAX_TTS_CHARS;
  const activeVoice = useMemo(
    () => voices.find((v) => v.id === voiceId) ?? voices[0],
    [voices, voiceId]
  );

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setWavUrl(null);
  }, []);

  const stopAllPlayback = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  // Keep external prop sync when a card sends text into the Studio
  useEffect(() => {
    if (initialLanguage && initialLanguage !== language) {
      setLanguage(initialLanguage);
      setVoiceId(`${initialLanguage}_f`);
    }
    if (typeof initialText === 'string' && initialText.trim()) {
      setText(initialText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLanguage, initialText]);

  // Strict cleanup on unmount
  useEffect(() => {
    return () => {
      cancelInFlight();
      stopAllPlayback();
      revokeObjectUrl();
    };
  }, [cancelInFlight, stopAllPlayback, revokeObjectUrl]);

  // Live speed sync on currently loaded HTMLAudioElement
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const handleLanguageChange = (nextLang: TtsLanguageCode) => {
    const prevSample = TTS_LANGUAGE_MAP[language].sampleText;
    const currentGender = activeVoice?.gender ?? 'f';
    setLanguage(nextLang);
    setVoiceId(`${nextLang}_${currentGender}`);
    if (!text.trim() || text === prevSample) {
      setText(TTS_LANGUAGE_MAP[nextLang].sampleText);
    }
    setError(null);
    setWarning(null);
  };

  const handleGenerate = async () => {
    setError(null);
    setWarning(null);

    const trimmed = text.trim();
    if (!trimmed) {
      setStatus('error');
      setError('Please enter some text before generating speech.');
      return;
    }
    if (overLimit) {
      setStatus('error');
      setError(`Text exceeds ${MAX_TTS_CHARS} characters. Please shorten it before generating.`);
      return;
    }

    cancelInFlight();
    stopAllPlayback();
    revokeObjectUrl();

    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('preparing');
    setStatusMessage('Getting ready…');
    setIsCached(false);
    setTranslatedPreview(null);

    // Brief microtask allows the "Getting ready…" state to paint before fetching
    await new Promise((r) => window.setTimeout(r, 40));
    if (controller.signal.aborted) return;

    // Keep global voice gender preference synced for card buttons
    saveVerbaConfig({ gender: activeVoice.gender });

    // Translate source text into the selected target language first (when enabled)
    let textToSpeak = trimmed;
    if (autoTranslate) {
      setStatusMessage(`Translating into ${langMeta.name}…`);
      try {
        const tx = await translateText({
          text: trimmed,
          sourceLang: 'auto',
          targetLang: language as MatrixLangCode,
          tone: 'natural',
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (tx.translatedText && tx.translatedText.trim()) {
          textToSpeak = tx.translatedText.trim();
          if (tx.detectedSourceLang !== language) {
            setTranslatedPreview({
              text: textToSpeak,
              from: tx.detectedSourceLang,
              pronunciation: tx.pronunciation || undefined,
            });
          }
        }
      } catch (txErr) {
        if (txErr instanceof Error && txErr.name === 'AbortError') return;
        setWarning('Auto-translation could not reach the server; speaking original text instead.');
      }
    }

    setStatus('synthesizing');
    setStatusMessage(`Synthesizing ${langMeta.name} (${activeVoice.label})…`);

    try {
      const result = await synthesizeSpeech({
        text: textToSpeak,
        language,
        voice: activeVoice.id,
        speed,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;
      abortRef.current = null;
      setLastProvider(result.provider);
      setIsCached(result.cached);

      if (result.fallbackUsed || !result.audioBlob) {
        setIsFallbackMode(true);
        setStatus('fallback');
        setWarning(
          result.warning ??
            'Server TTS is unavailable — playing with browser speech fallback (WAV download disabled).'
        );
        setStatusMessage(`Playing ${langMeta.name} via browser fallback…`);
        speakText(textToSpeak, language as LanguageCode, speed);
        return;
      }

      setIsFallbackMode(false);
      const nextUrl = URL.createObjectURL(result.audioBlob);
      objectUrlRef.current = nextUrl;
      setWavUrl(nextUrl);
      setLastBlob({ blob: result.audioBlob, mimeType: result.mimeType, sampleRate: result.sampleRate });

      const audio = new Audio(nextUrl);
      audio.playbackRate = speed;
      audioRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
          setAudioProgress(audio.currentTime / audio.duration);
        }
      };
      audio.onended = () => {
        setAudioProgress(1);
        setStatus('ready');
        setStatusMessage('Finished playback. Replay or download WAV anytime.');
      };
      audio.onerror = () => {
        setAudioProgress(0);
        setStatus('error');
        setError('Could not play the synthesized audio buffer in this browser.');
      };

      setAudioProgress(0);
      setStatus('playing');
      setStatusMessage(
        `Playing ${langMeta.name} (${activeVoice.id}) · ${result.sampleRate / 1000} kHz${result.cached ? ' · cached' : ''}`
      );
      await audio.play();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      abortRef.current = null;
      setStatus('error');
      setIsFallbackMode(false);
      if (err instanceof TtsRequestError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unexpected TTS synthesis error.');
      }
      setStatusMessage('Synthesis stopped.');
    }
  };

  const handlePlayPause = async () => {
    if (audioRef.current) {
      if (status === 'playing') {
        audioRef.current.pause();
        setStatus('paused');
        setStatusMessage('Paused.');
      } else {
        try {
          audioRef.current.playbackRate = speed;
          await audioRef.current.play();
          setStatus('playing');
          setStatusMessage(`Playing ${langMeta.name} (${activeVoice.id})…`);
        } catch {
          setError('Browser blocked audio playback. Click Speak / Generate again.');
        }
      }
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (synth.speaking && !synth.paused) {
        synth.pause();
        setStatus('paused');
        setStatusMessage('Paused browser fallback speech.');
      } else if (synth.paused) {
        synth.resume();
        setStatus('fallback');
        setStatusMessage('Resumed browser fallback speech.');
      } else {
        void handleGenerate();
      }
    }
  };

  const handleStop = () => {
    cancelInFlight();
    stopAllPlayback();
    setStatus(wavUrl ? 'ready' : 'idle');
    setStatusMessage('Stopped.');
  };

  const handleDownloadWav = async () => {
    if (!lastBlob || isFallbackMode) return;
    setStatusMessage('Preparing WAV file…');
    try {
      const wavBlob = await convertAudioBlobToWav(lastBlob.blob, lastBlob.mimeType, lastBlob.sampleRate);
      const dlUrl = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `smart-life-hub-${language}-${activeVoice.id}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      setStatusMessage('WAV downloaded.');
    } catch {
      setError('Could not encode WAV file.');
    }
  };

  const isBusy = status === 'preparing' || status === 'synthesizing';
  const canPlayPause = Boolean(wavUrl) || status === 'fallback' || status === 'paused';

  return (
    <section
      aria-label="Multilingual Text-to-Speech Voice Studio"
      className="rounded-3xl border lm-card p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#1F3D2B] dark:text-[#62AD80]">
              <Volume2 className="h-4 w-4" /> Verba-Style Voice Studio
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--fg-secondary)]">
              <Sparkles className="h-3 w-3 text-[#8B5CF6]" /> Research / preview voice
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[var(--fg-primary)]">
            Multilingual Speech Studio
          </h1>
          <p className="mt-0.5 text-xs lm-muted">
            Synthesize English &amp; 11 Indic languages via <code>POST /api/tts</code> with clean WAV export and instant browser fallback.
          </p>
        </div>

        {lastProvider && (
          <span className="rounded-full border lm-card-alt px-3 py-1 font-mono-tech text-[10px] lm-muted">
            Provider: {lastProvider}
            {isCached ? ' (cached)' : ''}
          </span>
        )}
      </div>

      {/* Controls Grid: Language, Voice, Speed */}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider lm-muted">
            Language (12)
          </span>
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as TtsLanguageCode)}
            className="w-full rounded-2xl border lm-card-alt px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          >
            {TTS_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider lm-muted">
            Voice
          </span>
          <select
            value={activeVoice.id}
            onChange={(e) => setVoiceId(e.target.value)}
            className="w-full rounded-2xl border lm-card-alt px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          >
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({v.providerHint})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider lm-muted">
            <span>Playback Speed</span>
            <output className="font-mono-tech text-[var(--lm-text)]">
              {speed.toFixed(2)}×
            </output>
          </span>
          <div className="flex items-center gap-3 rounded-2xl border lm-card-alt px-3.5 py-2.5">
            <span className="font-mono-tech text-[10px] lm-muted">{MIN_TTS_SPEED}</span>
            <div className="flex-1">
              <SoapBubbleSlider
                min={MIN_TTS_SPEED}
                max={MAX_TTS_SPEED}
                step={0.05}
                value={speed}
                onValueChange={(val) => setSpeed(val)}
                from="#1F3D2B"
                to="#8B5CF6"
                aria-label="Playback speed"
              />
            </div>
            <span className="font-mono-tech text-[10px] lm-muted">{MAX_TTS_SPEED}</span>
          </div>
        </label>
      </div>

      {/* Text Input + Character Counter */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor="verba-studio-text" className="font-bold lm-muted uppercase tracking-wider text-[11px]">
            Text ({langMeta.script} · UTF-8 safe)
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setText(langMeta.sampleText)}
              className="text-[11px] font-bold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
            >
              Load {langMeta.name} sample
            </button>
            <span
              className={`font-mono-tech text-[11px] font-bold ${
                overLimit ? 'text-[#C85A68]' : charCount > 850 ? 'text-[#8C6422] dark:text-[#C49B57]' : 'lm-muted'
              }`}
            >
              {charCount} / {MAX_TTS_CHARS}
            </span>
          </div>
        </div>
        <textarea
          id="verba-studio-text"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Type or paste text in any language — it will auto-translate into ${langMeta.name}…`}
          className="w-full rounded-2xl border lm-card-alt px-4 py-3 text-base leading-relaxed text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
        />
        <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold lm-muted cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoTranslate}
            onChange={(e) => setAutoTranslate(e.target.checked)}
            className="h-4 w-4 accent-[#8B5CF6] rounded"
          />
          <span>Auto-translate input into {langMeta.name} before speaking</span>
        </label>
        {translatedPreview && (
          <div className="mt-2 rounded-2xl border border-[#1F3D2B]/35 dark:border-[#62AD80]/35 bg-[var(--bg-subcard)] px-4 py-3 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]">
              Converted to {langMeta.name} ({translatedPreview.from.toUpperCase()} → {language.toUpperCase()})
            </span>
            <p className="text-base leading-relaxed text-[var(--fg-primary)]">{translatedPreview.text}</p>
          </div>
        )}
        <LiveCaptions
          text={translatedPreview?.text ?? text}
          pronunciation={translatedPreview?.pronunciation}
          languageLabel={langMeta.name}
          isPlaying={status === 'playing'}
          progress={audioProgress}
          visible={showCaptions}
          onToggleVisible={() => setShowCaptions((v) => !v)}
        />
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={isBusy || overLimit || !text.trim()}
          className="zv-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider disabled:opacity-45"
        >
          {isBusy ? (
            <UniversalStatusAnimation variant="button" messages={['Synthesizing...']} />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
          {status === 'preparing'
            ? 'Getting ready…'
            : status === 'synthesizing'
            ? 'Synthesizing…'
            : 'Speak / Generate'}
        </button>

        <button
          type="button"
          onClick={() => void handlePlayPause()}
          disabled={!canPlayPause}
          className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold disabled:opacity-40"
        >
          {status === 'playing' ? (
            <>
              <Pause className="h-4 w-4" /> Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Play
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleStop}
          disabled={!isBusy && !canPlayPause && status !== 'playing'}
          className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold disabled:opacity-40"
        >
          <Square className="h-3.5 w-3.5" /> Stop
        </button>

        <button
          type="button"
          onClick={handleDownloadWav}
          disabled={!wavUrl || isFallbackMode}
          title={
            isFallbackMode
              ? 'WAV export is disabled in browser fallback mode. Configure a server TTS provider in /api/tts to export WAV files.'
              : 'Download synthesized WAV audio'
          }
          className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold disabled:opacity-40"
        >
          <Download className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" /> Download WAV
        </button>
      </div>

      {/* Live Accessible Status / Error / Fallback Notice */}
      <div
        role="status"
        aria-live="polite"
        className="space-y-2 text-xs"
      >
        <p className="lm-muted">{statusMessage}</p>

        {warning && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#C49B57]/45 bg-[#C49B57]/12 px-3.5 py-2.5 text-[#6B4A14] dark:text-[#E8DCC4]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#8C6422] dark:text-[#C49B57]" />
            <span>{warning}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#C85A68]/45 bg-[#C85A68]/12 px-3.5 py-2.5 text-[#8E2430] dark:text-[#FCA5A5]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C85A68]" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </section>
  );
};
