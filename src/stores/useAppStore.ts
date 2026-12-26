import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DailyTask,
  DocumentFolder,
  Goal,
  GoalProgressLog,
  LanguageCode,
  NotificationItem,
  QuizResult,
  ThemePreference,
  UserProfile,
  VaultDocument,
  ViewMode,
  VocabCorrection,
} from '@/types';
import { DEFAULT_VAULT_FOLDERS } from '@/data/vocabulary';
import { addDays, recalculateGoalSchedule, todayKey } from '@/utils/planner';
import {
  isSupabaseConfigured,
  OAUTH_NEXT_STORAGE_KEY,
  sanitizePostAuthPath,
  supabase,
} from '@/services/supabase';
import { useStatusStore } from '@/stores/useStatusStore';
import {
  deleteVaultBlob,
  deleteSessionVaultBlob,
  setSessionVaultBlob,
} from '@/utils/vaultDb';
import { safeHashPassword, safeUUID } from '@/utils/safeCrypto';

interface LocalCredential {
  email: string;
  passwordHash: string;
  profile: UserProfile;
}

const hashPassword = safeHashPassword;

function applyThemeToDocument(theme: ThemePreference) {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', resolved);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', resolved === 'light' ? '#e9ebee' : '#141416');
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.classList.toggle('light', resolved === 'light');
  try {
    if (theme === 'system') localStorage.removeItem('slh-color-scheme');
    else localStorage.setItem('slh-color-scheme', theme);
  } catch {
    // ignore storage errors
  }
}

function createInitialFolders(userId: string): DocumentFolder[] {
  const now = new Date().toISOString();
  return DEFAULT_VAULT_FOLDERS.map((name, idx) => ({
    id: `folder-${userId}-${idx}`,
    user_id: userId,
    name,
    is_system: true,
    created_at: now,
  }));
}

function createStarterGoal(userId: string): { goal: Goal; tasks: DailyTask[] } {
  const start = todayKey();
  const deadline = addDays(start, 29);
  const now = new Date().toISOString();
  const goal: Goal = {
    id: safeUUID(),
    user_id: userId,
    title: 'Complete 500-Page Book',
    description:
      'Smart Goal Divider sample: 500 pages over 30 days (first 20 days: 17 pages, last 10 days: 16 pages).',
    total_workload: 500,
    completed_workload: 0,
    unit_type: 'pages',
    start_date: start,
    deadline,
    daily_reminder_time: '08:00',
    status: 'active',
    created_at: now,
    updated_at: now,
  };
  return { goal, tasks: recalculateGoalSchedule(goal, [], start) };
}

let authSubscriptionRegistered = false;
let initAuthPromise: Promise<void> | null = null;
let googleAuthInFlight = false;
const attemptedOAuthCodes = new Set<string>();

interface AppState {
  user: UserProfile | null;
  authInitialized: boolean;
  lastSyncError: string | null;
  localAccounts: Record<string, LocalCredential>;

  goals: Goal[];
  dailyTasks: DailyTask[];
  progressLogs: GoalProgressLog[];

  favorites: string[];
  learnedWords: string[];
  searchHistory: string[];
  quizResults: QuizResult[];
  vocabCorrections: VocabCorrection[];
  // Duolingo-style unlimited free gamification (no hearts/credits!)
  langXp: number;
  currentCombo: number;
  bestCombo: number;
  comboPacks: number;
  unlockedLevel: number;
  completedLevels: number[];
  levelStars: Record<number, number>;

  folders: DocumentFolder[];
  documents: VaultDocument[];

  notifications: NotificationItem[];
  theme: ThemePreference;
  viewMode: ViewMode;

  initAuth: () => Promise<void>;
  clearSyncError: () => void;
  syncFromSupabase: (uid: string, email: string, fallbackName: string, createdAt: string) => Promise<void>;

  registerUser: (input: {
    fullName: string;
    email: string;
    password: string;
    selectedLanguages: LanguageCode[];
    dailyReminderTime: string;
    notificationsEnabled: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginUser: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  continueAsGuest: () => void;
  loginWithGoogle: (redirectToPath?: string) => Promise<{ ok: boolean; error?: string }>;
  sendEmailOtp: (email: string, fullName?: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmailOtp: (
    email: string,
    token: string,
    fullName?: string,
    selectedLanguages?: LanguageCode[]
  ) => Promise<{ ok: boolean; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  persistLearningProgress: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  deleteAccount: () => Promise<void>;

  setTheme: (theme: ThemePreference) => void;
  setViewMode: (mode: ViewMode) => void;

  addGoal: (input: {
    title: string;
    description: string;
    total_workload: number;
    unit_type: string;
    start_date: string;
    deadline: string;
    daily_reminder_time: string;
  }) => Promise<Goal>;
  updateGoal: (goalId: string, patch: Partial<Goal>) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  logGoalProgress: (goalId: string, unitsDelta: number, note?: string) => Promise<void>;
  toggleTaskComplete: (taskId: string) => Promise<void>;

  toggleFavoriteWord: (vocabId: string) => void;
  markWordLearned: (vocabId: string) => void;
  addSearchTerm: (term: string) => void;
  recordQuizResult: (result: Omit<QuizResult, 'id' | 'completed_at'>) => void;
  submitVocabCorrection: (correction: Omit<VocabCorrection, 'submitted_at'>) => void;
  recordLanguageAnswer: (correct: boolean) => { pointsEarned: number; comboPackUnlocked: boolean; newCombo: number };
  completeLearningLevel: (level: number, scorePct: number, xpBonus: number) => void;

  createFolder: (name: string) => Promise<DocumentFolder>;
  uploadDocument: (input: {
    title: string;
    folderId: string | null;
    blob: Blob;
    mimeType: string;
    pageCount: number;
    source: 'scanner' | 'upload';
  }) => Promise<VaultDocument>;
  updateDocumentBlob: (
    docId: string,
    input: { blob: Blob; pageCount: number; title?: string }
  ) => Promise<void>;
  renameDocument: (docId: string, title: string) => Promise<void>;
  moveDocument: (docId: string, folderId: string | null) => Promise<void>;
  deleteDocument: (docId: string) => Promise<void>;

  addNotification: (n: Omit<NotificationItem, 'id' | 'created_at' | 'read'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

let activeSyncUid: string | null = null;

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      user: null,
      authInitialized: false,
      lastSyncError: null,
      localAccounts: {},
      goals: [],
      dailyTasks: [],
      progressLogs: [],
      favorites: [],
      learnedWords: [],
      searchHistory: [],
      quizResults: [],
      vocabCorrections: [],
      langXp: 0,
      currentCombo: 0,
      bestCombo: 0,
      comboPacks: 0,
      unlockedLevel: 1,
      completedLevels: [],
      levelStars: {},
      folders: [],
      documents: [],
      notifications: [],
      theme: 'dark',
      viewMode: '3d',

      clearSyncError: () => set({ lastSyncError: null }),

      syncFromSupabase: async (uid, email, fallbackName, createdAt) => {
        if (!supabase) return;

        // Immediately unblock UI & route guards with session user (zero waiting for 10 DB queries!)
        const existingUser = get().user;
        if (!existingUser || existingUser.id !== uid) {
          const fastProfile: UserProfile = {
            id: uid,
            full_name: fallbackName,
            email,
            phone: null,
            avatar_url: null,
            selected_languages: ['en', 'hi', 'kn', 'ml', 'ta', 'te'],
            daily_reminder_time: '08:00',
            notifications_enabled: false,
            push_enabled: false,
            theme_preference: get().theme,
            view_mode: get().viewMode,
            onboarding_completed: true,
            created_at: createdAt,
            auth_mode: 'supabase',
          };
          set((s) => ({
            user: fastProfile,
            folders: s.folders.length ? s.folders : createInitialFolders(uid),
            lastSyncError: null,
            authInitialized: true,
          }));
        } else {
          set({ authInitialized: true });
        }

        // Avoid duplicate concurrent background DB syncs for the same user
        if (activeSyncUid === uid) return;
        activeSyncUid = uid;

        try {
          const withTimeout = <T,>(p: PromiseLike<T>, ms = 6000): Promise<T> =>
            Promise.race([
              Promise.resolve(p),
              new Promise<T>((_, reject) =>
                window.setTimeout(() => reject(new Error('Cloud sync timed out.')), ms)
              ),
            ]);

          const [
            { data: profileRow },
            { data: langRows },
            { data: goalRows },
            { data: taskRows },
            { data: logRows },
            { data: quizRows },
            { data: folderRows },
            { data: docRows },
            { data: notifPref },
            { data: ulpRow },
          ] = await withTimeout(
            Promise.all([
              supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
              supabase.from('user_languages').select('language_code').eq('user_id', uid),
              supabase.from('goals').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
              supabase.from('daily_tasks').select('*').eq('user_id', uid),
              supabase.from('goal_progress').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(60),
              supabase.from('quiz_results').select('*').eq('user_id', uid).order('completed_at', { ascending: false }).limit(50),
              supabase.from('document_folders').select('*').eq('user_id', uid).order('created_at', { ascending: true }),
              supabase.from('documents').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
              supabase.from('notification_preferences').select('*').eq('user_id', uid).maybeSingle(),
              supabase.from('user_learning_progress').select('*').eq('user_id', uid).maybeSingle(),
            ])
          );

          if (!profileRow && uid) {
            void supabase.from('profiles').upsert({
              id: uid,
              full_name: fallbackName,
              email,
              onboarding_completed: true,
            });
          }

          const langs = (langRows?.map((r) => r.language_code as LanguageCode) ?? ['en', 'hi', 'kn', 'ml', 'ta', 'te']).slice(0, 6);
          const profile: UserProfile = {
            id: uid,
            full_name: profileRow?.full_name ?? fallbackName,
            email: profileRow?.email ?? email,
            phone: profileRow?.phone ?? null,
            avatar_url: profileRow?.avatar_url ?? null,
            selected_languages: langs.length ? langs : ['en', 'hi', 'kn', 'ml'],
            daily_reminder_time: profileRow?.daily_reminder_time?.slice(0, 5) ?? '08:00',
            notifications_enabled: Boolean(notifPref?.browser_enabled),
            push_enabled: Boolean(notifPref?.push_enabled),
            theme_preference: (profileRow?.theme_preference as ThemePreference) ?? 'dark',
            view_mode: (profileRow?.view_mode as ViewMode) ?? '3d',
            onboarding_completed: profileRow?.onboarding_completed ?? true,
            created_at: profileRow?.created_at ?? createdAt,
            auth_mode: 'supabase',
          };

          set({
            user: profile,
            theme: profile.theme_preference,
            viewMode: profile.view_mode,
            goals: (goalRows as Goal[]) ?? [],
            dailyTasks: (taskRows as DailyTask[]) ?? [],
            progressLogs: (logRows as GoalProgressLog[]) ?? [],
            quizResults: (quizRows as QuizResult[]) ?? [],
            folders:
              folderRows && folderRows.length > 0
                ? (folderRows as DocumentFolder[])
                : createInitialFolders(uid),
            documents: (docRows as VaultDocument[]) ?? [],
            langXp: ulpRow?.lang_xp ?? 0,
            currentCombo: ulpRow?.current_combo ?? 0,
            bestCombo: ulpRow?.best_combo ?? 0,
            comboPacks: ulpRow?.combo_packs ?? 0,
            unlockedLevel: ulpRow?.unlocked_level ?? 1,
            completedLevels: (ulpRow?.completed_levels as number[]) ?? [],
            levelStars: (ulpRow?.level_stars as Record<number, number>) ?? {},
            favorites: (ulpRow?.favorite_slugs as string[]) ?? [],
            learnedWords: (ulpRow?.learned_slugs as string[]) ?? [],
            searchHistory: (ulpRow?.search_history as string[]) ?? [],
            lastSyncError: null,
            authInitialized: true,
          });
          applyThemeToDocument(profile.theme_preference);
          useStatusStore.getState().reportNetworkSuccess();
        } catch (err) {
          useStatusStore.getState().reportNetworkFailure(err, `sync-${uid}`, () =>
            get().syncFromSupabase(uid, email, fallbackName, createdAt)
          );
          // Session user is already active; keep workspace open without blocking UI
          set({ authInitialized: true });
        } finally {
          if (activeSyncUid === uid) activeSyncUid = null;
        }
      },

      initAuth: async () => {
        applyThemeToDocument(get().theme);
        if (!isSupabaseConfigured || !supabase) {
          set({ authInitialized: true });
          return;
        }

        if (!authSubscriptionRegistered) {
          authSubscriptionRegistered = true;
          supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT') {
              activeSyncUid = null;
              set({ user: null, authInitialized: true });
            } else if (
              session?.user &&
              (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')
            ) {
              const u = session.user;
              void get().syncFromSupabase(
                u.id,
                u.email ?? '',
                u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email?.split('@')[0] ?? 'Learner',
                u.created_at
              );
            }
          });
        }

        if (initAuthPromise) {
          return initAuthPromise;
        }

        initAuthPromise = (async () => {
          try {
            const params = new URLSearchParams(window.location.search);
            const oauthCode = params.get('code');
            const hasHashToken = window.location.hash.includes('access_token=');
            let timedOut = false;

            // Wait once for Supabase's internal _initialize() / detectSessionInUrl, bounded to 5s
            const sessionRes = await Promise.race([
              supabase.auth.getSession(),
              new Promise<{ data: { session: null } }>((resolve) =>
                window.setTimeout(() => {
                  timedOut = true;
                  resolve({ data: { session: null } });
                }, 5000)
              ),
            ]);
            let session = sessionRes.data.session;
            let oauthExchangeError: string | null = null;

            if (!session && oauthCode && !attemptedOAuthCodes.has(oauthCode)) {
              attemptedOAuthCodes.add(oauthCode);
              try {
                const exchanged = await Promise.race([
                  supabase.auth.exchangeCodeForSession(oauthCode),
                  new Promise<{ data: { session: null }; error?: { message: string } | null }>((resolve) =>
                    window.setTimeout(
                      () => resolve({ data: { session: null }, error: { message: 'Authentication timed out while verifying Google session.' } }),
                      5000
                    )
                  ),
                ]);
                if (exchanged.data?.session) {
                  session = exchanged.data.session;
                } else if ('error' in exchanged && exchanged.error?.message) {
                  oauthExchangeError = exchanged.error.message;
                }
              } catch (err) {
                oauthExchangeError =
                  err instanceof Error ? err.message : 'Could not complete Google session verification.';
              }
            }

            if (oauthCode) {
              params.delete('code');
              const nextQs = params.toString();
              const cleanUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
              window.history.replaceState({}, document.title, cleanUrl);
            }

            const u = session?.user;
            if (u) {
              await get().syncFromSupabase(
                u.id,
                u.email ?? '',
                u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email?.split('@')[0] ?? 'Learner',
                u.created_at
              );
            } else {
              const currentUser = get().user;
              const clearStaleSupabase = !timedOut && !oauthCode && !hasHashToken && currentUser?.auth_mode === 'supabase';
              set({
                ...(clearStaleSupabase ? { user: null } : {}),
                ...(oauthExchangeError ? { lastSyncError: oauthExchangeError } : {}),
                authInitialized: true,
              });
            }
          } catch {
            set({ authInitialized: true });
          } finally {
            initAuthPromise = null;
          }
        })();

        return initAuthPromise;
      },

      registerUser: async ({ fullName, email, password, selectedLanguages, dailyReminderTime, notificationsEnabled }) => {
        const cleanEmail = email.trim().toLowerCase();
        const languages: LanguageCode[] = (selectedLanguages.length ? selectedLanguages : (['en'] as LanguageCode[])).slice(0, 6);

        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: { data: { full_name: fullName.trim() } },
          });
          if (error) {
            if (error.message.toLowerCase().includes('rate limit') || error.message.toLowerCase().includes('security purposes')) {
              return {
                ok: false,
                error:
                  'Account creation email limit reached. Check your inbox/Spam for the confirmation email already sent — OR turn OFF "Confirm email" in Supabase Dashboard → Authentication → Providers → Email — OR click "Skip Login & Open Instant Guest Mode" below.',
              };
            }
            return { ok: false, error: error.message };
          }
          if (!data.user) {
            return { ok: false, error: 'Account created — please verify your email before logging in.' };
          }

          // Supabase returns an empty identities array when the email is already registered
          if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            return {
              ok: false,
              error:
                'An account with this email already exists! Please go to Sign In (or use Forgot Password to reset your password).',
            };
          }

          if (!data.session) {
            return {
              ok: false,
              error:
                'Account created! Check your inbox & Spam folder for the confirmation email. If nothing arrives, disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email for instant signup.',
            };
          }

          const uid = data.user.id;
          const now = new Date().toISOString();
          await supabase.from('profiles').upsert({
            id: uid,
            full_name: fullName.trim(),
            email: cleanEmail,
            daily_reminder_time: `${dailyReminderTime}:00`,
            onboarding_completed: true,
          });
          await supabase.from('user_languages').upsert(
            languages.map((code, i) => ({ user_id: uid, language_code: code, is_primary: i === 0 })),
            { onConflict: 'user_id,language_code' }
          );
          await supabase.from('notification_preferences').upsert({
            user_id: uid,
            browser_enabled: notificationsEnabled,
            reminder_time: `${dailyReminderTime}:00`,
          });
          const starterFolders = DEFAULT_VAULT_FOLDERS.map((name) => ({
            user_id: uid,
            name,
            is_system: true,
          }));
          const { data: insertedFolders } = await supabase
            .from('document_folders')
            .upsert(starterFolders, { onConflict: 'user_id,name' })
            .select();

          const starter = createStarterGoal(uid);
          await supabase.from('goals').insert({
            id: starter.goal.id,
            user_id: uid,
            title: starter.goal.title,
            description: starter.goal.description,
            total_workload: starter.goal.total_workload,
            completed_workload: 0,
            unit_type: starter.goal.unit_type,
            start_date: starter.goal.start_date,
            deadline: starter.goal.deadline,
            daily_reminder_time: `${starter.goal.daily_reminder_time}:00`,
            status: 'active',
          });
          await supabase.from('daily_tasks').insert(
            starter.tasks.map((t) => ({
              goal_id: t.goal_id,
              user_id: uid,
              task_date: t.task_date,
              target_amount: t.target_amount,
              completed_amount: t.completed_amount,
              range_start: t.range_start,
              range_end: t.range_end,
              status: t.status,
            }))
          );

          const profile: UserProfile = {
            id: uid,
            full_name: fullName.trim(),
            email: cleanEmail,
            selected_languages: languages,
            daily_reminder_time: dailyReminderTime,
            notifications_enabled: notificationsEnabled,
            push_enabled: false,
            theme_preference: get().theme,
            view_mode: get().viewMode,
            onboarding_completed: true,
            created_at: now,
            auth_mode: 'supabase',
          };
          set((s) => ({
            user: profile,
            folders: (insertedFolders as DocumentFolder[]) ?? createInitialFolders(uid),
            goals: [starter.goal],
            dailyTasks: starter.tasks,
            notifications: [
              {
                id: `notif-welcome-${Date.now()}`,
                title: 'Cloud Workspace Connected',
                body: `Synced with Supabase across ${languages.length} language(s). Daily reminder set for ${dailyReminderTime}.`,
                type: 'system',
                read: false,
                created_at: now,
                link: '/hub',
              },
              ...s.notifications,
            ],
          }));
          return { ok: true };
        }

        // Local encrypted-hash fallback when Supabase credentials are not yet configured
        const accounts = get().localAccounts;
        if (accounts[cleanEmail]) {
          return { ok: false, error: 'An account with this email already exists on this device. Please sign in.' };
        }
        const uid = `local-${safeUUID()}`;
        const now = new Date().toISOString();
        const passwordHash = await hashPassword(password);
        const profile: UserProfile = {
          id: uid,
          full_name: fullName.trim(),
          email: cleanEmail,
          selected_languages: languages,
          daily_reminder_time: dailyReminderTime,
          notifications_enabled: notificationsEnabled,
          push_enabled: false,
          theme_preference: get().theme,
          view_mode: get().viewMode,
          onboarding_completed: true,
          created_at: now,
          auth_mode: 'local',
        };
        const starter = createStarterGoal(uid);
        set((s) => ({
          user: profile,
          localAccounts: {
            ...s.localAccounts,
            [cleanEmail]: { email: cleanEmail, passwordHash, profile },
          },
          folders: createInitialFolders(uid),
          goals: [starter.goal],
          dailyTasks: starter.tasks,
          notifications: [
            {
              id: `notif-welcome-${Date.now()}`,
              title: 'Local Workspace Ready',
              body: `Running offline on this device. Connect Supabase in Settings/.env to enable cloud sync.`,
              type: 'system',
              read: false,
              created_at: now,
              link: '/settings',
            },
            ...s.notifications,
          ],
        }));
        return { ok: true };
      },

      loginUser: async (email, password) => {
        const cleanEmail = email.trim().toLowerCase();
        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
          if (error) {
            if (error.message.toLowerCase().includes('rate limit') || error.message.toLowerCase().includes('security purposes')) {
              return {
                ok: false,
                error:
                  'Account creation email limit reached. Check your inbox/Spam for the confirmation email already sent — OR turn OFF "Confirm email" in Supabase Dashboard → Authentication → Providers → Email — OR click "Skip Login & Open Instant Guest Mode" below.',
              };
            }
            return { ok: false, error: error.message };
          }
          await get().initAuth();
          return { ok: true };
        }
        const record = get().localAccounts[cleanEmail];
        if (!record) {
          return { ok: false, error: 'No local account found for this email. Create an account first.' };
        }
        const hashed = await hashPassword(password);
        if (hashed !== record.passwordHash) {
          return { ok: false, error: 'Incorrect password. Please try again.' };
        }
        set((s) => ({
          user: record.profile,
          folders: s.folders.length ? s.folders : createInitialFolders(record.profile.id),
        }));
        return { ok: true };
      },

      persistLearningProgress: async () => {
        const s = get();
        if (!isSupabaseConfigured || !supabase || s.user?.auth_mode !== 'supabase') return;
        await supabase.from('user_learning_progress').upsert({
          user_id: s.user.id,
          lang_xp: s.langXp,
          current_combo: s.currentCombo,
          best_combo: s.bestCombo,
          combo_packs: s.comboPacks,
          unlocked_level: s.unlockedLevel,
          completed_levels: s.completedLevels,
          level_stars: s.levelStars,
          favorite_slugs: s.favorites,
          learned_slugs: s.learnedWords,
          search_history: s.searchHistory,
        });
      },

      continueAsGuest: () => {
        const existing = get().user;
        if (existing) return;
        const uid = `guest-local`;
        const now = new Date().toISOString();
        const profile: UserProfile = {
          id: uid,
          full_name: 'Guest Explorer',
          email: 'guest@local.device',
          selected_languages: ['en', 'hi', 'kn', 'ml', 'ta', 'te'],
          daily_reminder_time: '08:00',
          notifications_enabled: false,
          push_enabled: false,
          theme_preference: get().theme,
          view_mode: get().viewMode,
          onboarding_completed: true,
          created_at: now,
          auth_mode: 'local',
        };
        const starter = get().goals.length === 0 ? createStarterGoal(uid) : null;
        set((s) => ({
          user: profile,
          folders: s.folders.length ? s.folders : createInitialFolders(uid),
          goals: starter ? [starter.goal] : s.goals,
          dailyTasks: starter ? starter.tasks : s.dailyTasks,
          authInitialized: true,
        }));
      },

      loginWithGoogle: async (redirectToPath) => {
        if (!isSupabaseConfigured || !supabase) {
          return { ok: false, error: 'Google OAuth requires Supabase configuration.' };
        }
        googleAuthInFlight = true;

        try {
          try {
            sessionStorage.setItem(OAUTH_NEXT_STORAGE_KEY, sanitizePostAuthPath(redirectToPath));
          } catch {
            // ignore sessionStorage restrictions
          }

          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: `${window.location.origin}/auth/callback`,
              skipBrowserRedirect: true,
            },
          });
          if (error) {
            return { ok: false, error: error.message };
          }
          if (!data?.url) {
            return { ok: false, error: 'Could not build Google OAuth URL.' };
          }

          window.location.assign(data.url);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to start Google sign-in.',
          };
        } finally {
          window.setTimeout(() => {
            googleAuthInFlight = false;
          }, 3000);
        }
      },

      sendEmailOtp: async (email, fullName) => {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return { ok: false, error: 'Enter a valid email address.' };
        }
        if (!isSupabaseConfigured || !supabase) {
          return {
            ok: false,
            error: 'Email OTP requires Supabase configuration (.env). Use Email Password or Guest Mode locally.',
          };
        }

        try {
          const { error } = await supabase.auth.signInWithOtp({
            email: cleanEmail,
            options: {
              shouldCreateUser: true,
              emailRedirectTo: `${window.location.origin}/auth/callback`,
              ...(fullName?.trim() ? { data: { full_name: fullName.trim() } } : {}),
            },
          });
          if (error) {
            const msg = error.message.toLowerCase();
            if (msg.includes('rate limit') || msg.includes('security purposes')) {
              return {
                ok: false,
                error:
                  'Email OTP limit reached. Check your inbox/Spam for the code already sent, or wait ~60 seconds before requesting another.',
              };
            }
            return { ok: false, error: error.message };
          }
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to send Email OTP.',
          };
        }
      },

      verifyEmailOtp: async (email, token, fullName, selectedLanguages) => {
        const cleanEmail = email.trim().toLowerCase();
        const code = token.replace(/\s+/g, '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return { ok: false, error: 'Enter a valid email address.' };
        }
        if (!/^\d{6,8}$/.test(code)) {
          return { ok: false, error: 'Enter the 6-digit verification code sent to your email.' };
        }
        if (!isSupabaseConfigured || !supabase) {
          return {
            ok: false,
            error: 'Email OTP requires Supabase configuration (.env).',
          };
        }

        try {
          const { data, error } = await supabase.auth.verifyOtp({
            email: cleanEmail,
            token: code,
            type: 'email',
          });
          if (error) {
            return { ok: false, error: error.message };
          }
          if (!data.user) {
            return { ok: false, error: 'Verification succeeded without an active user session. Please try again.' };
          }

          const uid = data.user.id;
          const resolvedName =
            fullName?.trim() ||
            data.user.user_metadata?.full_name ||
            data.user.user_metadata?.name ||
            cleanEmail.split('@')[0] ||
            'Learner';

          if (fullName?.trim()) {
            await supabase
              .from('profiles')
              .upsert({ id: uid, full_name: fullName.trim(), email: cleanEmail, onboarding_completed: true });
          }

          if (selectedLanguages?.length) {
            const langs = selectedLanguages.slice(0, 6);
            await supabase.from('user_languages').delete().eq('user_id', uid);
            await supabase
              .from('user_languages')
              .insert(langs.map((language_code, idx) => ({ user_id: uid, language_code, priority: idx + 1 })));
          }

          await get().syncFromSupabase(uid, data.user.email ?? cleanEmail, resolvedName, data.user.created_at);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to verify Email OTP.',
          };
        }
      },

      updatePassword: async (newPassword) => {
        if (!isSupabaseConfigured || !supabase) {
          return { ok: false, error: 'Password updates require Supabase Auth.' };
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      },

      sendPasswordReset: async (email) => {
        const cleanEmail = email.trim().toLowerCase();
        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: `${window.location.origin}/reset-password`,
          });
          if (error) {
            if (error.message.toLowerCase().includes('rate limit')) {
              return {
                ok: false,
                error:
                  'Supabase free email limit reached (max ~2–4 emails/hour). Wait 1 hour, OR delete & recreate the user in Supabase Dashboard → Authentication → Users (with Confirm email OFF) for instant access, OR configure custom SMTP.',
              };
            }
            return { ok: false, error: error.message };
          }
          return {
            ok: true,
            message: 'Password reset link sent! Open ONLY the newest email in your inbox or Spam folder.',
          };
        }
        return {
          ok: true,
          message: 'Local mode cannot send emails. Connect Supabase Auth (.env) to enable email recovery.',
        };
      },

      logout: async () => {
        const currentAuthMode = get().user?.auth_mode;
        activeSyncUid = null;
        googleAuthInFlight = false;
        try {
          sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
        set({
          user: null,
          authInitialized: true,
          goals: [],
          dailyTasks: [],
          progressLogs: [],
          favorites: [],
          learnedWords: [],
          searchHistory: [],
          quizResults: [],
          folders: [],
          documents: [],
          langXp: 0,
          currentCombo: 0,
          bestCombo: 0,
          comboPacks: 0,
          unlockedLevel: 1,
          completedLevels: [],
          levelStars: {},
          lastSyncError: null,
        });
        if (isSupabaseConfigured && supabase && currentAuthMode === 'supabase') {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
          void supabase.auth.signOut().catch(() => undefined);
        }
      },

      updateProfile: async (patch) => {
        const current = get().user;
        if (!current) return;
        const cleanLangs = patch.selected_languages
          ? Array.from(new Set(patch.selected_languages)).slice(0, 6)
          : undefined;
        const safePatch = cleanLangs ? { ...patch, selected_languages: cleanLangs } : patch;
        const updated: UserProfile = { ...current, ...safePatch };

        // Apply locally right away so Language Matrix & Settings stay in sync immediately
        set((s) => ({
          user: updated,
          localAccounts:
            current.auth_mode === 'local' && s.localAccounts[current.email]
              ? {
                  ...s.localAccounts,
                  [current.email]: { ...s.localAccounts[current.email], profile: updated },
                }
              : s.localAccounts,
        }));

        if (isSupabaseConfigured && supabase && current.auth_mode === 'supabase') {
          const reminderForDb =
            updated.daily_reminder_time.length === 5
              ? `${updated.daily_reminder_time}:00`
              : updated.daily_reminder_time;
          const { error } = await supabase
            .from('profiles')
            .update({
              full_name: updated.full_name,
              avatar_url: updated.avatar_url ?? null,
              daily_reminder_time: reminderForDb,
              theme_preference: updated.theme_preference,
              view_mode: updated.view_mode,
              onboarding_completed: updated.onboarding_completed,
            })
            .eq('id', current.id);
          if (error) set({ lastSyncError: error.message });

          if (cleanLangs) {
            await supabase.from('user_languages').delete().eq('user_id', current.id);
            const { error: langErr } = await supabase.from('user_languages').insert(
              cleanLangs.map((code, i) => ({
                user_id: current.id,
                language_code: code,
                is_primary: i === 0,
              }))
            );
            if (langErr) set({ lastSyncError: langErr.message });
          }
        }
      },

      deleteAccount: async () => {
        const current = get().user;
        if (!current) return;
        if (isSupabaseConfigured && supabase && current.auth_mode === 'supabase') {
          await supabase.from('profiles').delete().eq('id', current.id);
          await supabase.auth.signOut().catch(() => undefined);
        }
        const remaining = { ...get().localAccounts };
        delete remaining[current.email];
        set({
          user: null,
          localAccounts: remaining,
          goals: [],
          dailyTasks: [],
          progressLogs: [],
          favorites: [],
          learnedWords: [],
          documents: [],
          folders: [],
          quizResults: [],
          notifications: [],
        });
      },

      setTheme: (theme) => {
        applyThemeToDocument(theme);
        set({ theme });
        if (get().user) void get().updateProfile({ theme_preference: theme });
      },

      setViewMode: (viewMode) => {
        set({ viewMode });
        if (get().user) void get().updateProfile({ view_mode: viewMode });
      },

      addGoal: async (input) => {
        const uid = get().user?.id ?? 'guest';
        const now = new Date().toISOString();
        const goal: Goal = {
          id: safeUUID(),
          user_id: uid,
          title: input.title.trim(),
          description: input.description.trim(),
          total_workload: Math.max(1, Math.round(input.total_workload)),
          completed_workload: 0,
          unit_type: input.unit_type.trim() || 'units',
          start_date: input.start_date,
          deadline: input.deadline,
          daily_reminder_time: input.daily_reminder_time || '08:00',
          status: 'active',
          created_at: now,
          updated_at: now,
        };
        const newTasks = recalculateGoalSchedule(goal, []);
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase.from('goals').insert({
            id: goal.id,
            user_id: uid,
            title: goal.title,
            description: goal.description,
            total_workload: goal.total_workload,
            completed_workload: 0,
            unit_type: goal.unit_type,
            start_date: goal.start_date,
            deadline: goal.deadline,
            daily_reminder_time: `${goal.daily_reminder_time}:00`,
            status: goal.status,
          });
          if (error) {
            set({ lastSyncError: error.message });
          } else if (newTasks.length) {
            await supabase.from('daily_tasks').upsert(
              newTasks.map((t) => ({
                goal_id: t.goal_id,
                user_id: uid,
                task_date: t.task_date,
                target_amount: t.target_amount,
                completed_amount: t.completed_amount,
                range_start: t.range_start,
                range_end: t.range_end,
                status: t.status,
              })),
              { onConflict: 'goal_id,task_date' }
            );
          }
        }
        set((s) => ({
          goals: [goal, ...s.goals],
          dailyTasks: [...s.dailyTasks, ...newTasks],
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'New Goal Created',
              body: `"${goal.title}" divided into ${newTasks[0]?.target_amount ?? 0} ${goal.unit_type}/day.`,
              type: 'planner',
              read: false,
              created_at: now,
              link: '/planner',
            },
            ...s.notifications,
          ],
        }));
        return goal;
      },

      updateGoal: async (goalId, patch) => {
        const existing = get().goals.find((g) => g.id === goalId);
        if (!existing) return;
        const updated: Goal = {
          ...existing,
          ...patch,
          completed_workload: Math.min(
            patch.total_workload ?? existing.total_workload,
            Math.max(0, patch.completed_workload ?? existing.completed_workload)
          ),
          updated_at: new Date().toISOString(),
        };
        const otherTasks = get().dailyTasks.filter((t) => t.goal_id !== goalId);
        const goalTasks = get().dailyTasks.filter((t) => t.goal_id === goalId);
        const recalculated = recalculateGoalSchedule(updated, goalTasks);

        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase
            .from('goals')
            .update({
              title: updated.title,
              description: updated.description,
              total_workload: updated.total_workload,
              completed_workload: updated.completed_workload,
              unit_type: updated.unit_type,
              start_date: updated.start_date,
              deadline: updated.deadline,
              daily_reminder_time: `${updated.daily_reminder_time}:00`,
              status: updated.status,
            })
            .eq('id', goalId);
          if (error) set({ lastSyncError: error.message });
          else if (recalculated.length) {
            await supabase.from('daily_tasks').upsert(
              recalculated.map((t) => ({
                goal_id: t.goal_id,
                user_id: updated.user_id,
                task_date: t.task_date,
                target_amount: t.target_amount,
                completed_amount: t.completed_amount,
                range_start: t.range_start,
                range_end: t.range_end,
                status: t.status,
              })),
              { onConflict: 'goal_id,task_date' }
            );
          }
        }

        set((s) => ({
          goals: s.goals.map((g) => (g.id === goalId ? updated : g)),
          dailyTasks: [...otherTasks, ...recalculated],
        }));
      },

      deleteGoal: async (goalId) => {
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase.from('goals').delete().eq('id', goalId);
          if (error) set({ lastSyncError: error.message });
        }
        set((s) => ({
          goals: s.goals.filter((g) => g.id !== goalId),
          dailyTasks: s.dailyTasks.filter((t) => t.goal_id !== goalId),
          progressLogs: s.progressLogs.filter((l) => l.goal_id !== goalId),
        }));
      },

      logGoalProgress: async (goalId, unitsDelta, note = '') => {
        const goal = get().goals.find((g) => g.id === goalId);
        if (!goal || unitsDelta <= 0) return;
        const today = todayKey();
        const newTotal = Math.min(goal.total_workload, goal.completed_workload + Math.round(unitsDelta));
        const actualDelta = newTotal - goal.completed_workload;
        if (actualDelta <= 0) return;

        const now = new Date().toISOString();
        const updatedGoal: Goal = {
          ...goal,
          completed_workload: newTotal,
          status: newTotal >= goal.total_workload ? 'completed' : goal.status,
          updated_at: now,
        };

        const goalTasks = get().dailyTasks.filter((t) => t.goal_id === goalId);
        const otherTasks = get().dailyTasks.filter((t) => t.goal_id !== goalId);
        const hasToday = goalTasks.some((t) => t.task_date === today);
        const patchedGoalTasks: DailyTask[] = hasToday
          ? goalTasks.map((t) =>
              t.task_date === today ? { ...t, completed_amount: t.completed_amount + actualDelta } : t
            )
          : [
              ...goalTasks,
              {
                id: `task-${goalId}-${today}`,
                goal_id: goalId,
                user_id: goal.user_id,
                task_date: today,
                target_amount: actualDelta,
                completed_amount: actualDelta,
                range_start: goal.completed_workload + 1,
                range_end: newTotal,
                status: 'completed',
              },
            ];

        const recalculated = recalculateGoalSchedule(updatedGoal, patchedGoalTasks, today);
        const logEntry: GoalProgressLog = {
          id: safeUUID(),
          goal_id: goalId,
          user_id: goal.user_id,
          log_date: today,
          units_completed: actualDelta,
          notes: note.trim(),
          created_at: now,
        };

        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          await supabase
            .from('goals')
            .update({ completed_workload: newTotal, status: updatedGoal.status })
            .eq('id', goalId);
          await supabase.from('goal_progress').insert({
            id: logEntry.id,
            goal_id: goalId,
            user_id: goal.user_id,
            log_date: today,
            units_completed: actualDelta,
            notes: logEntry.notes,
          });
          await supabase.from('daily_tasks').upsert(
            recalculated.map((t) => ({
              goal_id: t.goal_id,
              user_id: goal.user_id,
              task_date: t.task_date,
              target_amount: t.target_amount,
              completed_amount: t.completed_amount,
              range_start: t.range_start,
              range_end: t.range_end,
              status: t.status,
            })),
            { onConflict: 'goal_id,task_date' }
          );
        }

        set((s) => ({
          goals: s.goals.map((g) => (g.id === goalId ? updatedGoal : g)),
          dailyTasks: [...otherTasks, ...recalculated],
          progressLogs: [logEntry, ...s.progressLogs],
          notifications:
            updatedGoal.status === 'completed'
              ? [
                  {
                    id: `notif-done-${Date.now()}`,
                    title: 'Goal Completed!',
                    body: `Congratulations! You finished "${updatedGoal.title}".`,
                    type: 'planner',
                    read: false,
                    created_at: now,
                    link: '/planner',
                  },
                  ...s.notifications,
                ]
              : s.notifications,
        }));
      },

      toggleTaskComplete: async (taskId) => {
        const task = get().dailyTasks.find((t) => t.id === taskId);
        if (!task) return;
        const delta = task.target_amount - task.completed_amount;
        if (delta > 0) {
          await get().logGoalProgress(task.goal_id, delta, `Completed daily target for ${task.task_date}`);
        }
      },

      toggleFavoriteWord: (vocabId) => {
        set((s) => ({
          favorites: s.favorites.includes(vocabId)
            ? s.favorites.filter((id) => id !== vocabId)
            : [vocabId, ...s.favorites],
        }));
        void get().persistLearningProgress();
      },

      markWordLearned: (vocabId) => {
        set((s) => ({
          learnedWords: s.learnedWords.includes(vocabId)
            ? s.learnedWords
            : [vocabId, ...s.learnedWords],
        }));
        void get().persistLearningProgress();
      },

      addSearchTerm: (term) => {
        const clean = term.trim();
        if (!clean) return;
        set((s) => ({
          searchHistory: [clean, ...s.searchHistory.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 12),
        }));
        void get().persistLearningProgress();
      },

      recordQuizResult: (result) => {
        const entry: QuizResult = {
          id: safeUUID(),
          completed_at: new Date().toISOString(),
          ...result,
        };
        const user = get().user;
        if (isSupabaseConfigured && supabase && user?.auth_mode === 'supabase') {
          void supabase.from('quiz_results').insert({
            id: entry.id,
            user_id: user.id,
            quiz_type: entry.quiz_type,
            score: entry.score,
            total_questions: entry.total_questions,
          });
        }
        set((s) => ({ quizResults: [entry, ...s.quizResults].slice(0, 50) }));
      },

      submitVocabCorrection: (correction) => {
        const user = get().user;
        if (isSupabaseConfigured && supabase && user?.auth_mode === 'supabase') {
          void supabase.from('vocab_corrections').insert({
            user_id: user.id,
            vocab_slug: correction.vocab_id,
            language_code: correction.language_code,
            suggested_native: correction.suggested_native,
            suggested_transliteration: correction.suggested_transliteration,
            note: correction.note,
          });
        }
        set((s) => ({
          vocabCorrections: [
            { ...correction, submitted_at: new Date().toISOString() },
            ...s.vocabCorrections,
          ],
        }));
      },

      recordLanguageAnswer: (correct) => {
        const state = get();
        if (!correct) {
          set({ currentCombo: 0 });
          void get().persistLearningProgress();
          return { pointsEarned: 0, comboPackUnlocked: false, newCombo: 0 };
        }
        const newCombo = state.currentCombo + 1;
        const basePoints = newCombo >= 5 ? 30 : newCombo >= 3 ? 20 : newCombo >= 2 ? 15 : 10;
        const comboPackUnlocked = newCombo > 0 && newCombo % 5 === 0;
        const packBonus = comboPackUnlocked ? 50 : 0;
        const pointsEarned = basePoints + packBonus;
        set({
          langXp: state.langXp + pointsEarned,
          currentCombo: newCombo,
          bestCombo: Math.max(state.bestCombo, newCombo),
          comboPacks: state.comboPacks + (comboPackUnlocked ? 1 : 0),
        });
        void get().persistLearningProgress();
        return { pointsEarned, comboPackUnlocked, newCombo };
      },

      completeLearningLevel: (level, scorePct, xpBonus) => {
        const state = get();
        const stars = scorePct >= 95 ? 3 : scorePct >= 75 ? 2 : 1;
        const alreadyDone = state.completedLevels.includes(level);
        const nextUnlocked = Math.max(state.unlockedLevel, level + 1);
        set({
          langXp: state.langXp + (alreadyDone ? Math.round(xpBonus / 2) : xpBonus),
          unlockedLevel: nextUnlocked,
          completedLevels: alreadyDone ? state.completedLevels : [...state.completedLevels, level],
          levelStars: {
            ...state.levelStars,
            [level]: Math.max(state.levelStars[level] ?? 0, stars),
          },
          notifications: [
            {
              id: `notif-lvl-${Date.now()}`,
              title: `Level ${level} Completed!`,
              body: `Earned ${stars}★ and unlocked Level ${nextUnlocked}. Keep your unlimited free learning streak going!`,
              type: 'language',
              read: false,
              created_at: new Date().toISOString(),
              link: '/language',
            },
            ...state.notifications,
          ],
        });
        void get().persistLearningProgress();
      },

      createFolder: async (name) => {
        const uid = get().user?.id ?? 'guest';
        const folder: DocumentFolder = {
          id: safeUUID(),
          user_id: uid,
          name: name.trim(),
          is_system: false,
          created_at: new Date().toISOString(),
        };
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase.from('document_folders').insert({
            id: folder.id,
            user_id: uid,
            name: folder.name,
            is_system: false,
          });
          if (error) set({ lastSyncError: error.message });
        }
        set((s) => ({ folders: [...s.folders, folder] }));
        return folder;
      },

      uploadDocument: async ({ title, folderId, blob, mimeType, pageCount, source }) => {
        const uid = get().user?.id ?? 'guest';
        const docId = safeUUID();
        const ext = mimeType.includes('pdf') ? 'pdf' : mimeType.includes('png') ? 'png' : 'jpg';
        const storagePath = `${uid}/${docId}.${ext}`;
        const now = new Date().toISOString();

        let savedToCloud = false;
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error: uploadErr } = await supabase.storage
            .from('documents')
            .upload(storagePath, blob, { contentType: mimeType, upsert: true });
          if (uploadErr) {
            set({ lastSyncError: uploadErr.message });
            throw new Error(`Cloud Vault upload failed: ${uploadErr.message}`);
          }
          const { error: metaErr } = await supabase.from('documents').insert({
            id: docId,
            user_id: uid,
            folder_id: folderId,
            title: title.trim(),
            storage_path: storagePath,
            mime_type: mimeType,
            file_size_bytes: blob.size,
            page_count: pageCount,
            source,
          });
          if (metaErr) {
            await supabase.storage.from('documents').remove([storagePath]).catch(() => undefined);
            set({ lastSyncError: metaErr.message });
            throw new Error(`Cloud Vault database save failed: ${metaErr.message}`);
          }
          savedToCloud = true;
          // Ensure zero binary copies linger in browser device storage
          await deleteVaultBlob(docId).catch(() => undefined);
        } else {
          // Keep guest/preview binary only in RAM so device storage is never consumed
          setSessionVaultBlob(docId, blob);
        }

        const doc: VaultDocument = {
          id: docId,
          user_id: uid,
          folder_id: folderId,
          title: title.trim(),
          storage_path: storagePath,
          mime_type: mimeType,
          file_size_bytes: blob.size,
          page_count: pageCount,
          source,
          created_at: now,
          updated_at: now,
          has_local_blob: !savedToCloud,
        };
        set((s) => ({
          documents: [doc, ...s.documents],
          notifications: [
            {
              id: `notif-doc-${Date.now()}`,
              title: savedToCloud ? 'Saved to Cloud Vault Database' : 'Saved to Vault Session',
              body: `"${doc.title}" (${pageCount}p) ${
                savedToCloud ? 'stored in Supabase database (no device storage used).' : 'ready in session.'
              }`,
              type: 'vault',
              read: false,
              created_at: now,
              link: '/vault',
            },
            ...s.notifications,
          ],
        }));
        return doc;
      },

      updateDocumentBlob: async (docId, { blob, pageCount, title }) => {
        const existing = get().documents.find((d) => d.id === docId);
        if (!existing) return;
        const cleanTitle = title?.trim() || existing.title;
        const now = new Date().toISOString();

        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error: upErr } = await supabase.storage
            .from('documents')
            .upload(existing.storage_path, blob, { contentType: existing.mime_type, upsert: true });
          if (upErr) {
            set({ lastSyncError: upErr.message });
            throw new Error(`Cloud Vault update failed: ${upErr.message}`);
          }
          const { error } = await supabase
            .from('documents')
            .update({
              title: cleanTitle,
              file_size_bytes: blob.size,
              page_count: pageCount,
              updated_at: now,
            })
            .eq('id', docId);
          if (error) {
            set({ lastSyncError: error.message });
            throw new Error(`Cloud Vault database update failed: ${error.message}`);
          }
          await deleteVaultBlob(docId).catch(() => undefined);
        } else {
          setSessionVaultBlob(docId, blob);
        }

        set((s) => ({
          documents: s.documents.map((d) =>
            d.id === docId
              ? {
                  ...d,
                  title: cleanTitle,
                  file_size_bytes: blob.size,
                  page_count: pageCount,
                  updated_at: now,
                  has_local_blob: !(isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase'),
                }
              : d
          ),
        }));
      },

      renameDocument: async (docId, title) => {
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase.from('documents').update({ title: title.trim() }).eq('id', docId);
          if (error) set({ lastSyncError: error.message });
        }
        set((s) => ({
          documents: s.documents.map((d) =>
            d.id === docId ? { ...d, title: title.trim(), updated_at: new Date().toISOString() } : d
          ),
        }));
      },

      moveDocument: async (docId, folderId) => {
        if (isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          const { error } = await supabase.from('documents').update({ folder_id: folderId }).eq('id', docId);
          if (error) set({ lastSyncError: error.message });
        }
        set((s) => ({
          documents: s.documents.map((d) =>
            d.id === docId ? { ...d, folder_id: folderId, updated_at: new Date().toISOString() } : d
          ),
        }));
      },

      deleteDocument: async (docId) => {
        const doc = get().documents.find((d) => d.id === docId);
        if (doc && isSupabaseConfigured && supabase && get().user?.auth_mode === 'supabase') {
          await supabase.storage.from('documents').remove([doc.storage_path]).catch(() => undefined);
          const { error } = await supabase.from('documents').delete().eq('id', docId);
          if (error) set({ lastSyncError: error.message });
        }
        await deleteVaultBlob(docId).catch(() => undefined);
        deleteSessionVaultBlob(docId);
        set((s) => ({ documents: s.documents.filter((d) => d.id !== docId) }));
      },

      addNotification: (n) =>
        set((s) => ({
          notifications: [
            { ...n, id: `notif-${safeUUID()}`, read: false, created_at: new Date().toISOString() },
            ...s.notifications,
          ].slice(0, 40),
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      clearNotifications: () => set({ notifications: [] }),
    }),
    {
      name: 'smart-life-hub-storage-v2',
      partialize: (state) => ({
        user: state.user,
        localAccounts: state.localAccounts,
        goals: state.goals,
        dailyTasks: state.dailyTasks,
        progressLogs: state.progressLogs,
        favorites: state.favorites,
        learnedWords: state.learnedWords,
        searchHistory: state.searchHistory,
        quizResults: state.quizResults,
        vocabCorrections: state.vocabCorrections,
        langXp: state.langXp,
        currentCombo: state.currentCombo,
        bestCombo: state.bestCombo,
        comboPacks: state.comboPacks,
        unlockedLevel: state.unlockedLevel,
        completedLevels: state.completedLevels,
        levelStars: state.levelStars,
        folders: state.folders,
        documents: state.documents,
        notifications: state.notifications,
        theme: state.theme,
        viewMode: state.viewMode,
      }),
    }
  )
);
