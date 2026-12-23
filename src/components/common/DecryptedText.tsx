import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface DecryptedTextProps {
  text: string;
  speed?: number;
  maxIterations?: number;
  sequential?: boolean;
  revealDirection?: 'start' | 'end' | 'center';
  useOriginalCharsOnly?: boolean;
  scrambleChars?: string;
  className?: string;
  encryptedClassName?: string;
}

const DEFAULT_SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*';

/**
 * Splits a Unicode string into visual grapheme clusters so Indic matras/conjuncts
 * (Telugu, Hindi, Kannada, Tamil, Malayalam) and CJK characters stay intact.
 */
function splitGraphemes(input: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return Array.from(seg.segment(input), (s) => s.segment);
    } catch {
      // fallback below
    }
  }
  return Array.from(input);
}

/**
 * Unicode-safe DecryptedText scramble component inspired by React Bits DecryptedText.
 * Scrambles and reveals grapheme-by-grapheme with reduced-motion and screen-reader safety.
 */
export const DecryptedText: React.FC<DecryptedTextProps> = ({
  text,
  speed = 40,
  maxIterations = 10,
  sequential = true,
  revealDirection = 'start',
  useOriginalCharsOnly = false,
  scrambleChars = DEFAULT_SCRAMBLE,
  className = '',
  encryptedClassName = 'opacity-70',
}) => {
  const graphemes = useMemo(() => splitGraphemes(text), [text]);
  const pool = useMemo(() => {
    if (useOriginalCharsOnly) {
      const unique = Array.from(new Set(graphemes.filter((g) => g.trim().length > 0)));
      return unique.length > 0 ? unique : splitGraphemes(DEFAULT_SCRAMBLE);
    }
    const custom = splitGraphemes(scrambleChars);
    return custom.length > 0 ? custom : splitGraphemes(DEFAULT_SCRAMBLE);
  }, [graphemes, scrambleChars, useOriginalCharsOnly]);

  const [displayChars, setDisplayChars] = useState<string[]>(graphemes);
  const [revealedCount, setRevealedCount] = useState<number>(graphemes.length);
  const isFirstRender = useRef(true);

  useEffect(() => {
    // Render initial text statically without scrambling on first paint
    if (isFirstRender.current) {
      isFirstRender.current = false;
      setDisplayChars(graphemes);
      setRevealedCount(graphemes.length);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || graphemes.length === 0) {
      setDisplayChars(graphemes);
      setRevealedCount(graphemes.length);
      return;
    }

    const total = graphemes.length;
    const revealed = new Set<number>();
    let iteration = 0;

    // For longer paragraphs, advance more than 1 grapheme per tick so animation feels crisp & snappy
    const stepPerTick = sequential ? Math.max(1, Math.ceil(total / 26)) : 0;

    const pickOrder = (): number[] => {
      const remaining: number[] = [];
      for (let i = 0; i < total; i++) {
        if (!revealed.has(i)) remaining.push(i);
      }
      if (revealDirection === 'end') return remaining.reverse();
      if (revealDirection === 'center') {
        const mid = total / 2;
        return remaining.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      }
      return remaining;
    };

    const timer = window.setInterval(() => {
      if (sequential) {
        const nextOrder = pickOrder();
        for (let s = 0; s < stepPerTick && s < nextOrder.length; s++) {
          revealed.add(nextOrder[s]);
        }
      } else {
        iteration += 1;
        if (iteration >= maxIterations) {
          for (let i = 0; i < total; i++) revealed.add(i);
        }
      }

      const nextFrame = graphemes.map((g, idx) => {
        if (g === ' ' || g === '\n' || revealed.has(idx)) return g;
        return pool[Math.floor(Math.random() * pool.length)];
      });

      setDisplayChars(nextFrame);
      setRevealedCount(revealed.size);

      if (revealed.size >= total) {
        window.clearInterval(timer);
        setDisplayChars(graphemes);
        setRevealedCount(total);
      }
    }, Math.max(16, speed));

    return () => {
      window.clearInterval(timer);
    };
  }, [graphemes, maxIterations, pool, revealDirection, sequential, speed]);

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">
        {displayChars.map((ch, idx) => {
          const isScrambled = revealedCount < graphemes.length && ch !== graphemes[idx] && ch.trim().length > 0;
          return isScrambled ? (
            <span key={idx} className={encryptedClassName}>
              {ch}
            </span>
          ) : (
            <React.Fragment key={idx}>{ch}</React.Fragment>
          );
        })}
      </span>
    </span>
  );
};
