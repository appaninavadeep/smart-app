import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Flame,
  History,
  LayoutTemplate,
  Pause,
  Play,
  Plus,
  Search,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/navigation/AppShell';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAppStore } from '@/stores/useAppStore';
import {
  addDays,
  analyzeGoalHealth,
  computeStreak,
  daysBetweenInclusive,
  distributeWorkload,
  formatReadableDate,
  todayKey,
  toDateKey,
} from '@/utils/planner';
import { showLocalNotification } from '@/utils/notifications';
import type { Goal } from '@/types';
import { WorkspaceStudio } from '@/components/planner/WorkspaceStudio';
import { DatabaseStudio } from '@/components/planner/DatabaseStudio';
import { TaskManager } from '@/components/planner/TaskManager';
import { TemplateGallery } from '@/components/planner/TemplateGallery';
import { FocusAiPanel } from '@/components/planner/FocusAiPanel';
import { GlobalSearchModal } from '@/components/planner/GlobalSearchModal';

const PRESETS = [
  { title: 'Complete 500-Page Book', total: 500, unit: 'pages', days: 30 },
  { title: 'Learn Python', total: 45, unit: 'lessons', days: 45 },
  { title: '100 Coding Problems', total: 100, unit: 'problems', days: 20 },
  { title: 'Prepare 15 Exam Chapters', total: 15, unit: 'chapters', days: 15 },
  { title: '60h Online Course', total: 60, unit: 'hours', days: 30 },
];

export const Planner: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const resolvedDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  const goals = useAppStore((s) => s.goals);
  const dailyTasks = useAppStore((s) => s.dailyTasks);
  const progressLogs = useAppStore((s) => s.progressLogs);
  const addGoal = useAppStore((s) => s.addGoal);
  const updateGoal = useAppStore((s) => s.updateGoal);
  const deleteGoal = useAppStore((s) => s.deleteGoal);
  const logGoalProgress = useAppStore((s) => s.logGoalProgress);
  const toggleTaskComplete = useAppStore((s) => s.toggleTaskComplete);

  const [tab, setTab] = useState<'calendar' | 'history' | 'workspace' | 'databases' | 'tasks' | 'templates' | 'focus'>('workspace');
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    const onSectionHome = (e: Event) => {
      const detail = (e as CustomEvent<{ to?: string }>).detail;
      if (detail?.to === '/planner') {
        setTab('workspace');
        setShowCreate(false);
        setSearchOpen(false);
        setDeleteTarget(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('slh:section-home', onSectionHome);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('slh:section-home', onSectionHome);
    };
  }, []);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [progressInputs, setProgressInputs] = useState<Record<string, string>>({});
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(todayKey());
  const [toast, setToast] = useState<string | null>(null);

  // Create form state
  const today = todayKey();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [totalWorkload, setTotalWorkload] = useState('500');
  const [unitType, setUnitType] = useState('pages');
  const [startDate, setStartDate] = useState(today);
  const [deadline, setDeadline] = useState(addDays(today, 29));
  const [reminderTime, setReminderTime] = useState('08:00');
  const [formError, setFormError] = useState<string | null>(null);

  const previewDistribution = useMemo(() => {
    const units = Math.max(0, Number(totalWorkload) || 0);
    const days = daysBetweenInclusive(startDate, deadline);
    if (units <= 0 || days <= 0) return null;
    const dist = distributeWorkload(units, days);
    const high = Math.max(...dist);
    const low = Math.min(...dist);
    const highCount = dist.filter((n) => n === high).length;
    const lowCount = dist.length - highCount;
    return { units, days, high, low, highCount, lowCount };
  }, [totalWorkload, startDate, deadline]);

  const streak = useMemo(() => computeStreak(dailyTasks, today), [dailyTasks, today]);
  const todayTasks = useMemo(
    () => dailyTasks.filter((t) => t.task_date === today && goals.some((g) => g.id === t.goal_id && g.status === 'active')),
    [dailyTasks, goals, today]
  );

  const totalCompletedUnits = goals.reduce((acc, g) => acc + g.completed_workload, 0);
  const totalPlannedUnits = goals.reduce((acc, g) => acc + g.total_workload, 0);
  const overallPercent = totalPlannedUnits > 0 ? Math.round((totalCompletedUnits / totalPlannedUnits) * 100) : 0;

  // Chart data for next 7 days / recent 7 days
  const chartData = useMemo(() => {
    const rows = [];
    for (let i = -3; i <= 6; i++) {
      const key = addDays(today, i);
      const dayTasks = dailyTasks.filter((t) => t.task_date === key);
      rows.push({
        day: i === 0 ? 'Today' : key.slice(5),
        target: dayTasks.reduce((s, t) => s + t.target_amount, 0),
        completed: dayTasks.reduce((s, t) => s + t.completed_amount, 0),
      });
    }
    return rows;
  }, [dailyTasks, today]);

  // Calendar grid days
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ key: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push({ key: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ key: toDateKey(new Date(year, month, d)), day: d });
    }
    return cells;
  }, [calMonth]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const units = Number(totalWorkload);
    if (!title.trim()) {
      setFormError('Please enter a goal title.');
      return;
    }
    if (!units || units < 1) {
      setFormError('Total workload must be at least 1.');
      return;
    }
    if (deadline < startDate) {
      setFormError('Deadline cannot be earlier than the starting date.');
      return;
    }
    await addGoal({
      title,
      description,
      total_workload: units,
      unit_type: unitType,
      start_date: startDate,
      deadline,
      daily_reminder_time: reminderTime,
    });
    setTitle('');
    setDescription('');
    setShowCreate(false);
    showToast('Goal created with automatic daily workload division.');
  };

  const handleLogUnits = async (goal: Goal) => {
    const raw = progressInputs[goal.id];
    const amt = Number(raw);
    if (!amt || amt <= 0) return;
    await logGoalProgress(goal.id, amt, `Logged ${amt} ${goal.unit_type}`);
    setProgressInputs((p) => ({ ...p, [goal.id]: '' }));
    showToast(`Logged +${amt} ${goal.unit_type}. Remaining daily targets recalculated!`);
  };

  const sendReminderPreview = async () => {
    const firstTask = todayTasks[0];
    const goal = firstTask ? goals.find((g) => g.id === firstTask.goal_id) : goals[0];
    const body =
      firstTask && goal
        ? `Good morning! Today's target for "${goal.title}" is ${goal.unit_type} ${firstTask.range_start}–${firstTask.range_end} (${firstTask.target_amount} ${goal.unit_type}).`
        : 'Your Smart Life Hub daily planner is waiting for you!';
    const sent = await showLocalNotification('Smart Life Hub Reminder', body, '/planner');
    showToast(
      sent
        ? 'Browser notification sent!'
        : `Preview: "${body}" (Enable browser notifications in Settings for popups.)`
    );
  };

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh theme-planner pt-20 pb-24 md:pb-12 px-3.5 sm:px-6 lg:pl-[264px]">
        <div className="mx-auto max-w-7xl flex flex-col gap-6">
          {/* Main Session Content */}
          <div className="min-w-0 space-y-6 order-2">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="font-mono-tech text-[11px] tracking-[0.22em] text-indigo-500 dark:text-indigo-300">
                  SMART GOAL DIVIDER &amp; PLANNER
                </p>
                <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
                  Adaptive Goal Engine
                </h1>
                <p className="mt-1 text-sm text-[var(--fg-secondary)]">
                  Daily Target = Ceiling(Remaining Units / Remaining Days) — dynamically recalculated whenever you work ahead or miss a day.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="plan-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-indigo-400/50"
                  title="Search Workspace (Ctrl+K)"
                >
                  <Search className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                  Search
                  <kbd className="hidden sm:inline rounded border border-white/15 px-1 text-[9px] text-[var(--fg-secondary)]">Ctrl K</kbd>
                </button>
                <button
                  type="button"
                  onClick={sendReminderPreview}
                  className="plan-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-indigo-400/50"
                >
                  <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                  Test Reminder
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_-6px_rgba(99,102,241,0.8)] hover:brightness-110"
                >
                  <Plus className="h-4 w-4" />
                  New Goal
                </button>
              </div>
            </div>

            {toast && (
              <div className="plan-surface rounded-xl border border-indigo-400/45 px-4 py-2.5 text-xs font-medium text-indigo-700 dark:text-indigo-200">
                {toast}
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="plan-surface rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                  <Target className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Active Goals
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[var(--fg-primary)]">
                  {goals.filter((g) => g.status === 'active').length}
                </p>
              </div>
              <div className="plan-surface rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                  <TrendingUp className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Overall Progress
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[var(--fg-primary)]">{overallPercent}%</p>
              </div>
              <div className="plan-surface rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                  <Flame className="h-4 w-4 text-amber-500 dark:text-amber-400" /> Current Streak
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[var(--fg-primary)]">{streak} days</p>
              </div>
              <div className="plan-surface rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Today&apos;s Tasks
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[var(--fg-primary)]">
                  {todayTasks.filter((t) => t.status === 'completed').length}/{todayTasks.length}
                </p>
              </div>
            </div>

            {/* NEW MODULAR NOTION-INSPIRED WORKSPACE TABS */}
            <div key={tab} className="slh-section-enter space-y-6">
              {tab === 'workspace' && <WorkspaceStudio onNotify={showToast} />}
              {tab === 'databases' && <DatabaseStudio onNotify={showToast} />}
              {tab === 'tasks' && <TaskManager onNotify={showToast} />}
              {tab === 'templates' && (
                <TemplateGallery
                  onUseTemplate={() => setTab('workspace')}
                  onNotify={showToast}
                />
              )}
              {tab === 'focus' && <FocusAiPanel onNotify={showToast} />}

              {/* CALENDAR TAB */}
              {tab === 'calendar' && (
                <div className="grid gap-6 lg:grid-cols-3">
                  <div className="lg:col-span-2 plan-surface rounded-3xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
                        {calMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                      </h2>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                          className="rounded-lg border border-[var(--plan-border)] p-1.5 text-[var(--fg-secondary)] hover:bg-indigo-500/10"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                          className="rounded-lg border border-[var(--plan-border)] p-1.5 text-[var(--fg-secondary)] hover:bg-indigo-500/10"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center font-mono-tech text-[10px] text-[var(--fg-secondary)] mb-2">
                      {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarDays.map((cell, idx) => {
                        if (!cell.key) return <div key={`empty-${idx}`} />;
                        const tasksOnDay = dailyTasks.filter((t) => t.task_date === cell.key);
                        const isDeadline = goals.some((g) => g.deadline === cell.key);
                        const isSelected = selectedDay === cell.key;
                        const isToday = cell.key === today;
                        const hasCompleted = tasksOnDay.some((t) => t.status === 'completed');
                        const hasMissed = tasksOnDay.some((t) => t.status === 'missed');
                        return (
                          <button
                            key={cell.key}
                            type="button"
                            onClick={() => setSelectedDay(cell.key!)}
                            className={`min-h-[44px] sm:aspect-square rounded-xl border p-1.5 flex flex-col items-center justify-between text-xs transition ${isSelected
                                ? 'border-indigo-500 bg-indigo-500/20 text-indigo-900 dark:text-white'
                                : isToday
                                  ? 'border-purple-500/60 bg-purple-500/10 text-indigo-700 dark:text-indigo-200'
                                  : 'plan-subsurface text-[var(--fg-secondary)] hover:border-indigo-400/50'
                              }`}
                          >
                            <span className="font-medium">{cell.day}</span>
                            <div className="flex gap-1">
                              {hasCompleted && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                              {hasMissed && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                              {tasksOnDay.some((t) => t.status === 'pending') && (
                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                              )}
                              {isDeadline && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-[var(--fg-secondary)]">
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-indigo-500" /> Scheduled</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Completed</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" /> Missed</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /> Deadline</span>
                    </div>
                  </div>

                  <div className="plan-surface rounded-3xl p-5">
                    <h3 className="font-display text-sm font-semibold text-[var(--fg-primary)]">
                      {formatReadableDate(selectedDay)}
                    </h3>
                    <div className="mt-4 space-y-2.5">
                      {dailyTasks.filter((t) => t.task_date === selectedDay).length === 0 ? (
                        <p className="text-xs text-[var(--fg-secondary)]">No tasks scheduled for this date.</p>
                      ) : (
                        dailyTasks
                          .filter((t) => t.task_date === selectedDay)
                          .map((task) => {
                            const g = goals.find((x) => x.id === task.goal_id);
                            if (!g) return null;
                            return (
                              <div key={task.id} className="rounded-xl plan-subsurface p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[var(--fg-primary)] truncate">{g.title}</span>
                                  <span className="font-mono-tech text-[10px] uppercase text-indigo-600 dark:text-indigo-300">
                                    {task.status}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                                  Target: {task.target_amount} {g.unit_type} (range {task.range_start}–{task.range_end})
                                </p>
                                <p className="text-[11px] text-[var(--fg-secondary)]">
                                  Completed: {task.completed_amount} {g.unit_type}
                                </p>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* HISTORY TAB */}
              {tab === 'history' && (
                <div className="plan-surface rounded-3xl p-5">
                  <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)] mb-4">Progress Log</h2>
                  {progressLogs.length === 0 ? (
                    <p className="text-sm text-[var(--fg-secondary)]">
                      Log units completed on any active goal to build your progress history.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--plan-border)]">
                      {progressLogs.map((log) => {
                        const g = goals.find((x) => x.id === log.goal_id);
                        return (
                          <div key={log.id} className="flex items-center justify-between py-3 gap-4">
                            <div>
                              <p className="text-sm font-medium text-[var(--fg-primary)]">{g?.title ?? 'Goal'}</p>
                              <p className="text-xs text-[var(--fg-secondary)]">{log.notes || formatReadableDate(log.log_date)}</p>
                            </div>
                            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono-tech text-xs font-medium text-emerald-700 dark:text-emerald-300">
                              +{log.units_completed} {g?.unit_type ?? 'units'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Left-Side Fixed Full-Height Navy Night-Landscape Sidebar */}
          <aside
            aria-label="Smart Planner sections"
            className="slh-navy-sidebar slh-navy-sidebar-fixed order-1 flex lg:flex-col gap-1 overflow-x-auto"
          >
            <div className="slh-sidebar-header hidden lg:block">
              <p className="slh-sidebar-title">Smart Planner</p>
              <p className="slh-sidebar-subtitle">Workspace &amp; Tools</p>
            </div>

            {[
              { id: 'workspace', label: 'Workspace & Notes', icon: BookOpen },
              { id: 'databases', label: 'Databases', icon: Database },
              { id: 'tasks', label: 'Tasks', icon: CheckSquare },
              { id: 'templates', label: 'Templates', icon: LayoutTemplate },
              { id: 'focus', label: 'Focus & AI', icon: Brain },
              { id: 'calendar', label: 'Calendar View', icon: CalendarDays },
              { id: 'history', label: 'Progress History', icon: History },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as typeof tab)}
                className={`slh-sidebar-item shrink-0 whitespace-nowrap ${tab === id ? 'slh-sidebar-active' : ''
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="slh-sidebar-footer hidden lg:flex items-center gap-3 w-full text-left"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span>Search (Ctrl+K)</span>
            </button>
          </aside>
        </div>

        {/* Create Goal Overlay */}
        {showCreate && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 backdrop-blur-sm p-4">
            <div className="plan-surface w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[var(--fg-primary)]">Create Smart Goal</h2>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Quick Presets */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => {
                      setTitle(p.title);
                      setTotalWorkload(String(p.total));
                      setUnitType(p.unit);
                      setDeadline(addDays(startDate, p.days - 1));
                    }}
                    className="rounded-full plan-subsurface px-3 py-1 text-[11px] text-[var(--fg-secondary)] hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-200"
                  >
                    {p.title}
                  </button>
                ))}
              </div>

              {formError && (
                <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreateGoal} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs text-[var(--fg-secondary)] mb-1">Goal title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Complete 500-Page Book"
                    className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--fg-secondary)] mb-1">Description (optional)</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Why this goal matters..."
                    className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3.5 py-2 text-sm text-[var(--fg-primary)] focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--fg-secondary)] mb-1">Total workload</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={totalWorkload}
                      onChange={(e) => setTotalWorkload(e.target.value)}
                      className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--fg-secondary)] mb-1">Unit type</label>
                    <input
                      type="text"
                      required
                      value={unitType}
                      onChange={(e) => setUnitType(e.target.value)}
                      placeholder="pages, chapters, hours"
                      className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--fg-secondary)] mb-1">Start date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3 py-2 text-xs text-[var(--fg-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--fg-secondary)] mb-1">Deadline</label>
                    <input
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3 py-2 text-xs text-[var(--fg-primary)]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-xs text-[var(--fg-secondary)] mb-1">Reminder</label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="w-full rounded-xl border border-[var(--plan-border)] bg-white dark:bg-slate-950/60 px-3 py-2 text-xs text-[var(--fg-primary)]"
                    />
                  </div>
                </div>

                {/* Automatic Distribution Preview */}
                {previewDistribution && (
                  <div className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3 text-xs text-indigo-900 dark:text-indigo-100">
                    <p className="font-semibold">Automatic Workload Plan ({previewDistribution.days} days):</p>
                    <p className="mt-1 text-[var(--fg-secondary)]">
                      {previewDistribution.high === previewDistribution.low
                        ? `${previewDistribution.days} days × ${previewDistribution.high} ${unitType}/day`
                        : `First ${previewDistribution.highCount} days: ${previewDistribution.high} ${unitType}/day · Final ${previewDistribution.lowCount} days: ${previewDistribution.low} ${unitType}/day`}
                      {' '}(exact total = {previewDistribution.units} {unitType}).
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-xl border border-[var(--plan-border)] px-4 py-2 text-xs text-[var(--fg-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2 text-xs font-semibold text-white"
                  >
                    Create Goal
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <GlobalSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onNavigateTab={(nextTab) => setTab(nextTab === 'overview' ? 'tasks' : nextTab)}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Goal?"
          description={`This permanently removes "${deleteTarget?.title ?? ''}" and all of its daily targets and progress logs.`}
          confirmLabel="Delete Goal"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            if (deleteTarget) await deleteGoal(deleteTarget.id);
            setDeleteTarget(null);
            showToast('Goal deleted.');
          }}
        />
      </div>
    </AppShell>
  );
};
