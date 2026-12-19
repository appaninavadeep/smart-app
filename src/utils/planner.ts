import type { DailyTask, Goal, TaskStatus } from '@/types';

/** Formats a Date object as YYYY-MM-DD in local time. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, days: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

/** Inclusive day difference between start and end (YYYY-MM-DD). */
export function daysBetweenInclusive(startKey: string, endKey: string): number {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  const msPerDay = 86_400_000;
  return Math.round((e.getTime() - s.getTime()) / msPerDay) + 1;
}

export function formatReadableDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Evenly distributes `remainingUnits` across `remainingDays` so the sum ALWAYS equals `remainingUnits`.
 * Example: 500 pages / 30 days -> base = 16, remainder = 20 -> first 20 days get 17, final 10 days get 16.
 * Matches Ceiling(Remaining Units / Remaining Days) for the front-loaded daily target!
 */
export function distributeWorkload(remainingUnits: number, remainingDays: number): number[] {
  if (remainingDays <= 0) return [];
  if (remainingUnits <= 0) return Array(remainingDays).fill(0);
  const base = Math.floor(remainingUnits / remainingDays);
  const remainder = remainingUnits % remainingDays;
  return Array.from({ length: remainingDays }, (_, idx) => (idx < remainder ? base + 1 : base));
}

export function calculateCeilingTarget(remainingUnits: number, remainingDays: number): number {
  if (remainingUnits <= 0) return 0;
  if (remainingDays <= 0) return remainingUnits;
  return Math.ceil(remainingUnits / remainingDays);
}

/**
 * Rebuilds the future (today onward) DailyTask schedule for a goal while preserving completed past history.
 * Never silently mutates the goal's deadline.
 */
export function recalculateGoalSchedule(
  goal: Goal,
  existingTasks: DailyTask[] = [],
  referenceToday: string = todayKey()
): DailyTask[] {
  const pastTasks: DailyTask[] = [];
  let completedBeforeToday = 0;

  // Keep past tasks before referenceToday; mark uncompleted past tasks as missed
  const existingByDate = new Map(existingTasks.filter((t) => t.goal_id === goal.id).map((t) => [t.task_date, t]));

  const scheduleStart = goal.start_date > referenceToday ? goal.start_date : referenceToday;

  // Collect historical tasks strictly before today
  for (const task of existingTasks) {
    if (task.goal_id !== goal.id) continue;
    if (task.task_date < referenceToday) {
      const normalizedStatus: TaskStatus =
        task.completed_amount >= task.target_amount && task.target_amount > 0
          ? 'completed'
          : task.completed_amount > 0
          ? 'partial'
          : 'missed';
      pastTasks.push({ ...task, status: normalizedStatus });
      completedBeforeToday += task.completed_amount;
    }
  }

  // If the user has logged progress directly (e.g. completed_workload > sum of past tasks),
  // compute how much was done today so dynamic recalculation lowers future targets cleanly.
  const todayExisting = existingByDate.get(referenceToday);
  const completedToday = todayExisting?.completed_amount ?? Math.max(0, goal.completed_workload - completedBeforeToday);
  const remainingAfterPast = Math.max(0, goal.total_workload - Math.min(goal.total_workload, completedBeforeToday));
  const remainingAfterToday = Math.max(0, goal.total_workload - goal.completed_workload);

  // Determine how many days remain from scheduleStart to deadline (inclusive)
  const totalRemainingDays = daysBetweenInclusive(scheduleStart, goal.deadline);
  const futureTasks: DailyTask[] = [];

  if (totalRemainingDays <= 0) {
    // Deadline has passed — preserve today's task if any, no silent deadline mutation
    if (todayExisting) futureTasks.push(todayExisting);
    return [...pastTasks, ...futureTasks].sort((a, b) => a.task_date.localeCompare(b.task_date));
  }

  let runningCursor = Math.min(goal.total_workload, completedBeforeToday);

  if (scheduleStart === referenceToday) {
    // Calculate today's target from remaining before today, OR if today is already over-achieved, cap future
    const futureDaysCount = totalRemainingDays - 1;
    const baseTodayTarget = calculateCeilingTarget(remainingAfterPast, totalRemainingDays);
    const effectiveTodayTarget =
      completedToday > 0 ? Math.max(completedToday, baseTodayTarget) : baseTodayTarget;

    const todayStatus: TaskStatus =
      completedToday >= baseTodayTarget && baseTodayTarget > 0
        ? 'completed'
        : goal.completed_workload >= goal.total_workload
        ? 'completed'
        : completedToday > 0
        ? 'partial'
        : 'pending';

    const todayRangeStart = remainingAfterPast > 0 ? runningCursor + 1 : runningCursor;
    const todayRangeEnd = Math.min(goal.total_workload, runningCursor + effectiveTodayTarget);

    futureTasks.push({
      id: todayExisting?.id ?? `task-${goal.id}-${referenceToday}`,
      goal_id: goal.id,
      user_id: goal.user_id,
      task_date: referenceToday,
      target_amount: baseTodayTarget,
      completed_amount: completedToday,
      range_start: todayRangeStart,
      range_end: Math.max(todayRangeStart, todayRangeEnd),
      status: todayStatus,
    });

    runningCursor = Math.min(goal.total_workload, completedBeforeToday + Math.max(completedToday, 0));

    // Dynamically redistribute the TRUE remaining workload across the remaining future days
    const futureAllocation = distributeWorkload(remainingAfterToday, futureDaysCount);
    for (let i = 0; i < futureDaysCount; i++) {
      const dateStr = addDays(referenceToday, i + 1);
      const amount = futureAllocation[i] ?? 0;
      const startUnit = amount > 0 ? runningCursor + 1 : runningCursor;
      const endUnit = amount > 0 ? runningCursor + amount : runningCursor;
      runningCursor += amount;

      const prev = existingByDate.get(dateStr);
      futureTasks.push({
        id: prev?.id ?? `task-${goal.id}-${dateStr}`,
        goal_id: goal.id,
        user_id: goal.user_id,
        task_date: dateStr,
        target_amount: amount,
        completed_amount: prev?.completed_amount ?? 0,
        range_start: startUnit,
        range_end: endUnit,
        status: amount === 0 ? 'completed' : 'pending',
      });
    }
  } else {
    // Goal starts in the future
    const allocation = distributeWorkload(remainingAfterToday, totalRemainingDays);
    for (let i = 0; i < totalRemainingDays; i++) {
      const dateStr = addDays(scheduleStart, i);
      const amount = allocation[i] ?? 0;
      const startUnit = amount > 0 ? runningCursor + 1 : runningCursor;
      const endUnit = amount > 0 ? runningCursor + amount : runningCursor;
      runningCursor += amount;

      futureTasks.push({
        id: existingByDate.get(dateStr)?.id ?? `task-${goal.id}-${dateStr}`,
        goal_id: goal.id,
        user_id: goal.user_id,
        task_date: dateStr,
        target_amount: amount,
        completed_amount: 0,
        range_start: startUnit,
        range_end: endUnit,
        status: 'pending',
      });
    }
  }

  return [...pastTasks, ...futureTasks].sort((a, b) => a.task_date.localeCompare(b.task_date));
}

export interface GoalHealthAnalysis {
  daysRemaining: number;
  remainingUnits: number;
  percentComplete: number;
  dailyTarget: number;
  originalDailyPace: number;
  isOverdue: boolean;
  isImpossibleWarning: boolean;
  suggestedRevisedDeadline: string;
  warningMessage: string | null;
}

export function analyzeGoalHealth(goal: Goal, referenceToday: string = todayKey()): GoalHealthAnalysis {
  const remainingUnits = Math.max(0, goal.total_workload - goal.completed_workload);
  const percentComplete =
    goal.total_workload > 0
      ? Math.min(100, Math.round((goal.completed_workload / goal.total_workload) * 100))
      : 0;
  const totalOriginalDays = Math.max(1, daysBetweenInclusive(goal.start_date, goal.deadline));
  const originalDailyPace = Math.ceil(goal.total_workload / totalOriginalDays);

  const rawRemainingDays = daysBetweenInclusive(
    goal.start_date > referenceToday ? goal.start_date : referenceToday,
    goal.deadline
  );
  const isOverdue = remainingUnits > 0 && rawRemainingDays <= 0;
  const daysRemaining = Math.max(0, rawRemainingDays);
  const dailyTarget = calculateCeilingTarget(remainingUnits, daysRemaining);

  const paceRatio = originalDailyPace > 0 ? dailyTarget / originalDailyPace : 1;
  const isImpossibleWarning =
    remainingUnits > 0 && (isOverdue || (daysRemaining > 0 && paceRatio >= 2.25));

  const extraDaysNeeded = Math.max(1, Math.ceil(remainingUnits / Math.max(1, originalDailyPace)));
  const suggestedRevisedDeadline = addDays(referenceToday, extraDaysNeeded - 1);

  let warningMessage: string | null = null;
  if (isOverdue) {
    warningMessage = `Deadline (${formatReadableDate(goal.deadline)}) passed with ${remainingUnits} ${goal.unit_type} left. Consider revising deadline to ${formatReadableDate(suggestedRevisedDeadline)}.`;
  } else if (isImpossibleWarning) {
    warningMessage = `Pace jumped to ${dailyTarget} ${goal.unit_type}/day (${paceRatio.toFixed(1)}× original ${originalDailyPace}/day). Suggested revised deadline: ${formatReadableDate(suggestedRevisedDeadline)}.`;
  }

  return {
    daysRemaining,
    remainingUnits,
    percentComplete,
    dailyTarget,
    originalDailyPace,
    isOverdue,
    isImpossibleWarning,
    suggestedRevisedDeadline,
    warningMessage,
  };
}

export function computeStreak(tasks: DailyTask[], referenceToday: string = todayKey()): number {
  const byDate = new Map<string, boolean>();
  for (const t of tasks) {
    if (t.completed_amount > 0) {
      byDate.set(t.task_date, true);
    }
  }
  let streak = 0;
  let cursor = referenceToday;
  // If nothing completed today yet, start checking from yesterday so streak isn't broken prematurely
  if (!byDate.get(cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (byDate.get(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
