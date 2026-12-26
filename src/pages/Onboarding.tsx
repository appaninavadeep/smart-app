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
    <div className="relative min-h-dvh grid place-items-center bg-[#020617] px-4 py-10">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25 mix-blend-screen"
      />
      <div className="relative z-10 w-full max-w-2xl glass-panel-strong rounded-3xl p-7 sm:p-8 neon-border-cyan space-y-6">
        <div>
          <span className="font-mono-tech text-[11px] tracking-[0.22em] text-cyan-300">
            ONBOARDING · ALL INDIA EDITION
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-white">
            Select your Indian languages
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Pick any combination of the 22 official Eighth Schedule languages of India plus English.
          </p>
        </div>

        <LanguagePicker selected={langs} onChange={setLangs} />

        <div>
          <label htmlFor="onb-time" className="block text-xs font-medium text-slate-300 mb-1.5">
            Daily reminder time
          </label>
          <input
            id="onb-time"
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 py-2.5 text-sm text-white"
          />
        </div>

        <button
          type="button"
          onClick={finish}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3 text-sm font-semibold text-white"
        >
          <Sparkles className="h-4 w-4" /> Enter Interactive 3D Hub
        </button>
      </div>
    </div>
  );
};
