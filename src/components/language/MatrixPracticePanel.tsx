import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Mic,
  MicOff,
  Puzzle,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { MATRIX_LANG_MAP, type MatrixLangCode, type MatrixVocabItem } from '@/types/matrix';
import { INITIAL_VOCABULARY } from '@/data/vocabulary';
import type { LanguageCode } from '@/types';
import { playQuizRightSound, playQuizWrongSound } from '@/utils/speech';

interface MatrixPracticePanelProps {
  sourceText: string;
  translatedText: string;
  targetLang: MatrixLangCode;
  pronunciation?: string;
  vocabulary: MatrixVocabItem[];
  onSpeak: (text: string, lang: MatrixLangCode, rate?: number) => void;
  onClose: () => void;
  onRewardXp?: (pts: number) => void;
}

type PracticeMode = 'repeat' | 'fill' | 'build' | 'quiz';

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

function getSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeToken(s: string): string {
  return s.toLowerCase().replace(/[.,!?;:"'“”‘’()[\]{}।]/g, '').trim();
}

export const MatrixPracticePanel: React.FC<MatrixPracticePanelProps> = ({
  sourceText,
  translatedText,
  targetLang,
  pronunciation,
  vocabulary,
  onSpeak,
  onClose,
  onRewardXp,
}) => {
  const [mode, setMode] = useState<PracticeMode>('repeat');

  // Listen & Repeat state
  const [listening, setListening] = useState(false);
  const [spoken, setSpoken] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);

  // Fill-in-the-blanks state
  const words = useMemo(
    () =>
      translatedText
        .replace(/\n+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.trim().length > 0),
    [translatedText]
  );

  const blankIndex = useMemo(() => {
    if (words.length <= 1) return 0;
    let bestIdx = 0;
    for (let i = 0; i < words.length; i++) {
      if (words[i].length > words[bestIdx].length) bestIdx = i;
    }
    return bestIdx;
  }, [words]);

  const targetBlankWord = words[blankIndex] ?? '';
  const [fillInput, setFillInput] = useState('');
  const [fillResult, setFillResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Sentence Builder state
  const shuffledWords = useMemo(() => {
    const arr = words.slice(0, 12).map((word, idx) => ({ id: `${idx}-${word}`, word }));
    if (arr.length < 2) return arr;
    // Deterministic shuffle guaranteed not to stay in identical original order
    const sorted = [...arr].sort((a, b) => ((a.id.charCodeAt(0) * 31 + a.word.length) % 17) - ((b.id.charCodeAt(0) * 31 + b.word.length) % 17));
    const sameOrder = sorted.every((item, idx) => item.id === arr[idx].id);
    return sameOrder ? [...sorted.slice(1), sorted[0]] : sorted;
  }, [words]);

  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [buildResult, setBuildResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Quiz state
  const quizItem = vocabulary[0] ?? { word: sourceText.slice(0, 30), translated: translatedText.slice(0, 30) };
  const quizOptions = useMemo(() => {
    const distractors = vocabulary.slice(1, 4).map((v) => v.translated);
    const catalogExtras = INITIAL_VOCABULARY
      .map((entry) => entry.translations[targetLang as LanguageCode]?.native_script)
      .filter((t): t is string => Boolean(t && t.trim()));
    const fallbackPool =
      catalogExtras.length >= 3
        ? catalogExtras
        : ['Good evening', 'Tomorrow morning', 'Thank you very much', 'Please wait'];
    const opts = [quizItem.translated, ...distractors];
    for (const f of fallbackPool) {
      if (opts.length >= 4) break;
      if (!opts.includes(f)) opts.push(f);
    }
    return opts.slice(0, 4).sort((a, b) => a.localeCompare(b));
  }, [quizItem, vocabulary, targetLang]);

  const [quizChoice, setQuizChoice] = useState<string | null>(null);

  useEffect(() => {
    recRef.current?.stop();
    setListening(false);
    setSpoken('');
    setMicError(null);
    setFillInput('');
    setFillResult('idle');
    setPickedIds([]);
    setBuildResult('idle');
    setQuizChoice(null);
  }, [translatedText, targetLang]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const langMeta = MATRIX_LANG_MAP[targetLang];

  const repeatScore = useMemo(() => {
    if (!spoken.trim()) return null;
    const expected = words.map(normalizeToken).filter(Boolean);
    const actual = spoken.split(/\s+/).map(normalizeToken).filter(Boolean);
    if (!expected.length) return null;
    const actualSet = new Set(actual);
    const matched = expected.filter((w) => actualSet.has(w)).length;
    return Math.round((matched / expected.length) * 100);
  }, [spoken, words]);

  const toggleMic = () => {
    setMicError(null);
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = langMeta?.bcp47 ?? 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript ?? '';
        setSpoken(text);
        if (text.trim()) onRewardXp?.(5);
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed') {
          setMicError('Microphone access was blocked. Allow microphone permission in your browser settings.');
        } else {
          setMicError(`Speech recognition error: ${e.error}`);
        }
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setMicError('Could not start microphone recognition.');
      setListening(false);
    }
  };

  const checkFill = () => {
    const ok = normalizeToken(fillInput) === normalizeToken(targetBlankWord);
    setFillResult(ok ? 'correct' : 'wrong');
    if (ok) onRewardXp?.(10);
  };

  const checkBuild = () => {
    const expected = words.slice(0, 12).map(normalizeToken).join(' ');
    const actual = pickedIds
      .map((id) => shuffledWords.find((s) => s.id === id)?.word ?? '')
      .map(normalizeToken)
      .join(' ');
    const ok = expected === actual;
    setBuildResult(ok ? 'correct' : 'wrong');
    if (ok) onRewardXp?.(15);
  };

  return (
    <div className="lm-card rounded-2xl border border-[var(--border-editorial)] p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#1F3D2B] dark:text-[#62AD80]">
            Interactive Practice
          </p>
          <h3 className="font-display text-lg font-bold text-[var(--fg-primary)]">
            Practice This Sentence
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close practice panel"
          className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--bg-subcard)] hover:text-[var(--fg-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'repeat', label: 'Listen & Repeat', icon: Mic },
          { id: 'fill', label: 'Fill in the Blank', icon: Sparkles },
          { id: 'build', label: 'Sentence Builder', icon: Puzzle },
          { id: 'quiz', label: 'Quick Quiz', icon: HelpCircle },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id as PracticeMode)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition border ${
              mode === id
                ? 'border-[#1F3D2B] bg-[#1F3D2B] text-[#F4EFE6] ring-1 ring-[#8B5CF6]/45'
                : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* LISTEN & REPEAT */}
      {mode === 'repeat' && (
        <div className="space-y-3 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4">
          <p className="text-base font-semibold text-[var(--fg-primary)]" dir={langMeta?.rtl ? 'rtl' : 'ltr'}>
            {translatedText}
          </p>
          {pronunciation && (
            <p className="text-xs font-medium text-[#1F3D2B] dark:text-[#62AD80]">{pronunciation}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSpeak(translatedText, targetLang, 1)}
              className="zv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <Volume2 className="h-4 w-4" /> Listen Normal
            </button>
            <button
              type="button"
              onClick={() => onSpeak(translatedText, targetLang, 0.75)}
              className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <Volume2 className="h-4 w-4" /> Slow (0.75×)
            </button>
            <button
              type="button"
              onClick={toggleMic}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                listening
                  ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
                  : 'border-[#1F3D2B]/40 dark:border-[#62AD80]/40 bg-[#1F3D2B]/10 dark:bg-[#1F3D2B]/35 text-[#1F3D2B] dark:text-[#62AD80] hover:bg-[#1F3D2B]/20'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? 'Stop Recording' : 'Speak & Compare'}
            </button>
          </div>
          {micError && (
            <p className="text-xs text-[#8E2430] dark:text-[#FCA5A5]">{micError}</p>
          )}
          {spoken && (
            <div className="rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)] p-3 text-xs space-y-1">
              <p className="text-[var(--fg-secondary)]">You said: <strong className="text-[var(--fg-primary)]">{spoken}</strong></p>
              {repeatScore !== null && (
                <p className={`font-semibold ${repeatScore >= 70 ? 'text-[#1F3D2B] dark:text-[#62AD80]' : 'text-[#8C6422] dark:text-[#C49B57]'}`}>
                  Match score: {repeatScore}% {repeatScore >= 70 ? '— Great pronunciation!' : '— Listen slowly and try again.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* FILL IN THE BLANKS */}
      {mode === 'fill' && (
        <div className="space-y-3 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4">
          <p className="text-xs text-[var(--fg-secondary)]">
            {words.length <= 1
              ? `Type the ${langMeta?.name ?? ''} translation for “${sourceText.slice(0, 40)}”:`
              : 'Complete the missing word in the translation:'}
          </p>
          <p className="text-base font-medium text-[var(--fg-primary)] leading-relaxed" dir={langMeta?.rtl ? 'rtl' : 'ltr'}>
            {words.map((w, i) => (i === blankIndex ? ' ______ ' : ` ${w} `)).join('')}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={fillInput}
              onChange={(e) => {
                setFillInput(e.target.value);
                setFillResult('idle');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') checkFill();
              }}
              placeholder="Type missing word..."
              className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
            />
            <button
              type="button"
              onClick={checkFill}
              className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
            >
              Check
            </button>
          </div>
          {fillResult === 'correct' && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]">
              <CheckCircle2 className="h-4 w-4" /> Correct! The word is “{targetBlankWord}” (+10 XP).
            </p>
          )}
          {fillResult === 'wrong' && (
            <p className="text-xs text-[#8C6422] dark:text-[#C49B57]">
              Not quite. Hint: starts with “{targetBlankWord.slice(0, 2)}”. Try again or listen!
            </p>
          )}
        </div>
      )}

      {/* SENTENCE BUILDER */}
      {mode === 'build' && (
        <div className="space-y-3 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4">
          {words.length < 2 ? (
            <p className="text-xs text-[var(--fg-secondary)]">
              Sentence Builder needs at least 2 words. Try Listen &amp; Repeat or Quick Quiz, or translate a full sentence.
            </p>
          ) : (
            <>
              <p className="text-xs text-[var(--fg-secondary)]">Tap the words in order to rebuild the translation:</p>
              <div className="min-h-[48px] flex flex-wrap gap-1.5 rounded-xl border border-dashed border-[var(--border-editorial)] bg-[var(--bg-card)] p-2.5">
                {pickedIds.length === 0 ? (
                  <span className="text-xs text-[var(--fg-secondary)]">Tap word chips below...</span>
                ) : (
                  pickedIds.map((id) => {
                    const item = shuffledWords.find((w) => w.id === id);
                    if (!item) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setPickedIds((prev) => prev.filter((x) => x !== id));
                          setBuildResult('idle');
                        }}
                        className="rounded-lg bg-[#1F3D2B] border border-[#8B5CF6]/50 px-2.5 py-1 text-xs font-semibold text-[#F4EFE6]"
                      >
                        {item.word}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {shuffledWords
                  .filter((w) => !pickedIds.includes(w.id))
                  .map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setPickedIds((prev) => [...prev, w.id]);
                        setBuildResult('idle');
                      }}
                      className="rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--fg-primary)] hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]"
                    >
                      {w.word}
                    </button>
                  ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={checkBuild}
                  className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Verify Order
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickedIds([]);
                    setBuildResult('idle');
                  }}
                  className="zv-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
              {buildResult === 'correct' && (
                <p className="text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]">Exact match! (+15 XP)</p>
              )}
              {buildResult === 'wrong' && (
                <p className="text-xs text-[#8C6422] dark:text-[#C49B57]">Almost there! Double-check the word order or listen again.</p>
              )}
            </>
          )}
        </div>
      )}

      {/* QUICK QUIZ */}
      {mode === 'quiz' && (
        <div className="space-y-3 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-4">
          <p className="text-xs text-[var(--fg-secondary)]">
            Choose the correct {langMeta?.name} translation for:
          </p>
          <p className="text-lg font-bold text-[var(--fg-primary)]">“{quizItem.word}”</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {quizOptions.map((opt) => {
              const isSelected = quizChoice === opt;
              const isCorrect = opt === quizItem.translated;
              const cls = !quizChoice
                ? 'border-[var(--border-editorial)] bg-[var(--bg-card)] hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6] text-[var(--fg-primary)]'
                : isCorrect
                ? 'border-[#1F3D2B] dark:border-[#62AD80] bg-[#1F3D2B]/15 dark:bg-[#1F3D2B]/40 text-[#1F3D2B] dark:text-[#62AD80]'
                : isSelected
                ? 'border-[#C85A68] bg-[#C85A68]/15 text-[#8E2430] dark:text-[#FCA5A5]'
                : 'border-[var(--border-editorial)] bg-[var(--bg-card)] opacity-60 text-[var(--fg-secondary)]';
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (quizChoice) return;
                    setQuizChoice(opt);
                    if (opt === quizItem.translated) {
                      playQuizRightSound();
                      onRewardXp?.(10);
                    } else {
                      playQuizWrongSound();
                    }
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {quizChoice && (
            <button
              type="button"
              onClick={() => setQuizChoice(null)}
              className="text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
            >
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
};
