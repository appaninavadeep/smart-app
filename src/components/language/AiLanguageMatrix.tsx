import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  Download,
  Globe2,
  Heart,
  History,
  Languages,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { useStatusStore } from '@/stores/useStatusStore';
import {
  MATRIX_LANG_MAP,
  MATRIX_LANGUAGES,
  type MatrixLangCode,
  type MatrixTone,
  type MatrixTranslateResult,
} from '@/types/matrix';
import {
  downloadTranslationTxt,
  readSupportedTextFile,
  translateText,
} from '@/services/translateService';
import { prefetchSpeech, synthesizeSpeech } from '@/services/ttsService';
import type { TtsLanguageCode } from '@/types/tts';
import { useMatrixStore } from '@/stores/useMatrixStore';
import { MatrixPracticePanel } from './MatrixPracticePanel';
import { LiveCaptions } from './LiveCaptions';
import { SoapBubbleSurface } from '@/components/soap-bubble';

interface AiLanguageMatrixProps {
  simultaneousSlot: React.ReactNode;
  onRewardXp?: (pts: number) => void;
}

type MatrixSubTab = 'translator' | 'simultaneous' | 'history' | 'vocab';

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SearchableLangSelect: React.FC<{
  label: string;
  value: MatrixLangCode;
  allowAuto?: boolean;
  onChange: (code: MatrixLangCode) => void;
}> = ({ label, value, allowAuto = false, onChange }) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const options = useMemo(() => {
    const base = allowAuto ? MATRIX_LANGUAGES : MATRIX_LANGUAGES.filter((l) => l.code !== 'auto');
    const q = filter.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [allowAuto, filter]);

  const selected = MATRIX_LANG_MAP[value] ?? MATRIX_LANGUAGES[1];

  return (
    <div ref={wrapRef} className="relative flex-1 min-w-[155px]">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-secondary)] mb-1">
        {label}
      </span>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setFilter('');
        }}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2.5 text-left text-xs font-semibold text-[var(--fg-primary)] hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6] transition"
      >
        <span className="truncate">
          {selected.name}
          {selected.nativeName !== selected.name && selected.code !== 'auto' && (
            <span className="ml-1.5 text-[11px] font-normal text-[var(--fg-secondary)]">
              ({selected.nativeName})
            </span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--fg-secondary)] transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-2xl border border-[var(--border-editorial)] bg-[var(--bg-card)] shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-[var(--border-editorial)]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fg-secondary)]" />
              <input
                type="text"
                autoFocus
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search language..."
                className="w-full rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-subcard)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto p-1">
            {options.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-[var(--fg-secondary)]">No languages match.</p>
            ) : (
              options.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onChange(lang.code);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                    lang.code === value
                      ? 'bg-[#1F3D2B] text-[#F4EFE6] font-semibold'
                      : 'text-[var(--fg-primary)] hover:bg-[var(--bg-subcard)]'
                  }`}
                >
                  <span>
                    {lang.name}
                    {lang.nativeName !== lang.name && lang.code !== 'auto' && (
                      <span className={`ml-1.5 ${lang.code === value ? 'text-[#E8DCC4]' : 'text-[var(--fg-secondary)]'}`}>
                        {lang.nativeName}
                      </span>
                    )}
                  </span>
                  {lang.ttsSupported && (
                    <span className={`text-[9px] uppercase tracking-wider ${lang.code === value ? 'text-[#E8DCC4]' : 'text-[#1F3D2B] dark:text-[#62AD80]'}`}>
                      HD Voice
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const AiLanguageMatrix: React.FC<AiLanguageMatrixProps> = ({
  simultaneousSlot,
  onRewardXp,
}) => {
  const [subTab, setSubTab] = useState<MatrixSubTab>('translator');
  const [sourceLang, setSourceLang] = useState<MatrixLangCode>('auto');
  const [targetLang, setTargetLang] = useState<MatrixLangCode>('te');
  const [tone, setTone] = useState<MatrixTone>('natural');
  const [sourceText, setSourceText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatrixTranslateResult | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPractice, setShowPractice] = useState(false);

  // Audio playback controls state
  const [voiceGender, setVoiceGender] = useState<'f' | 'm'>('f');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const translateAbortRef = useRef<AbortController | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const skipAutoRetranslateRef = useRef(false);
  const usingSpeechSynthRef = useRef(false);

  // Speech-to-text input mic
  const [micActive, setMicActive] = useState(false);
  const recRef = useRef<SpeechRecLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyLangFilter, setHistoryLangFilter] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const history = useMatrixStore((s) => s.history);
  const savedVocab = useMatrixStore((s) => s.savedVocab);
  const addHistory = useMatrixStore((s) => s.addHistory);
  const toggleFavorite = useMatrixStore((s) => s.toggleFavorite);
  const toggleDailyPractice = useMatrixStore((s) => s.toggleDailyPractice);
  const deleteHistory = useMatrixStore((s) => s.deleteHistory);
  const clearHistory = useMatrixStore((s) => s.clearHistory);
  const saveVocabWord = useMatrixStore((s) => s.saveVocabWord);
  const removeVocabWord = useMatrixStore((s) => s.removeVocabWord);

  const flashNotice = (msg: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  const stopAudio = () => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    usingSpeechSynthRef.current = false;
    setAudioStatus('idle');
    setAudioProgress(0);
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      stopAudio();
      translateAbortRef.current?.abort();
      recRef.current?.stop();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const pickBestBrowserVoice = (voices: SpeechSynthesisVoice[], lang: MatrixLangCode, bcp47: string) => {
    const lc = bcp47.toLowerCase();
    const pool = voices.filter((v) => v.lang.toLowerCase() === lc);
    const candidates =
      pool.length > 0
        ? pool
        : voices.filter((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
    if (!candidates.length) return undefined;
    const femaleHints = ['female', 'woman', 'swara', 'sapna', 'sobhana', 'pallavi', 'shruti', 'tanishaa', 'aarohi', 'dhwani', 'gul', 'neerja', 'aira', 'zira', 'aria', 'jenny', 'samantha', 'veena', 'lekha', 'heera'];
    const maleHints = ['male', 'man', 'madhur', 'gagan', 'midhun', 'valluvar', 'mohan', 'bashkar', 'manohar', 'niranjan', 'salman', 'prabhat', 'david', 'guy', 'mark', 'ravi', 'george', 'daniel', 'rishi'];
    const preferred = voiceGender === 'f' ? femaleHints : maleHints;
    const opposite = voiceGender === 'f' ? maleHints : femaleHints;
    const score = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      const quality = n.includes('online') || n.includes('natural') || n.includes('neural') || n.includes('google') ? 4 : 0;
      if (preferred.some((h) => n.includes(h))) return 10 + quality;
      if (opposite.some((h) => n.includes(h))) return -5 + quality;
      return quality;
    };
    return [...candidates].sort((a, b) => score(b) - score(a))[0];
  };

  const speakWithBrowserFallback = (text: string, lang: MatrixLangCode, rate: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setAudioNotice('Speech playback is not supported in this browser.');
      setAudioStatus('idle');
      return;
    }
    const meta = MATRIX_LANG_MAP[lang];
    const bcp47 = meta?.bcp47 ?? 'en-US';

    const dispatch = (voices: SpeechSynthesisVoice[]) => {
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = bcp47;
      utt.rate = rate;
      const match = pickBestBrowserVoice(voices, lang, bcp47);
      if (match) utt.voice = match;
      utt.onstart = () => {
        setAudioProgress(0);
        setAudioStatus('playing');
      };
      utt.onboundary = (ev) => {
        if (text.length > 0 && typeof ev.charIndex === 'number') {
          const len = Math.max(1, ev.charLength || 1);
          setAudioProgress(Math.min(0.99, (ev.charIndex + len) / text.length));
        }
      };
      utt.onend = () => {
        usingSpeechSynthRef.current = false;
        setAudioProgress(1);
        setAudioStatus('idle');
      };
      utt.onerror = () => {
        usingSpeechSynthRef.current = false;
        setAudioProgress(0);
        setAudioStatus('idle');
        setAudioNotice('No voice available for this language in your browser.');
      };
      usingSpeechSynthRef.current = true;
      window.speechSynthesis.speak(utt);
    };

    const initialVoices = window.speechSynthesis.getVoices();
    if (initialVoices.length > 0) {
      dispatch(initialVoices);
      return;
    }

    // First call before browser finishes loading voice list: wait briefly for voiceschanged
    let fired = false;
    const onVoices = () => {
      if (fired) return;
      fired = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      dispatch(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
    window.setTimeout(onVoices, 250);
  };

  const handleSpeak = async (text: string, lang: MatrixLangCode, customRate?: number) => {
    const clean = text.trim();
    if (!clean) return;
    stopAudio();
    setAudioNotice(null);
    if (!audioElRef.current) {
      audioElRef.current = new Audio();
      audioElRef.current.preload = 'auto';
    }
    const rate = customRate ?? playbackSpeed;
    const resolvedLang = lang === 'auto' ? 'en' : lang;
    const meta = MATRIX_LANG_MAP[resolvedLang];

    // Use Neural TTS (/api/tts) for all supported languages
    if (meta?.ttsSupported) {
      setAudioStatus('loading');
      const ctrl = new AbortController();
      ttsAbortRef.current = ctrl;
      try {
        const ttsCode = resolvedLang as TtsLanguageCode;
        const res = await synthesizeSpeech({
          text: clean.slice(0, 1000),
          language: ttsCode,
          voice: `${ttsCode}_${voiceGender}`,
          speed: Math.max(0.75, Math.min(1.5, rate)),
          signal: ctrl.signal,
        });
        if (res.audioBlob && !res.fallbackUsed) {
          const url = URL.createObjectURL(res.audioBlob);
          audioUrlRef.current = url;
          const el = audioElRef.current ?? new Audio();
          audioElRef.current = el;
          el.src = url;
          el.ontimeupdate = () => {
            if (el.duration && Number.isFinite(el.duration) && el.duration > 0) {
              setAudioProgress(el.currentTime / el.duration);
            }
          };
          el.onended = () => {
            setAudioProgress(1);
            setAudioStatus('idle');
          };
          el.onerror = () => {
            setAudioProgress(0);
            setAudioStatus('idle');
          };
          setAudioProgress(0);
          setAudioStatus('playing');
          try {
            await el.play();
          } catch (playErr) {
            setAudioStatus('idle');
            setAudioProgress(0);
            if ((playErr as Error)?.name === 'NotAllowedError') {
              setAudioNotice('Auto-play blocked by browser — click Listen to hear.');
            } else {
              setAudioNotice('Could not play generated audio — using browser voice.');
              speakWithBrowserFallback(clean.slice(0, 500), resolvedLang, rate);
            }
          }
          return;
        }
        setAudioNotice('Using browser speech fallback.');
        speakWithBrowserFallback(clean.slice(0, 500), resolvedLang, rate);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setAudioNotice('Using browser speech fallback.');
        speakWithBrowserFallback(clean.slice(0, 500), resolvedLang, rate);
      }
      return;
    }

    // For global languages (Spanish, French, German, Japanese, etc.), use browser Web Speech API
    speakWithBrowserFallback(clean.slice(0, 500), resolvedLang, rate);
  };

  const handlePauseResume = () => {
    if (audioStatus === 'playing') {
      if (usingSpeechSynthRef.current && 'speechSynthesis' in window) {
        window.speechSynthesis.pause();
      } else if (audioElRef.current) {
        audioElRef.current.pause();
      }
      setAudioStatus('paused');
    } else if (audioStatus === 'paused') {
      if (usingSpeechSynthRef.current && 'speechSynthesis' in window) {
        window.speechSynthesis.resume();
      } else if (audioElRef.current) {
        void audioElRef.current.play();
      }
      setAudioStatus('playing');
    }
  };

  const handleTranslate = async (override?: {
    sourceLang?: MatrixLangCode;
    targetLang?: MatrixLangCode;
    tone?: MatrixTone;
    speakAfter?: boolean;
  }) => {
    const clean = sourceText.trim();
    const useSource = override?.sourceLang ?? sourceLang;
    const useTarget = override?.targetLang ?? targetLang;
    const useTone = override?.tone ?? tone;
    const shouldSpeak = override?.speakAfter ?? autoSpeak;

    if (!clean) {
      setError('Please enter or speak text to translate.');
      return;
    }
    if (useSource !== 'auto' && useSource === useTarget) {
      setError(
        `Source and target language are both set to ${MATRIX_LANG_MAP[useTarget]?.name ?? useTarget}. Pick a different target language (or switch Source to Auto-detect).`
      );
      return;
    }
    if (shouldSpeak && !audioElRef.current) {
      audioElRef.current = new Audio();
    }
    translateAbortRef.current?.abort();
    const ctrl = new AbortController();
    translateAbortRef.current = ctrl;

    setLoading(true);
    setError(null);
    setShowPractice(false);
    useStatusStore.getState().startOperation({
      key: 'translate-matrix',
      mode: 'fullscreen',
      category: 'translation',
      silent: true,
      title: 'Translating',
      messages: ['Translating message...'],
    });
    try {
      const data = await translateText({
        text: clean,
        sourceLang: useSource,
        targetLang: useTarget,
        tone: useTone,
        signal: ctrl.signal,
      });
      setResult(data);
      const hid = addHistory({
        sourceText: clean,
        translatedText: data.translatedText,
        sourceLang: data.detectedSourceLang,
        targetLang: data.targetLang,
        pronunciation: data.pronunciation,
        tone: data.tone,
        provider: data.provider,
        vocabulary: data.vocabulary,
      });
      setActiveHistoryId(hid);
      onRewardXp?.(5);
      // Automatically speak or pre-warm the translated result in the selected language & voice
      if (shouldSpeak && data.translatedText.trim()) {
        void handleSpeak(data.translatedText, data.targetLang, playbackSpeed);
      } else if (data.translatedText.trim() && MATRIX_LANG_MAP[data.targetLang]?.ttsSupported) {
        void prefetchSpeech({
          text: data.translatedText.trim().slice(0, 1000),
          language: data.targetLang,
          voice: `${data.targetLang}_${voiceGender}`,
          speed: Math.max(0.75, Math.min(1.5, playbackSpeed)),
        });
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Translation failed. Please try again.');
    } finally {
      useStatusStore.getState().finishOperation('translate-matrix');
      setLoading(false);
    }
  };

  // Automatically re-translate when the user changes source/target language or tone after a translation
  const hasResultRef = useRef(false);
  hasResultRef.current = Boolean(result);
  useEffect(() => {
    if (skipAutoRetranslateRef.current) {
      skipAutoRetranslateRef.current = false;
      return;
    }
    if (!hasResultRef.current || !sourceText.trim()) return;
    if (sourceLang !== 'auto' && sourceLang === targetLang) return;
    const timer = window.setTimeout(() => {
      void handleTranslate({ sourceLang, targetLang, tone, speakAfter: false });
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceLang, targetLang, tone]);

  const handleSwap = () => {
    setError(null);
    if (sourceLang === 'auto' && !result) {
      setSourceLang(targetLang);
      setTargetLang(targetLang === 'en' ? 'hi' : 'en');
      return;
    }
    const nextTarget = sourceLang === 'auto' ? result?.detectedSourceLang ?? 'en' : sourceLang;
    const nextSource = targetLang;
    const resolvedTarget = nextTarget === 'auto' ? 'en' : nextTarget;
    setSourceLang(nextSource);
    setTargetLang(resolvedTarget === nextSource ? (nextSource === 'en' ? 'hi' : 'en') : resolvedTarget);
    if (result) {
      setSourceText(result.translatedText);
      setResult(null);
      setActiveHistoryId(null);
      stopAudio();
    }
  };

  const toggleMicInput = () => {
    setError(null);
    if (micActive && recRef.current) {
      recRef.current.stop();
      setMicActive(false);
      return;
    }
    const Ctor = getSpeechRecCtor();
    if (!Ctor) {
      setError('Speech-to-text is not supported in this browser. Please try Chrome or Edge.');
      return;
    }
    // Starting a new spoken input always begins a clean slate so previous completed tasks/commands never bleed in
    translateAbortRef.current?.abort();
    stopAudio();
    setSourceText('');
    setResult(null);
    setActiveHistoryId(null);
    setShowPractice(false);
    setAudioNotice(null);

    try {
      const rec = new Ctor();
      const langMeta = MATRIX_LANG_MAP[sourceLang === 'auto' ? 'en' : sourceLang];
      rec.lang = langMeta?.bcp47 ?? 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const parts: string[] = [];
        for (let i = 0; i < e.results.length; i += 1) {
          const piece = e.results[i]?.[0]?.transcript?.trim();
          if (piece) parts.push(piece);
        }
        const transcript = parts.join(' ').trim();
        if (transcript) {
          setSourceText(transcript.slice(0, 5000));
          flashNotice('Speech captured! Ready to translate.');
        }
      };
      rec.onerror = (e) => {
        setError(
          e.error === 'not-allowed'
            ? 'Microphone permission denied. Enable microphone access in your browser settings.'
            : `Speech input error: ${e.error}`
        );
        setMicActive(false);
      };
      rec.onend = () => setMicActive(false);
      recRef.current = rec;
      setMicActive(true);
      rec.start();
    } catch {
      setError('Could not access microphone.');
      setMicActive(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await readSupportedTextFile(file);
      setSourceText(content);
      setError(null);
      flashNotice(`Loaded "${file.name}" (${content.length} chars).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read uploaded file.');
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      flashNotice('Translation copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy to clipboard.');
    }
  };

  const activeHistoryEntry = useMemo(
    () => history.find((h) => h.id === activeHistoryId) ?? null,
    [history, activeHistoryId]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((item) => {
      if (favoritesOnly && !item.favorite) return false;
      if (historyLangFilter !== 'all' && item.targetLang !== historyLangFilter && item.sourceLang !== historyLangFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q)
      );
    });
  }, [history, historySearch, historyLangFilter, favoritesOnly]);

  const dailyQueue = useMemo(() => history.filter((h) => h.savedForDaily), [history]);

  const detectedMeta = result ? MATRIX_LANG_MAP[result.detectedSourceLang] : null;
  const targetMeta = MATRIX_LANG_MAP[result?.targetLang ?? targetLang];

  return (
    <div className="space-y-5">
      {/* TOP SECTION: Heading + Mode Switcher */}
      <SoapBubbleSurface radius={22} className="p-4 sm:p-5 space-y-4">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
              AI Multilingual Workspace
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fg-primary)]">
              Language Matrix
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[var(--fg-secondary)]">
              Translate paragraphs across 20 languages, listen with natural voices, check grammar, build vocabulary, and practise interactively.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
            {[
              { id: 'translator', label: 'AI Translator', icon: Languages },
              { id: 'simultaneous', label: '6-Lang Cards', icon: Globe2 },
              { id: 'history', label: `History (${history.length})`, icon: History },
              { id: 'vocab', label: `Vocab & Daily (${savedVocab.length})`, icon: BookOpen },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id as MatrixSubTab)}
                className={`slh-mobile-target inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                  subTab === id
                    ? 'border-[#1F3D2B] bg-[#1F3D2B] text-[#F4EFE6] ring-1 ring-[#8B5CF6]/50'
                    : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </SoapBubbleSurface>

      {notice && (
        <div className="rounded-xl border border-[#1F3D2B]/40 dark:border-[#62AD80]/40 bg-[#1F3D2B]/12 dark:bg-[#1F3D2B]/35 px-4 py-2 text-xs font-semibold text-[#1F3D2B] dark:text-[#E8DCC4]">
          {notice}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#C85A68]/45 bg-[#C85A68]/12 px-4 py-2.5 text-xs text-[#8E2430] dark:text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== AI TRANSLATOR TAB ==================== */}
      {subTab === 'translator' && (
        <div className="space-y-4">
          {/* Language Controls */}
          <div className="lm-card rounded-2xl border p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <SearchableLangSelect
                label="Source Language"
                value={sourceLang}
                allowAuto
                onChange={setSourceLang}
              />
              <button
                type="button"
                onClick={handleSwap}
                title="Swap languages"
                aria-label="Swap languages"
                className="zv-btn-secondary self-center sm:mb-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#1F3D2B] dark:text-[#62AD80] transition"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <SearchableLangSelect
                label="Target Language"
                value={targetLang}
                onChange={setTargetLang}
              />
              <div className="min-w-[130px]">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-secondary)] mb-1">
                  Tone
                </span>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as MatrixTone)}
                  className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2.5 text-xs font-semibold text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                >
                  <option value="natural">Natural</option>
                  <option value="conversational">Conversational</option>
                  <option value="professional">Professional</option>
                </select>
              </div>
              <div className="min-w-[125px]">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-secondary)] mb-1">
                  Voice
                </span>
                <select
                  value={voiceGender}
                  onChange={(e) => setVoiceGender(e.target.value as 'f' | 'm')}
                  className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2.5 text-xs font-semibold text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                >
                  <option value="f">Female (HD)</option>
                  <option value="m">Male (HD)</option>
                </select>
              </div>
            </div>

            {/* Auto-Speak & Speed Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[var(--fg-primary)] font-semibold">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="h-4 w-4 accent-[#8B5CF6] rounded"
                />
                <span>Auto-speak translation in selected voice</span>
              </label>
              <label className="flex items-center gap-2 text-[var(--fg-secondary)]">
                <span>Speed: {playbackSpeed.toFixed(2)}×</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="w-24 accent-[#8B5CF6]"
                />
              </label>
            </div>

            {/* Source Input Card */}
            <div className="space-y-2">
              <textarea
                rows={5}
                value={sourceText}
                maxLength={5000}
                onChange={(e) => {
                  setSourceText(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleTranslate();
                  }
                }}
                placeholder="Type, paste paragraphs, upload a .txt/.md file, or click the microphone to speak... (Ctrl+Enter to translate)"
                className="w-full resize-y rounded-2xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4 text-sm leading-relaxed text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.csv,text/plain"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={toggleMicInput}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                      micActive
                        ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
                        : 'zv-btn-secondary'
                    }`}
                  >
                    {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" />}
                    {micActive ? 'Stop Listening' : 'Speak (STT)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSpeak(sourceText, sourceLang === 'auto' ? 'en' : sourceLang)}
                    disabled={!sourceText.trim()}
                    className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-45"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Listen
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Upload TXT
                  </button>
                  {sourceText && (
                    <button
                      type="button"
                      onClick={() => {
                        translateAbortRef.current?.abort();
                        stopAudio();
                        setSourceText('');
                        setResult(null);
                        setActiveHistoryId(null);
                        setError(null);
                        setAudioNotice(null);
                        setShowPractice(false);
                      }}
                      className="rounded-xl px-2.5 py-2 text-xs text-[var(--fg-secondary)] hover:text-[#C85A68]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono-tech text-[11px] text-[var(--fg-secondary)]">
                    {sourceText.length} / 5000
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleTranslate()}
                    disabled={loading || !sourceText.trim()}
                    className="zv-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {loading ? <UniversalStatusAnimation variant="button" messages={['Converting...']} /> : <Volume2 className="h-4 w-4" />}
                    {loading ? 'Converting...' : autoSpeak ? 'Translate & Speak' : 'Translate'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM SECTION: Smart Translation Result Card */}
          {result && (
            <div className="space-y-4">
              <div className="lm-card rounded-2xl border border-[var(--border-editorial)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-editorial)] pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[var(--bg-subcard)] border border-[var(--border-editorial)] px-2.5 py-0.5 font-semibold text-[var(--fg-primary)]">
                      {detectedMeta?.name ?? result.detectedSourceLang}
                    </span>
                    <span className="text-[var(--fg-secondary)]">→</span>
                    <span className="rounded-full bg-[#1F3D2B] px-2.5 py-0.5 font-semibold text-[#F4EFE6]">
                      {targetMeta?.name ?? result.targetLang}
                    </span>
                    <span className="rounded-full bg-[var(--bg-subcard)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--fg-secondary)]">
                      {result.tone} · {result.provider === 'ai' ? 'AI Context' : 'Live Translate'}
                    </span>
                  </div>
                </div>

                {/* Translated Text */}
                <div
                  className="rounded-2xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4 text-base sm:text-lg leading-relaxed text-[var(--fg-primary)] whitespace-pre-wrap"
                  dir={targetMeta?.rtl ? 'rtl' : 'ltr'}
                >
                  {result.translatedText}
                </div>

                {/* Audio Controls Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSpeak(result.translatedText, result.targetLang)}
                      disabled={audioStatus === 'loading'}
                      className="zv-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {audioStatus === 'loading' ? (
                        <UniversalStatusAnimation variant="button" messages={['Preparing audio...']} />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      Listen
                    </button>
                    {(audioStatus === 'playing' || audioStatus === 'paused') && (
                      <>
                        <button
                          type="button"
                          onClick={handlePauseResume}
                          className="zv-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          {audioStatus === 'playing' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {audioStatus === 'playing' ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={stopAudio}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#C85A68]/40 px-2.5 py-1.5 text-xs text-[#8E2430] dark:text-[#FCA5A5] hover:bg-[#C85A68]/15"
                        >
                          <Square className="h-3 w-3" /> Stop
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 text-[var(--fg-secondary)]">
                      Voice:
                      <select
                        value={voiceGender}
                        onChange={(e) => setVoiceGender(e.target.value as 'f' | 'm')}
                        className="rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--fg-primary)]"
                      >
                        <option value="f">Female</option>
                        <option value="m">Male</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-[var(--fg-secondary)]">
                      <span>{playbackSpeed.toFixed(2)}×</span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.5}
                        step={0.05}
                        value={playbackSpeed}
                        onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                        className="w-20 accent-[#8B5CF6]"
                      />
                    </label>
                  </div>
                </div>
                {audioNotice && <p className="text-[11px] text-[#8C6422] dark:text-[#C49B57]">{audioNotice}</p>}

                {/* Live Synced Captions (Native Script + English Pronunciation) */}
                <LiveCaptions
                  text={result.translatedText}
                  pronunciation={result.pronunciation}
                  languageLabel={targetMeta?.name ?? result.targetLang}
                  rtl={targetMeta?.rtl}
                  isPlaying={audioStatus === 'playing'}
                  progress={audioProgress}
                  visible={showCaptions}
                  onToggleVisible={() => setShowCaptions((v) => !v)}
                />

                {/* Pronunciation Assistant */}
                {(result.pronunciation || result.difficultWords.length > 0) && (
                  <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3.5 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80]">
                      Pronunciation Guidance
                    </p>
                    {result.pronunciation && (
                      <p className="text-sm text-[var(--fg-primary)]">{result.pronunciation}</p>
                    )}
                    {result.difficultWords.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] text-[var(--fg-secondary)]">Key words (click to hear):</span>
                        {result.difficultWords.map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => void handleSpeak(w, result.targetLang, 0.85)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 px-2 py-0.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[#8B5CF6]/20"
                          >
                            <Volume2 className="h-3 w-3 text-[#8B5CF6]" /> {w}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy Translation'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTranslationTxt({
                        sourceText,
                        translatedText: result.translatedText,
                        sourceLabel: detectedMeta?.name ?? result.detectedSourceLang,
                        targetLabel: targetMeta?.name ?? result.targetLang,
                        pronunciation: result.pronunciation,
                      })
                    }
                    className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" /> Download TXT
                  </button>
                  {activeHistoryId && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          toggleFavorite(activeHistoryId);
                          flashNotice(
                            activeHistoryEntry?.favorite ? 'Removed from favorites.' : 'Added to favorites!'
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          activeHistoryEntry?.favorite
                            ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
                            : 'zv-btn-secondary'
                        }`}
                      >
                        <Heart className="h-3.5 w-3.5" />
                        {activeHistoryEntry?.favorite ? 'Favorited' : 'Add to Favorites'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleDailyPractice(activeHistoryId);
                          flashNotice(
                            activeHistoryEntry?.savedForDaily
                              ? 'Removed from daily practice.'
                              : 'Saved for daily practice!'
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          activeHistoryEntry?.savedForDaily
                            ? 'border-[#1F3D2B] bg-[#1F3D2B] text-[#F4EFE6]'
                            : 'zv-btn-secondary'
                        }`}
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        {activeHistoryEntry?.savedForDaily ? 'In Daily Practice' : 'Save for Daily Practice'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPractice((v) => !v)}
                    className="zv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E8DCC4]" />
                    {showPractice ? 'Hide Practice' : 'Practice This Sentence'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTranslate()}
                    className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Translate Again
                  </button>
                </div>
              </div>

              {/* Interactive Practice Panel */}
              {showPractice && (
                <MatrixPracticePanel
                  sourceText={sourceText}
                  translatedText={result.translatedText}
                  targetLang={result.targetLang}
                  pronunciation={result.pronunciation}
                  vocabulary={result.vocabulary}
                  onSpeak={(t, l, r) => void handleSpeak(t, l, r)}
                  onClose={() => setShowPractice(false)}
                  onRewardXp={onRewardXp}
                />
              )}

              {/* Vocabulary Builder & Grammar Assistant */}
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Vocabulary Builder */}
                <div className="lm-card rounded-2xl border p-4 space-y-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--fg-primary)]">
                    <BookOpen className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" /> Vocabulary Builder
                  </h3>
                  {result.vocabulary.length === 0 ? (
                    <p className="text-xs text-[var(--fg-secondary)]">
                      Translate a sentence with content words to extract key vocabulary automatically.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {result.vocabulary.map((item) => {
                        const alreadySaved = savedVocab.some(
                          (v) =>
                            v.word.toLowerCase() === item.word.toLowerCase() &&
                            v.targetLang === result.targetLang
                        );
                        return (
                          <div
                            key={`${item.word}-${item.translated}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--fg-primary)] truncate">
                                {item.word} <span className="text-[var(--fg-secondary)]">→</span>{' '}
                                <span className="text-[#1F3D2B] dark:text-[#62AD80]">{item.translated}</span>
                              </p>
                              {item.pronunciation && (
                                <p className="text-[11px] text-[var(--fg-secondary)] truncate">{item.pronunciation}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={`Listen to ${item.translated}`}
                                onClick={() => void handleSpeak(item.translated, result.targetLang)}
                                className="rounded-lg p-1.5 text-[#1F3D2B] dark:text-[#62AD80] hover:bg-[var(--bg-card)]"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={alreadySaved}
                                onClick={() => {
                                  saveVocabWord({
                                    word: item.word,
                                    translated: item.translated,
                                    pronunciation: item.pronunciation,
                                    sourceLang: result.detectedSourceLang,
                                    targetLang: result.targetLang,
                                  });
                                  flashNotice(`Saved "${item.word}" to your Vocabulary Builder!`);
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold border ${
                                  alreadySaved
                                    ? 'border-[#1F3D2B] bg-[#1F3D2B] text-[#F4EFE6]'
                                    : 'zv-btn-secondary'
                                }`}
                              >
                                <Bookmark className="h-3 w-3" /> {alreadySaved ? 'Saved' : 'Save'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Grammar Assistant */}
                <div className="lm-card rounded-2xl border p-4 space-y-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--fg-primary)]">
                    <Sparkles className="h-4 w-4 text-[#8B5CF6]" /> Grammar Assistant
                  </h3>
                  {!result.grammar.hasIssues ? (
                    <p className="text-xs text-[#1F3D2B] dark:text-[#62AD80]">
                      No obvious grammar or spelling issues detected in the source text.
                      {result.provider === 'gtx' && (
                        <span className="block mt-1 text-[var(--fg-secondary)]">
                          (Configure `TRANSLATE_API_KEY` on the server for deep AI grammar explanations across all languages.)
                        </span>
                      )}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid sm:grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl border border-[#C85A68]/35 bg-[#C85A68]/10 p-2.5">
                          <span className="text-[10px] uppercase tracking-wider text-[#8E2430] dark:text-[#FCA5A5] font-bold">Original</span>
                          <p className="mt-1 text-[var(--fg-primary)]">{sourceText}</p>
                        </div>
                        <div className="rounded-xl border border-[#1F3D2B]/35 dark:border-[#62AD80]/35 bg-[#1F3D2B]/12 dark:bg-[#1F3D2B]/30 p-2.5">
                          <span className="text-[10px] uppercase tracking-wider text-[#1F3D2B] dark:text-[#62AD80] font-bold">Corrected</span>
                          <p className="mt-1 text-[var(--fg-primary)]">{result.grammar.correctedText}</p>
                        </div>
                      </div>
                      <ul className="space-y-1.5 text-xs">
                        {result.grammar.issues.map((issue, idx) => (
                          <li key={idx} className="rounded-lg bg-[var(--bg-subcard)] px-3 py-2 border border-[var(--border-editorial)]">
                            <span className="text-[#8E2430] dark:text-[#FCA5A5] line-through">{issue.original}</span>{' '}
                            <span className="text-[var(--fg-secondary)]">→</span>{' '}
                            <span className="text-[#1F3D2B] dark:text-[#62AD80] font-semibold">{issue.suggestion}</span>
                            <p className="text-[11px] text-[var(--fg-secondary)] mt-0.5">{issue.explanation}</p>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => {
                          setSourceText(result.grammar.correctedText);
                          flashNotice('Applied grammar correction to input!');
                        }}
                        className="zv-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        Apply Correction
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== EXISTING 6-LANG SIMULTANEOUS CARDS ==================== */}
      {subTab === 'simultaneous' && simultaneousSlot}

      {/* ==================== HISTORY & FAVORITES TAB ==================== */}
      {subTab === 'history' && (
        <div className="lm-card rounded-2xl border p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fg-secondary)]" />
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search translation history..."
                  className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] py-2 pl-9 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
              <select
                value={historyLangFilter}
                onChange={(e) => setHistoryLangFilter(e.target.value)}
                className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2 text-xs text-[var(--fg-primary)]"
              >
                <option value="all">All languages</option>
                {MATRIX_LANGUAGES.filter((l) => l.code !== 'auto').map((l) => (
                  <option key={l.code} value={l.code}>{l.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  favoritesOnly
                    ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
                    : 'zv-btn-secondary'
                }`}
              >
                <Heart className="h-3.5 w-3.5" /> Favorites
              </button>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="text-xs font-semibold text-[#8E2430] dark:text-[#FCA5A5] hover:underline"
              >
                Clear All
              </button>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--fg-secondary)]">
              No saved translations yet. Translate text in the AI Translator tab to build your history.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fg-secondary)]">
                    <span className="font-semibold text-[#1F3D2B] dark:text-[#62AD80]">
                      {MATRIX_LANG_MAP[item.sourceLang]?.name ?? item.sourceLang} →{' '}
                      {MATRIX_LANG_MAP[item.targetLang]?.name ?? item.targetLang}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span>{new Date(item.createdAt).toLocaleString()}</span>
                      <button
                        type="button"
                        aria-label="Toggle favorite"
                        onClick={() => toggleFavorite(item.id)}
                        className={`p-1 rounded-lg hover:bg-[var(--bg-card)] ${item.favorite ? 'text-[#C85A68]' : 'text-[var(--fg-secondary)]'}`}
                      >
                        <Heart className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Listen"
                        onClick={() => void handleSpeak(item.translatedText, item.targetLang)}
                        className="p-1 rounded-lg text-[#1F3D2B] dark:text-[#62AD80] hover:bg-[var(--bg-card)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete history item"
                        onClick={() => deleteHistory(item.id)}
                        className="p-1 rounded-lg text-[#8E2430] dark:text-[#FCA5A5] hover:bg-[var(--bg-card)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--fg-secondary)]">{item.sourceText}</p>
                  <p className="text-sm font-semibold text-[var(--fg-primary)]">{item.translatedText}</p>
                  <button
                    type="button"
                    onClick={() => {
                      skipAutoRetranslateRef.current = true;
                      setSourceText(item.sourceText);
                      setSourceLang(item.sourceLang);
                      setTargetLang(item.targetLang);
                      setTone(item.tone);
                      setError(null);
                      setResult({
                        translatedText: item.translatedText,
                        detectedSourceLang: item.sourceLang,
                        targetLang: item.targetLang,
                        pronunciation: item.pronunciation,
                        difficultWords: [],
                        vocabulary: item.vocabulary,
                        grammar: { hasIssues: false, correctedText: item.sourceText, issues: [] },
                        provider: item.provider,
                        tone: item.tone,
                      });
                      setActiveHistoryId(item.id);
                      setSubTab('translator');
                    }}
                    className="text-[11px] font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
                  >
                    Open in Translator
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SAVED VOCAB & DAILY PRACTICE TAB ==================== */}
      {subTab === 'vocab' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="lm-card rounded-2xl border p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[var(--fg-primary)]">
              Saved Vocabulary ({savedVocab.length})
            </h3>
            {savedVocab.length === 0 ? (
              <p className="text-xs text-[var(--fg-secondary)]">
                Save words from the Vocabulary Builder after translating to review them here.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {savedVocab.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--fg-primary)] truncate">
                        {v.word} → <span className="text-[#1F3D2B] dark:text-[#62AD80]">{v.translated}</span>
                      </p>
                      <p className="text-[10px] text-[var(--fg-secondary)]">
                        {MATRIX_LANG_MAP[v.sourceLang]?.name ?? v.sourceLang} →{' '}
                        {MATRIX_LANG_MAP[v.targetLang]?.name ?? v.targetLang}
                        {v.pronunciation ? ` · ${v.pronunciation}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Listen to ${v.translated}`}
                        onClick={() => void handleSpeak(v.translated, v.targetLang)}
                        className="rounded-lg p-1.5 text-[#1F3D2B] dark:text-[#62AD80] hover:bg-[var(--bg-card)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove saved word"
                        onClick={() => removeVocabWord(v.id)}
                        className="rounded-lg p-1.5 text-[#8E2430] dark:text-[#FCA5A5] hover:bg-[var(--bg-card)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lm-card rounded-2xl border p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[var(--fg-primary)]">
              Daily Practice Queue ({dailyQueue.length})
            </h3>
            {dailyQueue.length === 0 ? (
              <p className="text-xs text-[var(--fg-secondary)]">
                Click &ldquo;Save for Daily Practice&rdquo; on any translation to keep it in your daily revision list.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {dailyQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3 space-y-1.5"
                  >
                    <p className="text-xs text-[var(--fg-secondary)]">{item.sourceText}</p>
                    <p className="text-sm font-semibold text-[#1F3D2B] dark:text-[#62AD80]">{item.translatedText}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSpeak(item.translatedText, item.targetLang)}
                        className="zv-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Volume2 className="h-3 w-3 text-[#1F3D2B] dark:text-[#62AD80]" /> Listen
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          skipAutoRetranslateRef.current = true;
                          setSourceText(item.sourceText);
                          setSourceLang(item.sourceLang);
                          setTargetLang(item.targetLang);
                          setTone(item.tone);
                          setError(null);
                          setResult({
                            translatedText: item.translatedText,
                            detectedSourceLang: item.sourceLang,
                            targetLang: item.targetLang,
                            pronunciation: item.pronunciation,
                            difficultWords: [],
                            vocabulary: item.vocabulary,
                            grammar: { hasIssues: false, correctedText: item.sourceText, issues: [] },
                            provider: item.provider,
                            tone: item.tone,
                          });
                          setActiveHistoryId(item.id);
                          setShowPractice(true);
                          setSubTab('translator');
                        }}
                        className="zv-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Sparkles className="h-3 w-3" /> Practice
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDailyPractice(item.id)}
                        className="text-[11px] text-[#8E2430] dark:text-[#FCA5A5] hover:underline ml-auto"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
