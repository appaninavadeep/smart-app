export type TtsLanguageCode =
  | 'en'
  | 'hi'
  | 'kn'
  | 'ta'
  | 'te'
  | 'ml'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'pa'
  | 'or'
  | 'as';

export type TtsGender = 'f' | 'm';

export type TtsProviderId = 'neural-indic' | 'verba-custom' | 'openai-compat' | 'browser-fallback';

export type TtsStatus =
  | 'idle'
  | 'preparing'
  | 'synthesizing'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'fallback'
  | 'error';

export interface TtsLanguageMeta {
  code: TtsLanguageCode;
  name: string;
  nativeName: string;
  locale: string;
  script: string;
  sampleText: string;
}

export interface TtsVoiceMeta {
  id: string;
  language: TtsLanguageCode;
  gender: TtsGender;
  label: string;
  providerHint: string;
  researchPreview?: boolean;
}

export interface TtsSynthesisRequest {
  text: string;
  language: TtsLanguageCode | (string & {});
  voice: string;
  speed: number;
  signal?: AbortSignal;
}

export interface TtsSynthesisResult {
  audioBlob: Blob | null;
  mimeType: string;
  sampleRate: number;
  provider: TtsProviderId;
  voiceId: string;
  cached: boolean;
  fallbackUsed: boolean;
  researchPreview: boolean;
  warning?: string;
}

export const MAX_TTS_CHARS = 1000;
export const MIN_TTS_SPEED = 0.75;
export const MAX_TTS_SPEED = 1.5;
export const DEFAULT_TTS_SPEED = 1.0;

export const TTS_LANGUAGES: TtsLanguageMeta[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    locale: 'en-IN',
    script: 'Latin',
    sampleText: 'Welcome to Zenvora. Practice speaking clearly every single day.',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    locale: 'hi-IN',
    script: 'Devanagari',
    sampleText: 'नमस्ते! ज़ेन्वोरा में आपका स्वागत है। कृपया मुझे पानी दीजिए।',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    script: 'Kannada',
    sampleText: 'ನಮಸ್ಕಾರ! ನೀವು ಹೇಗಿದ್ದೀರಿ? ದಯವಿಟ್ಟು ನನಗೆ ನೀರು ಕೊಡಿ.',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    locale: 'ta-IN',
    script: 'Tamil',
    sampleText: 'வணக்கம்! நீங்கள் எப்படி இருக்கிறீர்கள்? தயவுசெய்து எனக்கு தண்ணீர் கொடுங்கள்.',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    locale: 'te-IN',
    script: 'Telugu',
    sampleText: 'నమస్కారం! మీరు ఎలా ఉన్నారు? దయచేసి నాకు నీళ్లు ఇవ్వండి.',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    locale: 'ml-IN',
    script: 'Malayalam',
    sampleText: 'നമസ്കാരം! സുഖമാണോ? ദയവായി എനിക്ക് വെള്ളം തരൂ.',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    locale: 'bn-IN',
    script: 'Bengali',
    sampleText: 'নমস্কার! আপনি কেমন আছেন? দয়া করে আমাকে জল দিন।',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    locale: 'mr-IN',
    script: 'Devanagari',
    sampleText: 'नमस्कार! तुम्ही कसे आहात? कृपया मला पाणी द्या.',
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    locale: 'gu-IN',
    script: 'Gujarati',
    sampleText: 'નમસ્તે! તમે કેમ છો? કૃપા કરીને મને પાણી આપો.',
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    locale: 'pa-IN',
    script: 'Gurmukhi',
    sampleText: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ? ਕਿਰਪਾ ਕਰਕੇ ਮੈਨੂੰ ਪਾਣੀ ਦਿਓ।',
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    locale: 'or-IN',
    script: 'Odia',
    sampleText: 'ନମସ୍କାର! ଆପଣ କେମିତି ଅଛନ୍ତି? ଦୟାକରି ମୋତେ ପାଣି ଦିଅନ୍ତୁ।',
  },
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    locale: 'as-IN',
    script: 'Assamese',
    sampleText: 'নমস্কাৰ! আপুনি কেনে আছে? অনুগ্ৰহ কৰি মোক পানী দিয়ক।',
  },
];

export const TTS_LANGUAGE_MAP: Record<TtsLanguageCode, TtsLanguageMeta> = TTS_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<TtsLanguageCode, TtsLanguageMeta>
);

export const TTS_VOICES: TtsVoiceMeta[] = TTS_LANGUAGES.flatMap((lang) => [
  {
    id: `${lang.code}_f`,
    language: lang.code,
    gender: 'f' as TtsGender,
    label: `${lang.name} Female`,
    providerHint: `${lang.code}_f`,
    researchPreview: true,
  },
  {
    id: `${lang.code}_m`,
    language: lang.code,
    gender: 'm' as TtsGender,
    label: `${lang.name} Male`,
    providerHint: `${lang.code}_m`,
    researchPreview: true,
  },
]);

export function getVoicesForLanguage(lang: TtsLanguageCode): TtsVoiceMeta[] {
  return TTS_VOICES.filter((v) => v.language === lang);
}

/** Counts Unicode code points safely so Indic combining marks & emoji aren't miscounted. */
export function countUnicodeChars(text: string): number {
  return Array.from(text).length;
}
