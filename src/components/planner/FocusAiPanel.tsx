import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Wand2,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { useAppStore } from '@/stores/useAppStore';
import { SoapBubbleButton, SoapBubbleSurface } from '@/components/soap-bubble';

export const FocusAiPanel: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const goals = useAppStore((s) => s.goals);
  const pages = useWorkspaceStore((s) => s.pages);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const focusSessions = useWorkspaceStore((s) => s.focusSessions);
  const logFocusSession = useWorkspaceStore((s) => s.logFocusSession);
  const addTask = useWorkspaceStore((s) => s.addTask);

  // Pomodoro state
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionLabel, setSessionLabel] = useState('Deep Focus Block');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          logFocusSession(sessionLabel, minutes);
          onNotify(`Completed ${minutes}-min focus session: ${sessionLabel}`);
          return minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, minutes, sessionLabel, logFocusSession, onNotify]);

  // Productivity stats & overdue alerts
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Completed' && t.status !== 'Archived' && t.dueDate < todayStr),
    [tasks, todayStr]
  );
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const totalFocusMins = focusSessions.reduce((acc, s) => acc + s.durationMin, 0);

  // Local-safe Productivity Assistant (never exposes API keys)
  const [prompt, setPrompt] = useState('');
  const [selectedPageId, setSelectedPageId] = useState(pages[0]?.id ?? '');
  const [output, setOutput] = useState<string>('');

  const selectedPage = pages.find((p) => p.id === selectedPageId) ?? pages[0];

  const summarizeSelectedPage = () => {
    if (!selectedPage) return setOutput('Create a page first to summarize its notes.');
    const lines = selectedPage.blocks.map((b) => b.content.trim()).filter(Boolean);
    if (lines.length === 0) return setOutput(`"${selectedPage.title}" has no text yet.`);
    const bullets = lines.slice(0, 6).map((l) => `• ${l.slice(0, 110)}`).join('\n');
    setOutput(`Summary of "${selectedPage.title}" (${lines.length} blocks):\n${bullets}`);
  };

  const extractTasksFromPage = () => {
    if (!selectedPage) return;
    const candidates = selectedPage.blocks.filter(
      (b) => (b.type === 'checklist' && !b.checked && b.content.trim()) || b.content.trim().toLowerCase().startsWith('todo:')
    );
    if (candidates.length === 0) {
      setOutput(`No unchecked checklist items found in "${selectedPage.title}". Add checklist blocks or prefix lines with "todo:".`);
      return;
    }
    candidates.forEach((c) => {
      addTask({
        workspaceId: activeWorkspaceId,
        title: c.content.replace(/^todo:\s*/i, '').trim(),
        description: `Extracted from page "${selectedPage.title}"`,
        status: 'To Do',
        priority: 'Medium',
        category: 'Extracted',
        tags: ['from-notes'],
        dueDate: todayStr,
        recurring: 'none',
        subtasks: [],
        comments: [],
        linkedPageId: selectedPage.id,
      });
    });
    setOutput(`Extracted ${candidates.length} actionable task(s) from "${selectedPage.title}" into your Task Manager!`);
    onNotify(`Added ${candidates.length} task(s) from notes.`);
  };

  const runAssistant = (e: React.FormEvent) => {
    e.preventDefault();
    const q = prompt.trim().toLowerCase();
    if (!q) return;
    if (q.includes('overdue') || q.includes('urgent') || q.includes('priority')) {
      const high = tasks.filter((t) => t.priority === 'Urgent' || t.priority === 'High');
      setOutput(
        high.length
          ? `Recommended priority order:\n${high.map((t, i) => `${i + 1}. [${t.priority}] ${t.title} (due ${t.dueDate})`).join('\n')}`
          : 'No High or Urgent tasks right now — focus on your active Smart Goal daily target.'
      );
    } else if (q.includes('study') || q.includes('plan')) {
      setOutput(
        `Suggested 3-block Study Plan for today:\n1. 25 min — Active recall on weakest topic\n2. 25 min — Practice problems / exercises\n3. 15 min — Summarize notes & add flashcards`
      );
    } else if (q.includes('progress') || q.includes('report')) {
      setOutput(
        `Weekly Snapshot:\n• Active Goals: ${goals.filter((g) => g.status === 'active').length}\n• Tasks Completed: ${completedCount} / ${tasks.length}\n• Overdue Alerts: ${overdueTasks.length}\n• Logged Focus Time: ${totalFocusMins} min`
      );
    } else {
      const matchingPages = pages.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.blocks.some((b) => b.content.toLowerCase().includes(q))
      );
      setOutput(
        matchingPages.length
          ? `Found ${matchingPages.length} workspace page(s) mentioning "${prompt}":\n${matchingPages.map((p) => `• ${p.title}`).join('\n')}`
          : `Tip: Try asking "suggest priorities", "generate study plan", or "weekly report". (Connect a server-side LLM endpoint for generative responses — no API keys are exposed in the browser.)`
      );
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Pomodoro Focus Timer + Productivity Report */}
      <SoapBubbleSurface radius={20} className="p-5 space-y-4">
        <div className="relative z-10 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[var(--fg-primary)] flex items-center gap-2">
            <Timer className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" /> Focus Session &amp; Pomodoro
          </h3>
          <span className="font-mono-tech text-[11px] text-[var(--fg-secondary)]">
            {totalFocusMins}m total logged
          </span>
        </div>

        <div className="relative z-10 text-center py-5 px-4 rounded-2xl border border-[#E8DCC4]/15 bg-[#0C0C0C] text-[#F4EFE6]">
          <p className="font-mono-tech text-5xl font-bold tracking-wider text-[#F4EFE6]">
            {mm}:{ss}
          </p>
          <input
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
            className="mt-2 w-60 max-w-full !bg-transparent text-center text-xs text-[#E8DCC4] focus:outline-none"
          />
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMinutes(m);
                  setSecondsLeft(m * 60);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
                  minutes === m
                    ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                    : 'border-[#E8DCC4]/20 text-[#B5AC9D] hover:text-[#F4EFE6]'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="zv-btn-primary h-9 rounded-xl px-5 text-xs font-semibold"
            >
              <span className="inline-flex items-center gap-1.5">
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? 'Pause' : 'Start Focus'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(minutes * 60);
              }}
              className="h-9 rounded-xl border border-[#E8DCC4]/20 bg-[#141414] px-4 text-xs text-[#E8DCC4] hover:border-[#E8DCC4]/40"
            >
              <span className="inline-flex items-center gap-1"><RotateCcw className="h-3.5 w-3.5" /> Reset</span>
            </button>
          </div>
        </div>

        {/* Overdue Alerts */}
        {overdueTasks.length > 0 && (
          <div className="relative z-10 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs space-y-1">
            <p className="font-semibold text-rose-700 dark:text-rose-200 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> {overdueTasks.length} Overdue Task(s)
            </p>
            {overdueTasks.slice(0, 3).map((t) => (
              <p key={t.id} className="text-rose-800/80 dark:text-rose-100/80">• {t.title} (due {t.dueDate})</p>
            ))}
          </div>
        )}
      </SoapBubbleSurface>

      {/* AI Productivity Assistant */}
      <SoapBubbleSurface radius={20} className="p-5 space-y-4">
        <div className="relative z-10 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[var(--fg-primary)] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" /> Workspace Assistant
          </h3>
          <span className="rounded-full border border-[#1F3D2B]/35 bg-[#1F3D2B]/12 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/45 px-2 py-0.5 text-[10px] font-semibold text-[#1F3D2B] dark:text-[#E8DCC4]">
            Local Safe
          </span>
        </div>

        <div className="relative z-10 flex flex-wrap gap-2 items-center">
          <select
            value={selectedPageId}
            onChange={(e) => setSelectedPageId(e.target.value)}
            className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-primary)]"
          >
            {pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <SoapBubbleButton onClick={summarizeSelectedPage} className="h-9 px-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1"><Wand2 className="h-3.5 w-3.5" /> Summarize</span>
          </SoapBubbleButton>
          <button type="button" onClick={extractTasksFromPage} className="zv-btn-primary h-9 rounded-xl px-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1"><ListChecks className="h-3.5 w-3.5" /> Extract Tasks</span>
          </button>
        </div>

        <form onSubmit={runAssistant} className="relative z-10 flex gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask: suggest priorities, study plan, weekly report..."
            className="flex-1 rounded-xl border border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          />
          <SoapBubbleButton type="submit" className="h-9 px-4 text-xs font-semibold">Ask</SoapBubbleButton>
        </form>

        <pre className="relative z-10 min-h-[120px] whitespace-pre-wrap rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3 font-sans text-xs leading-relaxed text-[var(--fg-body)]">
          {output || 'Pick a page to summarize or extract checklist tasks, or ask a workspace question above.'}
        </pre>
      </SoapBubbleSurface>
    </div>
  );
};
