import { LANGUAGE_MAP, type LanguageCode } from '@/types';

export interface SpeechResult {
  ok: boolean;
  message?: string;
}

export function speakText(text: string, lang: LanguageCode, rate = 0.92): SpeechResult {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      ok: false,
      message: 'Voice assistant is not supported on this browser. Read the English caption below each word.',
    };
  }

  const meta = LANGUAGE_MAP[lang];
  const targetCode = meta?.speechCode ?? 'en-US';
  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = targetCode;
  utterance.rate = rate;
  utterance.pitch = 1;

  const voices = synth.getVoices();
  const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetCode.toLowerCase());
  const prefixVoice = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith(lang.toLowerCase() + '-') ||
      v.lang.toLowerCase() === lang.toLowerCase()
  );
  const devanagariFallback = ['sa', 'kok', 'mai', 'ne', 'doi', 'brx'].includes(lang)
    ? voices.find((v) => v.lang.toLowerCase().startsWith('hi'))
    : undefined;

  const selectedVoice = exactVoice ?? prefixVoice ?? devanagariFallback;

  if (selectedVoice) {
    utterance.voice = selectedVoice;
    synth.speak(utterance);
    if (!exactVoice && !prefixVoice && devanagariFallback) {
      return {
        ok: false,
        message: `Using ${devanagariFallback.lang} voice fallback for ${meta.name}. Install ${targetCode} voice pack for native audio.`,
      };
    }
    return { ok: true };
  }

  synth.speak(utterance);
  if (lang !== 'en') {
    return {
      ok: false,
      message: `No dedicated ${targetCode} (${meta.name}) voice detected on this device. Install the speech pack or follow the English caption.`,
    };
  }
  return { ok: true };
}
