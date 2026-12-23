export type MatrixLangCode =
  | 'auto'
  | 'en'
  | 'te'
  | 'hi'
  | 'kn'
  | 'ta'
  | 'ml'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'pa'
  | 'ur'
  | 'es'
  | 'fr'
  | 'de'
  | 'ja'
  | 'zh'
  | 'ko'
  | 'ar'
  | 'pt'
  | 'ru';

export type MatrixTone = 'natural' | 'conversational' | 'professional';

export interface MatrixLanguage {
  code: MatrixLangCode;
  name: string;
  nativeName: string;
  bcp47: string;
  rtl?: boolean;
  ttsSupported: boolean;
}

export const MATRIX_LANGUAGES: MatrixLanguage[] = [
  { code: 'auto', name: 'Auto-detect', nativeName: 'Detect language', bcp47: 'en-US', ttsSupported: false },
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-IN', ttsSupported: true },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', ttsSupported: true },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', ttsSupported: true },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', ttsSupported: true },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', ttsSupported: true },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', ttsSupported: true },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', ttsSupported: true },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', ttsSupported: true },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN', ttsSupported: true },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN', ttsSupported: true },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-IN', rtl: true, ttsSupported: true },
  { code: 'es', name: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', ttsSupported: true },
  { code: 'fr', name: 'French', nativeName: 'Français', bcp47: 'fr-FR', ttsSupported: true },
  { code: 'de', name: 'German', nativeName: 'Deutsch', bcp47: 'de-DE', ttsSupported: true },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', bcp47: 'ja-JP', ttsSupported: true },
  { code: 'zh', name: 'Chinese', nativeName: '中文', bcp47: 'zh-CN', ttsSupported: true },
  { code: 'ko', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', ttsSupported: true },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', rtl: true, ttsSupported: true },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', bcp47: 'pt-BR', ttsSupported: true },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', ttsSupported: true },
];

export const MATRIX_LANG_MAP: Record<MatrixLangCode, MatrixLanguage> = Object.fromEntries(
  MATRIX_LANGUAGES.map((l) => [l.code, l])
) as Record<MatrixLangCode, MatrixLanguage>;

export interface MatrixVocabItem {
  word: string;
  translated: string;
  pronunciation?: string;
  partOfSpeech?: string;
  note?: string;
}

export interface MatrixGrammarIssue {
  original: string;
  suggestion: string;
  explanation: string;
}

export interface MatrixGrammarResult {
  hasIssues: boolean;
  correctedText: string;
  issues: MatrixGrammarIssue[];
}

export interface MatrixTranslateResult {
  translatedText: string;
  detectedSourceLang: MatrixLangCode;
  targetLang: MatrixLangCode;
  pronunciation: string;
  difficultWords: string[];
  vocabulary: MatrixVocabItem[];
  grammar: MatrixGrammarResult;
  provider: 'ai' | 'gtx';
  tone: MatrixTone;
}

export interface MatrixHistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: MatrixLangCode;
  targetLang: MatrixLangCode;
  pronunciation: string;
  tone: MatrixTone;
  provider: 'ai' | 'gtx';
  favorite: boolean;
  savedForDaily: boolean;
  createdAt: string;
  vocabulary: MatrixVocabItem[];
}

export interface MatrixSavedVocab {
  id: string;
  word: string;
  translated: string;
  pronunciation?: string;
  sourceLang: MatrixLangCode;
  targetLang: MatrixLangCode;
  savedAt: string;
}
