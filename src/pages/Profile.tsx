import React, { useRef, useState } from 'react';
import { Award, CalendarCheck2, Camera, FolderLock, Globe2, Mail, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { useAppStore } from '@/stores/useAppStore';
import { SUPPORTED_LANGUAGES } from '@/types';
import { computeStreak } from '@/utils/planner';

export const Profile: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const goals = useAppStore((s) => s.goals);
  const dailyTasks = useAppStore((s) => s.dailyTasks);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const quizResults = useAppStore((s) => s.quizResults);
  const documents = useAppStore((s) => s.documents);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const streak = computeStreak(dailyTasks);
  const avgQuiz =
    quizResults.length > 0
      ? Math.round(
          (quizResults.reduce((acc, q) => acc + q.score / Math.max(1, q.total_questions), 0) /
            quizResults.length) *
            100
        )
      : 0;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarMsg('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    try {
      const rawUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image format.'));
        el.src = rawUrl;
      });
      const maxDim = 256;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(32, Math.round(img.width * scale));
      cv.height = Math.max(32, Math.round(img.height * scale));
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      await updateProfile({ avatar_url: cv.toDataURL('image/jpeg', 0.85) });
      setAvatarMsg('Profile photo updated.');
      window.setTimeout(() => setAvatarMsg(null), 2500);
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : 'Failed to update avatar.');
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        {avatarMsg && (
          <div className="glass-panel rounded-xl border border-[#8B5CF6]/45 px-4 py-2 text-xs font-medium text-[var(--fg-primary)]">
            {avatarMsg}
          </div>
        )}
        <div className="glass-panel-strong rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="h-24 w-24 rounded-2xl object-cover border border-[#8B5CF6]/45"
              />
            ) : (
              <div className="grid h-24 w-24 place-items-center rounded-2xl bg-[#1F3D2B] border border-[#E8DCC4]/20 font-display text-3xl font-bold text-[#E8DCC4]">
                {user?.full_name.slice(0, 1).toUpperCase() ?? 'U'}
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Change profile picture"
              className="zv-btn-primary absolute -bottom-2 -right-2 rounded-xl p-2 shadow-md"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="text-center sm:text-left flex-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fg-primary)]">
              {user?.full_name}
            </h1>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--fg-body)]">
              <Mail className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> {user?.email}
            </p>
            <div className="mt-3 flex flex-wrap justify-center sm:justify-start gap-2">
              {user?.selected_languages.slice(0, 8).map((code) => {
                const meta = SUPPORTED_LANGUAGES.find((l) => l.code === code);
                if (!meta) return null;
                return (
                  <span
                    key={code}
                    dir={meta.dir ?? 'ltr'}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-0.5 text-xs font-medium text-[#5B21B6] dark:text-[#DDD6FE]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" aria-hidden="true" />
                    {meta.name} ({meta.nativeName})
                  </span>
                );
              })}
              {user && user.selected_languages.length > 8 && (
                <span className="rounded-full border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-0.5 text-xs text-[var(--fg-body)]">
                  +{user.selected_languages.length - 8} more Indian languages
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1F3D2B]/35 bg-[#1F3D2B]/12 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/45 px-3 py-0.5 text-xs font-medium text-[#1F3D2B] dark:text-[#E8DCC4]">
                <ShieldCheck className="h-3 w-3" />
                {user?.auth_mode === 'supabase' ? 'Cloud Synced' : 'Local Mode'}
              </span>
            </div>
            <p className="mt-3 text-xs text-[var(--fg-secondary)]">
              Member since {user ? new Date(user.created_at).toLocaleDateString() : '—'}
            </p>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-panel rounded-2xl p-5">
            <CalendarCheck2 className="h-5 w-5 text-[#1F3D2B] dark:text-[#62AD80]" />
            <p className="mt-3 font-display text-2xl font-bold text-[var(--fg-primary)]">
              {completedGoals}/{goals.length}
            </p>
            <p className="text-xs text-[var(--fg-secondary)]">Goals Completed</p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Globe2 className="h-5 w-5 text-[#8B5CF6]" />
            <p className="mt-3 font-display text-2xl font-bold text-[var(--fg-primary)]">{learnedWords.length}</p>
            <p className="text-xs text-[var(--fg-secondary)]">Words Learned</p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Award className="h-5 w-5 text-[#C49B57]" />
            <p className="mt-3 font-display text-2xl font-bold text-[var(--fg-primary)]">
              {avgQuiz}%
            </p>
            <p className="text-xs text-[var(--fg-secondary)]">Quiz Accuracy ({streak}d streak)</p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <FolderLock className="h-5 w-5 text-[#1F3D2B] dark:text-[#62AD80]" />
            <p className="mt-3 font-display text-2xl font-bold text-[var(--fg-primary)]">{documents.length}</p>
            <p className="text-xs text-[var(--fg-secondary)]">Documents Stored</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
