import React from 'react';
import { Link } from 'react-router-dom';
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
import { computeStreak, todayKey } from '@/utils/planner';

export const Hub: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const goals = useAppStore((s) => s.goals);
  const dailyTasks = useAppStore((s) => s.dailyTasks);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const documents = useAppStore((s) => s.documents);

  const today = todayKey();
  const todayTasks = dailyTasks.filter((t) => t.task_date === today && t.target_amount > 0);
  const activeGoals = goals.filter((g) => g.status === 'active').length;
  const streak = computeStreak(dailyTasks, today);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="glass-panel-strong rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-mono-tech">
            <Flame className="h-3.5 w-3.5" />
            <span>{streak}-DAY STREAK</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
            Welcome back, {user?.full_name.split(' ')[0] ?? 'Explorer'}
          </h1>
          <p className="mt-2 text-sm text-[#b3b8d4]">
            You have {todayTasks.length} active daily target(s) and {activeGoals} active goal{activeGoals === 1 ? '' : 's'}. Pick any workspace below to begin.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/planner" className="group block glass-panel rounded-2xl p-5 transition hover:border-white/25 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-[#b3b8d4] group-hover:text-white">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#b3b8d4] transition group-hover:translate-x-0.5 group-hover:text-white" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-white">Smart Planner</p>
            <p className="mt-1 text-xs text-[#b3b8d4]">
              {activeGoals} active goal{activeGoals === 1 ? '' : 's'} · {todayTasks.length} today
            </p>
          </Link>

          <Link to="/language" className="group block glass-panel rounded-2xl p-5 transition hover:border-white/25 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-[#b3b8d4] group-hover:text-white">
                <Globe2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#b3b8d4] transition group-hover:translate-x-0.5 group-hover:text-white" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-white">Language Matrix</p>
            <p className="mt-1 text-xs text-[#b3b8d4]">
              {learnedWords.length} words learned · {user?.selected_languages.length ?? 4} langs
            </p>
          </Link>

          <Link to="/scanner" className="group block glass-panel rounded-2xl p-5 transition hover:border-white/25 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-[#b3b8d4] group-hover:text-white">
                <Camera className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#b3b8d4] transition group-hover:translate-x-0.5 group-hover:text-white" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-white">Camera Scanner</p>
            <p className="mt-1 text-xs text-[#b3b8d4]">Scan &amp; export crisp A4 PDFs</p>
          </Link>

          <Link to="/vault" className="group block glass-panel rounded-2xl p-5 transition hover:border-white/25 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-[#b3b8d4] group-hover:text-white">
                <FolderLock className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#b3b8d4] transition group-hover:translate-x-0.5 group-hover:text-white" />
            </div>
            <p className="mt-4 font-display text-sm font-semibold text-white">Document Vault</p>
            <p className="mt-1 text-xs text-[#b3b8d4]">
              {documents.length} private file{documents.length === 1 ? '' : 's'} stored
            </p>
          </Link>
        </div>
      </div>
    </AppShell>
  );
};
