import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { type LanguageCode } from '@/types';
import { LanguagePicker } from '@/components/common/LanguagePicker';

export const Onboarding: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [langs, setLangs] = useState<LanguageCode[]>(
    (user?.selected_languages ?? ['en', 'hi', 'kn', 'ml', 'ta', 'te']).slice(0, 6)
  );
  const [reminderTime, setReminderTime] = useState(user?.daily_reminder_time ?? '08:00');

  const finish = async () => {
    await updateProfile({
      selected_languages: langs,
      daily_reminder_time: reminderTime,
      onboarding_completed: true,
    });
    navigate('/language', { replace: true });
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[var(--bg-base)] px-4 py-10">
      <div className="relative z-10 w-full max-w-2xl zv-surface rounded-2xl p-7 sm:p-8 shadow-xl space-y-6">
        <div>
          <span className="font-mono-tech text-[11px] font-semibold tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
            ONBOARDING · ALL INDIA EDITION
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-[var(--fg-primary)]">
            Select your Indian languages
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-secondary)]">
            Pick any combination of the 22 official Eighth Schedule languages of India plus English.
          </p>
        </div>

        <LanguagePicker selected={langs} onChange={setLangs} />

        <div>
          <label htmlFor="onb-time" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
            Daily reminder time
          </label>
          <input
            id="onb-time"
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] px-4 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={finish}
          className="zv-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
        >
          <Sparkles className="h-4 w-4 text-[#E8DCC4]" /> Enter Zenvora Workspace
        </button>
      </div>
    </div>
  );
};
