export interface DayStreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  activeDates: string[];
}

export interface WeekDaySlot {
  dateKey: string;
  label: string;
  completed: boolean;
  isToday: boolean;
  isFuture: boolean;
}

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export function getLocalDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addCalendarDays(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDayKey(dt);
}

function getStorageKey(userId?: string | null): string {
  return `slh-lang-day-streak-v1:${userId || 'guest'}`;
}

export const EMPTY_DAY_STREAK_STATE: DayStreakState = {
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  activeDates: [],
};

export function normalizeDayStreakState(input?: Partial<DayStreakState> | null): DayStreakState {
  if (!input) return { ...EMPTY_DAY_STREAK_STATE };
  const activeDates = Array.isArray(input.activeDates)
    ? Array.from(new Set(input.activeDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort().slice(-120)
    : [];
  const today = getLocalDayKey();
  const yesterday = addCalendarDays(today, -1);
  const last =
    typeof input.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.lastActiveDate)
      ? input.lastActiveDate
      : activeDates[activeDates.length - 1] ?? null;
  const streakAlive = last === today || last === yesterday;

  // Recompute consecutive streak from activeDates ending at last (if alive) so merged dates stay accurate
  let computedStreak = 0;
  if (streakAlive && last) {
    const dateSet = new Set(activeDates);
    let cursor = last;
    while (dateSet.has(cursor)) {
      computedStreak += 1;
      cursor = addCalendarDays(cursor, -1);
    }
  }
  const currentStreak = streakAlive
    ? Math.max(computedStreak, Math.max(0, Number(input.currentStreak) || 0))
    : 0;
  const longestStreak = Math.max(currentStreak, Number(input.longestStreak) || 0);
  return {
    currentStreak,
    longestStreak,
    lastActiveDate: last,
    activeDates,
  };
}

export function mergeDayStreakStates(
  a?: Partial<DayStreakState> | null,
  b?: Partial<DayStreakState> | null
): DayStreakState {
  const normA = normalizeDayStreakState(a);
  const normB = normalizeDayStreakState(b);
  const mergedDates = Array.from(new Set([...normA.activeDates, ...normB.activeDates])).sort().slice(-120);
  const lastActiveDate =
    mergedDates[mergedDates.length - 1] ??
    [normA.lastActiveDate, normB.lastActiveDate].filter((d): d is string => Boolean(d)).sort().pop() ??
    null;
  return normalizeDayStreakState({
    currentStreak: Math.max(normA.currentStreak, normB.currentStreak),
    longestStreak: Math.max(normA.longestStreak, normB.longestStreak),
    lastActiveDate,
    activeDates: mergedDates,
  });
}

export function applyPracticeDayToState(currentInput?: Partial<DayStreakState> | null): {
  extendedToday: boolean;
  previousStreak: number;
  newStreak: number;
  state: DayStreakState;
} {
  const today = getLocalDayKey();
  const yesterday = addCalendarDays(today, -1);
  const current = normalizeDayStreakState(currentInput);

  if (current.lastActiveDate === today) {
    return {
      extendedToday: false,
      previousStreak: current.currentStreak,
      newStreak: current.currentStreak,
      state: current,
    };
  }

  const prev = current.lastActiveDate === yesterday ? current.currentStreak : 0;
  const nextStreak = prev + 1;
  const activeSet = new Set(current.activeDates);
  activeSet.add(today);

  const nextState: DayStreakState = {
    currentStreak: nextStreak,
    longestStreak: Math.max(current.longestStreak, nextStreak),
    lastActiveDate: today,
    activeDates: Array.from(activeSet).sort().slice(-120),
  };

  return {
    extendedToday: true,
    previousStreak: prev,
    newStreak: nextStreak,
    state: nextState,
  };
}

export function loadDayStreakState(userId?: string | null): DayStreakState {
  if (typeof window === 'undefined') return { ...EMPTY_DAY_STREAK_STATE };
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { ...EMPTY_DAY_STREAK_STATE };
    return normalizeDayStreakState(JSON.parse(raw) as Partial<DayStreakState>);
  } catch {
    return { ...EMPTY_DAY_STREAK_STATE };
  }
}

export function saveDayStreakState(state: DayStreakState, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Records today's completed practice in Language Matrix.
 * Increments the day streak when today hasn't been logged yet.
 */
export function recordLanguagePracticeDay(userId?: string | null): {
  extendedToday: boolean;
  previousStreak: number;
  newStreak: number;
  state: DayStreakState;
} {
  const res = applyPracticeDayToState(loadDayStreakState(userId));
  if (res.extendedToday) {
    saveDayStreakState(res.state, userId);
  }
  return res;
}

/**
 * Builds the 7-day calendar strip modeled on the reference video (5 days up through today + 2 upcoming days).
 */
export function getRollingSevenDayStrip(activeDates: string[]): WeekDaySlot[] {
  const today = getLocalDayKey();
  const set = new Set(activeDates);
  const out: WeekDaySlot[] = [];

  for (let offset = -4; offset <= 2; offset++) {
    const key = addCalendarDays(today, offset);
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    out.push({
      dateKey: key,
      label: WEEKDAY_SHORT[dt.getDay()],
      completed: set.has(key),
      isToday: offset === 0,
      isFuture: offset > 0,
    });
  }

  return out;
}
