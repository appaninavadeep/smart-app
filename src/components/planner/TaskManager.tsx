import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Kanban,
  List,
  Plus,
  Repeat,
  Table2,
  Trash2,
} from 'lucide-react';
import { TASK_PRIORITIES, TASK_STATUSES, useWorkspaceStore } from '@/stores/useWorkspaceStore';
import type { PlannerTask, TaskPriority, TaskStatus } from '@/types/workspace';
import { SoapBubbleButton, SoapBubbleSearch, SoapBubbleSurface } from '@/components/soap-bubble';

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  Low: 'border-[var(--border-editorial)] text-[var(--fg-secondary)]',
  Medium: 'border-[#1F3D2B]/40 text-[#1F3D2B] dark:text-[#62AD80]',
  High: 'border-[#C49B57]/55 text-[#9A7230] dark:text-[#E8DCC4]',
  Urgent: 'border-[#8B5CF6]/60 bg-[#8B5CF6]/10 text-[#6D28D9] dark:text-[#DDD6FE]',
};

export const TaskManager: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const addTask = useWorkspaceStore((s) => s.addTask);
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const deleteTask = useWorkspaceStore((s) => s.deleteTask);
  const moveTaskStatus = useWorkspaceStore((s) => s.moveTaskStatus);

  const [view, setView] = useState<'kanban' | 'table' | 'list' | 'calendar'>('kanban');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recurring, setRecurring] = useState<PlannerTask['recurring']>('none');
  const [category, setCategory] = useState('General');
  const [subtaskDraft, setSubtaskDraft] = useState<Record<string, string>>({});

  const visibleTasks = useMemo(
    () =>
      tasks
        .filter((t) => !search.trim() || t.title.toLowerCase().includes(search.toLowerCase()) || t.tags.some((g) => g.includes(search.toLowerCase())))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks, search]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      workspaceId: activeWorkspaceId,
      title: title.trim(),
      description: '',
      status: 'To Do',
      priority,
      category: category || 'General',
      tags: [],
      dueDate,
      recurring,
      subtasks: [],
      comments: [],
    });
    setTitle('');
    onNotify('Task created!');
  };

  const toggleSubtask = (task: PlannerTask, stId: string) => {
    updateTask(task.id, {
      subtasks: task.subtasks.map((s) => (s.id === stId ? { ...s, done: !s.done } : s)),
    });
  };

  const addSubtask = (task: PlannerTask) => {
    const val = (subtaskDraft[task.id] ?? '').trim();
    if (!val) return;
    updateTask(task.id, {
      subtasks: [...task.subtasks, { id: `st-${Date.now()}`, title: val, done: false }],
    });
    setSubtaskDraft((prev) => ({ ...prev, [task.id]: '' }));
  };

  return (
    <div className="space-y-4">
      <SoapBubbleSurface radius={20} className="p-4 space-y-3">
        <form onSubmit={handleCreate} className="relative z-10 grid gap-2 md:grid-cols-[minmax(0,1fr)_120px_140px_120px_auto]">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New task title..."
            className="rounded-xl border border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          />
          <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="rounded-xl border border-[var(--border-editorial)] px-2.5 py-2 text-xs text-[var(--fg-primary)]">
            {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded-xl border border-[var(--border-editorial)] px-2.5 py-2 text-xs text-[var(--fg-primary)]" />
          <select value={recurring} onChange={(e) => setRecurring(e.target.value as PlannerTask['recurring'])} className="rounded-xl border border-[var(--border-editorial)] px-2.5 py-2 text-xs text-[var(--fg-primary)]">
            <option value="none">One-time</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <button type="submit" className="zv-btn-primary rounded-xl h-9 px-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Add Task</span>
          </button>
        </form>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-editorial)] pt-3">
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'kanban', label: 'Kanban', icon: Kanban },
              { id: 'table', label: 'Table', icon: Table2 },
              { id: 'list', label: 'List', icon: List },
              { id: 'calendar', label: 'Calendar', icon: CalendarDays },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id as typeof view)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                  view === id
                    ? 'bg-[#1F3D2B] text-[#F4EFE6] border border-[#8B5CF6]/60'
                    : 'text-[var(--fg-secondary)] border border-transparent hover:bg-[#1F3D2B]/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="w-24 rounded-lg border border-[var(--border-editorial)] px-2 py-1 text-[11px] text-[var(--fg-primary)]"
            />
            <SoapBubbleSearch
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-44 h-8 text-xs"
            />
          </div>
        </div>
      </SoapBubbleSurface>

      {view === 'kanban' ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6 overflow-x-auto">
          {TASK_STATUSES.map((status) => {
            const items = visibleTasks.filter((t) => t.status === status);
            return (
              <SoapBubbleSurface key={status} radius={16} className="p-3 space-y-2 min-w-[200px]">
                <div className="relative z-10 flex items-center justify-between text-[11px] font-bold text-[var(--fg-primary)]">
                  <span>{status}</span>
                  <span className="text-[var(--fg-secondary)]">{items.length}</span>
                </div>
                <div className="relative z-10 space-y-2">
                  {items.map((t) => {
                    const doneSub = t.subtasks.filter((s) => s.done).length;
                    const pct = t.subtasks.length ? Math.round((doneSub / t.subtasks.length) * 100) : status === 'Completed' ? 100 : 0;
                    return (
                      <div key={t.id} className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5 text-xs space-y-2">
                        <div className="flex items-start justify-between gap-1">
                          <p className="font-semibold text-[var(--fg-primary)] leading-snug">{t.title}</p>
                          <button type="button" onClick={() => deleteTask(t.id)} className="text-[var(--fg-secondary)] hover:text-rose-500">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1 text-[9px]">
                          <span className={`rounded-full border px-1.5 py-0.5 ${PRIORITY_STYLE[t.priority]}`}>{t.priority}</span>
                          <span className="rounded-full border border-[var(--border-editorial)] px-1.5 py-0.5 text-[var(--fg-secondary)]">{t.dueDate}</span>
                          {t.recurring !== 'none' && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-[#8B5CF6]/45 px-1.5 py-0.5 text-[#8B5CF6]">
                              <Repeat className="h-2.5 w-2.5" /> {t.recurring}
                            </span>
                          )}
                        </div>
                        {t.subtasks.length > 0 && (
                          <div className="space-y-1">
                            {t.subtasks.map((st) => (
                              <label key={st.id} className="flex items-center gap-1.5 text-[11px] cursor-pointer text-[var(--fg-body)]">
                                <input type="checkbox" checked={st.done} onChange={() => toggleSubtask(t, st.id)} className="accent-[#1F3D2B] dark:accent-[#8B5CF6]" />
                                <span className={st.done ? 'line-through text-[var(--fg-secondary)]' : ''}>{st.title}</span>
                              </label>
                            ))}
                            <div className="h-1 w-full rounded-full bg-[var(--bg-card)] overflow-hidden">
                              <div className="h-full bg-[#1F3D2B] dark:bg-[#8B5CF6]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )}
                        <div className="flex gap-1">
                          <input
                            value={subtaskDraft[t.id] ?? ''}
                            onChange={(e) => setSubtaskDraft((p) => ({ ...p, [t.id]: e.target.value }))}
                            placeholder="+ subtask"
                            className="flex-1 min-w-0 rounded border border-[var(--border-editorial)] px-1.5 py-0.5 text-[10px] text-[var(--fg-primary)]"
                          />
                          <button type="button" onClick={() => addSubtask(t)} className="zv-btn-secondary rounded px-1.5 text-[10px]">Add</button>
                        </div>
                        <select
                          value={t.status}
                          onChange={(e) => moveTaskStatus(t.id, e.target.value as TaskStatus)}
                          className="w-full rounded border border-[var(--border-editorial)] px-1.5 py-0.5 text-[10px] text-[var(--fg-primary)]"
                        >
                          {TASK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </SoapBubbleSurface>
            );
          })}
        </div>
      ) : (
        <SoapBubbleSurface radius={18} className="p-3 overflow-x-auto">
          <table className="relative z-10 w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-editorial)] text-[10px] uppercase tracking-wider text-[var(--fg-secondary)]">
                <th className="py-2 px-2">Task</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Priority</th>
                <th className="py-2 px-2">Due Date</th>
                <th className="py-2 px-2">Repeat</th>
                <th className="py-2 px-2 text-right">Done</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-editorial)]">
              {visibleTasks.map((t) => (
                <tr key={t.id} className="hover:bg-[#1F3D2B]/5">
                  <td className="py-2 px-2 font-semibold text-[var(--fg-primary)]">{t.title}</td>
                  <td className="py-2 px-2">
                    <select value={t.status} onChange={(e) => moveTaskStatus(t.id, e.target.value as TaskStatus)} className="rounded border border-[var(--border-editorial)] px-2 py-0.5 text-[11px] text-[var(--fg-primary)]">
                      {TASK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-2 text-[var(--fg-body)]">{t.priority}</td>
                  <td className="py-2 px-2 font-mono-tech text-[11px] text-[var(--fg-secondary)]">{t.dueDate}</td>
                  <td className="py-2 px-2 capitalize text-[var(--fg-body)]">{t.recurring}</td>
                  <td className="py-2 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => moveTaskStatus(t.id, t.status === 'Completed' ? 'To Do' : 'Completed')}
                      className="text-[#1F3D2B] dark:text-[#62AD80] hover:scale-110 transition"
                    >
                      <CheckCircle2 className="h-4 w-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SoapBubbleSurface>
      )}
    </div>
  );
};
