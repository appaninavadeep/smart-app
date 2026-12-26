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

export function loadDayStreakState(userId?: string | null): DayStreakState {
  const defaultState: DayStreakState = {
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    activeDates: [],
  };
  if (typeof window === 'undefined') return defaultState;
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<DayStreakState>;
    const activeDates = Array.isArray(parsed.activeDates)
      ? Array.from(new Set(parsed.activeDates.filter((d): d is string => typeof d === 'string'))).sort()
      : [];
    const today = getLocalDayKey();
    const yesterday = addCalendarDays(today, -1);
    const last = typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null;
    // If streak was broken (neither today nor yesterday practiced), active streak resets to 0
    const streakAlive = last === today || last === yesterday;
    const currentStreak = streakAlive ? Math.max(0, Number(parsed.currentStreak) || 0) : 0;
    const longestStreak = Math.max(currentStreak, Number(parsed.longestStreak) || 0);
    return {
      currentStreak,
      longestStreak,
      lastActiveDate: last,
      activeDates,
    };
  } catch {
    return defaultState;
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
  const today = getLocalDayKey();
  const yesterday = addCalendarDays(today, -1);
  const current = loadDayStreakState(userId);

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

  saveDayStreakState(nextState, userId);
  return {
    extendedToday: true,
    previousStreak: prev,
    newStreak: nextStreak,
    state: nextState,
  };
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
