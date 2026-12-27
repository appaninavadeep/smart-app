import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Camera,
  Flame,
  FolderLock,
  Globe2,
} from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { computeStreak, todayKey } from '@/utils/planner';

export const Hub: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const goals = useAppStore((s) => s.goals);
  const dailyTasks = useAppStore((s) => s.dailyTasks);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const documents = useAppStore((s) => s.documents);

  const today = todayKey();
  const todayTasks = dailyTasks.filter((t) => t.task_date === today && t.target_amount > 0);
  const activeGoals = goals.filter((g) => g.status === 'active').length;
  const streak = computeStreak(dailyTasks, today);

  const openWithPet = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    e.preventDefault();
    useStatusStore.getState().runPetGateNavigation(() => navigate(to));
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="glass-panel-strong rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs text-[#8B5CF6] font-mono-tech font-bold">
            <Flame className="h-3.5 w-3.5" />
            <span>{streak}-DAY STREAK</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
            Welcome back, {user?.full_name.split(' ')[0] ?? 'Explorer'}
          </h1>
          <p className="mt-2 text-sm text-[var(--fg-secondary)]">
            You have {todayTasks.length} active daily target(s) and {activeGoals} active goal{activeGoals === 1 ? '' : 's'}. Pick any workspace below to begin.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/planner" onClick={(e) => openWithPet(e, '/planner')} className="group block glass-panel rounded-2xl p-5 transition hover:border-[#8B5CF6]/55 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="zv-icon-badge grid h-10 w-10 place-items-center rounded-xl">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--fg-secondary)] transition group-hover:translate-x-0.5 group-hover:text-[var(--fg-primary)]" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-[var(--fg-primary)]">Smart Planner</p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              {activeGoals} active goal{activeGoals === 1 ? '' : 's'} · {todayTasks.length} today
            </p>
          </Link>

          <Link to="/language" onClick={(e) => openWithPet(e, '/language')} className="group block glass-panel rounded-2xl p-5 transition hover:border-[#8B5CF6]/55 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="zv-icon-badge grid h-10 w-10 place-items-center rounded-xl">
                <Globe2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--fg-secondary)] transition group-hover:translate-x-0.5 group-hover:text-[var(--fg-primary)]" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-[var(--fg-primary)]">Language Matrix</p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              {learnedWords.length} words learned · {user?.selected_languages.length ?? 4} langs
            </p>
          </Link>

          <Link to="/scanner" onClick={(e) => openWithPet(e, '/scanner')} className="group block glass-panel rounded-2xl p-5 transition hover:border-[#8B5CF6]/55 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="zv-icon-badge grid h-10 w-10 place-items-center rounded-xl">
                <Camera className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--fg-secondary)] transition group-hover:translate-x-0.5 group-hover:text-[var(--fg-primary)]" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-[var(--fg-primary)]">Camera Scanner</p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">Scan &amp; export crisp A4 PDFs</p>
          </Link>

          <Link to="/vault" onClick={(e) => openWithPet(e, '/vault')} className="group block glass-panel rounded-2xl p-5 transition hover:border-[#8B5CF6]/55 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="zv-icon-badge grid h-10 w-10 place-items-center rounded-xl">
                <FolderLock className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--fg-secondary)] transition group-hover:translate-x-0.5 group-hover:text-[var(--fg-primary)]" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-[var(--fg-primary)]">Document Vault</p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              {documents.length} private file{documents.length === 1 ? '' : 's'} stored
            </p>
          </Link>
        </div>
      </div>
    </AppShell>
  );
};
