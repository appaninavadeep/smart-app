export type LanguageCode =
  | 'en'
  | 'hi'
  | 'kn'
  | 'ml'
  | 'ta'
  | 'te'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'pa'
  | 'or'
  | 'as'
  | 'ur'
  | 'sa'
  | 'kok'
  | 'mai'
  | 'ne'
  | 'sd'
  | 'ks'
  | 'doi'
  | 'mni'
  | 'brx'
  | 'sat';

export type LanguageRegion = 'Popular' | 'South' | 'North' | 'East' | 'West' | 'North-East' | 'Classical';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  speechCode: string;
  script: string;
  region: LanguageRegion;
  accent: string;
  dir?: 'ltr' | 'rtl';
  popular?: boolean;
}

/** All 22 Eighth Schedule official languages of India + English (23 total). */
export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', speechCode: 'en-US', script: 'Latin', region: 'Popular', accent: '#38bdf8', popular: true },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechCode: 'hi-IN', script: 'Devanagari', region: 'North', accent: '#f59e0b', popular: true },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', speechCode: 'kn-IN', script: 'Kannada', region: 'South', accent: '#a855f7', popular: true },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', speechCode: 'ml-IN', script: 'Malayalam', region: 'South', accent: '#22d3ee', popular: true },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', speechCode: 'ta-IN', script: 'Tamil', region: 'South', accent: '#f43f5e', popular: true },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', speechCode: 'te-IN', script: 'Telugu', region: 'South', accent: '#10b981', popular: true },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', speechCode: 'bn-IN', script: 'Bengali', region: 'East', accent: '#ec4899', popular: true },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', speechCode: 'mr-IN', script: 'Devanagari', region: 'West', accent: '#fb923c', popular: true },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', speechCode: 'gu-IN', script: 'Gujarati', region: 'West', accent: '#14b8a6' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', speechCode: 'pa-IN', script: 'Gurmukhi', region: 'North', accent: '#eab308' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', speechCode: 'or-IN', script: 'Odia', region: 'East', accent: '#6366f1' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', speechCode: 'as-IN', script: 'Assamese', region: 'North-East', accent: '#34d399' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', speechCode: 'ur-IN', script: 'Nastaliq', region: 'North', accent: '#2dd4bf', dir: 'rtl' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', speechCode: 'sa-IN', script: 'Devanagari', region: 'Classical', accent: '#c084fc' },
  { code: 'kok', name: 'Konkani', nativeName: 'कोंकणी', speechCode: 'kok-IN', script: 'Devanagari', region: 'West', accent: '#60a5fa' },
  { code: 'mai', name: 'Maithili', nativeName: 'मैथिली', speechCode: 'mai-IN', script: 'Devanagari', region: 'East', accent: '#f472b6' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', speechCode: 'ne-IN', script: 'Devanagari', region: 'North-East', accent: '#38bdf8' },
  { code: 'sd', name: 'Sindhi', nativeName: 'سنڌي', speechCode: 'sd-IN', script: 'Arabic', region: 'West', accent: '#fbbf24', dir: 'rtl' },
  { code: 'ks', name: 'Kashmiri', nativeName: 'کٲشُر', speechCode: 'ks-IN', script: 'Perso-Arabic', region: 'North', accent: '#818cf8', dir: 'rtl' },
  { code: 'doi', name: 'Dogri', nativeName: 'डोगरी', speechCode: 'doi-IN', script: 'Devanagari', region: 'North', accent: '#fb7185' },
  { code: 'mni', name: 'Manipuri (Meitei)', nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ', speechCode: 'mni-IN', script: 'Meitei Mayek', region: 'North-East', accent: '#4ade80' },
  { code: 'brx', name: 'Bodo', nativeName: "बर'", speechCode: 'brx-IN', script: 'Devanagari', region: 'North-East', accent: '#a78bfa' },
  { code: 'sat', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', speechCode: 'sat-IN', script: 'Ol Chiki', region: 'East', accent: '#f97316' },
];

export const ALL_LANGUAGE_CODES: LanguageCode[] = SUPPORTED_LANGUAGES.map((l) => l.code);

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LanguageCode, LanguageMeta>
);

export type ThemePreference = 'dark' | 'light' | 'system';
export type ViewMode = '3d' | '2d';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  selected_languages: LanguageCode[];
  daily_reminder_time: string;
  notifications_enabled: boolean;
  push_enabled: boolean;
  theme_preference: ThemePreference;
  view_mode: ViewMode;
  onboarding_completed: boolean;
  created_at: string;
  auth_mode: 'supabase' | 'local';
}

export type GoalStatus = 'active' | 'paused' | 'completed';
export type TaskStatus = 'pending' | 'completed' | 'partial' | 'missed';

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description: string;
  total_workload: number;
  completed_workload: number;
  unit_type: string;
  start_date: string; // YYYY-MM-DD
  deadline: string;   // YYYY-MM-DD
  daily_reminder_time: string;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface DailyTask {
  id: string;
  goal_id: string;
  user_id: string;
  task_date: string; // YYYY-MM-DD
  target_amount: number;
  completed_amount: number;
  range_start: number;
  range_end: number;
  status: TaskStatus;
}

export interface GoalProgressLog {
  id: string;
  goal_id: string;
  user_id: string;
  log_date: string;
  units_completed: number;
  notes: string;
  created_at: string;
}

export type VocabCategory =
  | 'Daily Greetings'
  | 'Food'
  | 'Travel'
  | 'Numbers'
  | 'Education'
  | 'Technology'
  | 'Family'
  | 'Shopping'
  | 'Business'
  | 'Daily Conversations';

export interface VocabTranslationItem {
  native_script: string;
  transliteration: string;
  verified?: boolean;
}

export interface VocabEntry {
  id: string;
  slug: string;
  category: VocabCategory;
  english_word: string;
  part_of_speech: string;
  meaning: string;
  example_sentence: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  translations: Partial<Record<LanguageCode, VocabTranslationItem>>;
}

export interface VocabCorrection {
  vocab_id: string;
  language_code: LanguageCode;
  suggested_native: string;
  suggested_transliteration: string;
  note: string;
  submitted_at: string;
}

export type QuizType = 'flashcards' | 'mcq' | 'translation' | 'match' | 'pronunciation' | 'daily_test';

export interface QuizResult {
  id: string;
  quiz_type: QuizType;
  score: number;
  total_questions: number;
  completed_at: string;
}

export interface DocumentFolder {
  id: string;
  user_id: string;
  name: string;
  is_system: boolean;
  created_at: string;
}

export interface VaultDocument {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  page_count: number;
  source: 'scanner' | 'upload';
  created_at: string;
  updated_at: string;
  has_local_blob?: boolean;
}

export type EnhancementMode =
  | 'original'
  | 'auto'
  | 'color'
  | 'grayscale'
  | 'bw'
  | 'lighten'
  | 'darken';

export interface CornerPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export type PageAnnotation =
  | {
      id: string;
      type: 'pen';
      color: string;
      width: number;
      points: CornerPoint[];
    }
  | {
      id: string;
      type: 'highlight' | 'rect' | 'circle';
      color: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      id: string;
      type: 'text' | 'note' | 'date';
      color: string;
      x: number;
      y: number;
      text: string;
      fontSize: number;
    }
  | {
      id: string;
      type: 'signature';
      x: number;
      y: number;
      width: number;
      height: number;
      dataUrl: string;
    };

export interface PdfExportOptions {
  pageSize: 'a4' | 'a3' | 'letter' | 'original';
  orientation: 'auto' | 'portrait' | 'landscape';
  marginMm: number;
  quality: number; // 0.45..0.95
  compress: boolean;
}

export interface ScannedPage {
  id: string;
  originalDataUrl: string;
  processedDataUrl: string;
  mode: EnhancementMode;
  rotation: number;
  contrast: number;
  brightness: number;
  sharpness?: number;
  denoise?: boolean;
  sharpen: boolean;
  width: number;
  height: number;
  timestamp: string;
  label?: string;
  ocrText?: string;
  annotations?: PageAnnotation[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: 'planner' | 'language' | 'vault' | 'system';
  read: boolean;
  created_at: string;
  link?: string;
}

export interface StageCompletionRecord {
  completed: boolean;
  correct: number;
  total: number;
  scorePct: number;
  spokenCount: number;
  stars: number;
}
