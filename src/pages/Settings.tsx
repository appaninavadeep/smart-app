import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Monitor,
  Moon,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { type LanguageCode } from '@/types';
import { LanguagePicker } from '@/components/common/LanguagePicker';
import {
  getVerbaConfig,
  pingVerbaEndpoint,
  saveVerbaConfig,
  VERBA_DEMO_URL,
  type VerbaGender,
} from '@/services/verbaTts';
import { testAudioOutput } from '@/utils/speech';

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const updatePassword = useAppStore((s) => s.updatePassword);
  const logout = useAppStore((s) => s.logout);
  const deleteAccount = useAppStore((s) => s.deleteAccount);

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [reminderTime, setReminderTime] = useState(
    (user?.daily_reminder_time ?? '08:00').slice(0, 5)
  );
  const [langs, setLangs] = useState<LanguageCode[]>(
    user?.selected_languages?.length ? user.selected_languages : ['en', 'kn', 'ml', 'hi']
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [verbaUrl, setVerbaUrl] = useState(() => getVerbaConfig().endpointUrl);
  const [verbaGender, setVerbaGender] = useState<VerbaGender>(() => getVerbaConfig().gender);
  const [verbaEnabled, setVerbaEnabled] = useState(() => getVerbaConfig().enabled);
  const [verbaTesting, setVerbaTesting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name ?? '');
    setReminderTime((user.daily_reminder_time ?? '08:00').slice(0, 5));
    if (user.selected_languages?.length) {
      setLangs(user.selected_languages);
    }
  }, [user]);

  const notify = (msg: string) => {
    setMessage(msg);
    window.setTimeout(() => setMessage(null), 3500);
  };

  const closeSettings = () => {
    useStatusStore.getState().runPetGateNavigation(() => {
      if ((window.history.state as { idx?: number } | null)?.idx && (window.history.state as { idx: number }).idx > 0) {
        navigate(-1);
      } else {
        navigate('/language');
      }
    });
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPrefs) return;
    const activeUser = useAppStore.getState().user;
    if (!activeUser || activeUser.id === 'guest-local') return;
    setSavingPrefs(true);
    useStatusStore.getState().startOperation({
      key: 'settings-save',
      mode: 'fullscreen',
      category: 'settings',
      silent: true,
      title: 'Saving Preferences',
      messages: ['Applying preferences...'],
    });
    try {
      const cleanLangs: LanguageCode[] = Array.from(new Set(langs)).slice(0, 6);
      const nextLangs: LanguageCode[] = cleanLangs.length
        ? cleanLangs
        : ['en', 'kn', 'ml', 'hi'];

      await updateProfile({
        full_name: fullName.trim() || user?.full_name || 'Learner',
        daily_reminder_time: reminderTime || '08:00',
        selected_languages: nextLangs,
      });
      closeSettings();
    } finally {
      useStatusStore.getState().finishOperation('settings-save');
      setSavingPrefs(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
              PREFERENCES &amp; SECURITY
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[var(--fg-primary)]">Settings</h1>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close Settings"
            className="zv-btn-secondary rounded-full p-2.5 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {message && (
          <div className="glass-panel-strong rounded-xl border border-[#8B5CF6]/45 px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)]">
            {message}
          </div>
        )}

        {/* Appearance Theme */}
        <div className="glass-panel-strong rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--fg-primary)]">
                Appearance Theme
              </h2>
              <p className="text-xs text-[var(--fg-secondary)] mt-0.5">
                Switch between Warm Sand Beige (light), Obsidian Black (dark), or your system preference.
              </p>
            </div>
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#8B5CF6]" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { id: 'light', label: 'Sand Beige', desc: 'Warm editorial light', icon: Sun },
                { id: 'dark', label: 'Obsidian Black', desc: 'Deep charcoal dark', icon: Moon },
                { id: 'system', label: 'System', desc: 'Follow OS setting', icon: Monitor },
              ] as const
            ).map(({ id, label, desc, icon: Icon }) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTheme(id);
                    notify(`Theme switched to ${label}.`);
                  }}
                  className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                      : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-primary)] hover:border-[#1F3D2B]'
                  }`}
                >
                  <div
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      active
                        ? 'bg-[#F4EFE6]/12 text-[#E8DCC4]'
                        : 'bg-[var(--bg-card)] text-[#1F3D2B] dark:text-[#62AD80]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold truncate">{label}</span>
                      {active && <span className="h-2 w-2 rounded-full bg-[#8B5CF6] shrink-0" />}
                    </div>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-[#E8DCC4]/80' : 'text-[var(--fg-secondary)]'
                      }`}
                    >
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Profile & Language Preferences */}
        <form onSubmit={saveProfile} className="glass-panel-strong rounded-3xl p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-[var(--fg-primary)]">Profile &amp; Languages</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--fg-secondary)] mb-1">Full name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--fg-secondary)] mb-1">Daily reminder time</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs text-[var(--fg-secondary)] mb-2">Active Indian languages (all 23 supported)</span>
            <LanguagePicker selected={langs} onChange={setLangs} compact />
          </div>

          <button
            type="submit"
            disabled={savingPrefs}
            className="zv-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            {savingPrefs && <UniversalStatusAnimation variant="button" messages={['Saving...']} />}
            {savingPrefs ? 'Saving Preferences...' : 'Save Preferences'}
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (newPwd.length < 6) {
              notify('New password must be at least 6 characters.');
              return;
            }
            if (newPwd !== confirmPwd) {
              notify('Passwords do not match.');
              return;
            }
            const res = await updatePassword(newPwd);
            if (!res.ok) notify(res.error ?? 'Could not update password.');
            else {
              setNewPwd('');
              setConfirmPwd('');
              notify('Password updated successfully!');
            }
          }}
          className="glass-panel rounded-3xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[var(--fg-primary)]">Security &amp; Password</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)]"
            />
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              placeholder="Confirm new password"
              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)]"
            />
          </div>
          <button
            type="submit"
            className="zv-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Update Password
          </button>
        </form>

        {/* Voice & Verba-TTS-Indic-Zero Settings */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-display text-base font-bold text-[var(--fg-primary)] flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" /> Voice &amp; Verba-TTS-Indic-Zero
            </h2>
            <a
              href={VERBA_DEMO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
            >
              Official Verba-TTS Demo ↗
            </a>
          </div>
          <p className="text-xs text-[var(--fg-body)] leading-relaxed">
            Pick your preferred <strong>Female</strong> or <strong>Male</strong> native voice across all languages (automatically selects matching Verba-TTS voices like <code>kn_f</code>/<code>kn_m</code>, <code>hi_f</code>/<code>hi_m</code>, and Neural browser voices).
          </p>

          <div className="grid grid-cols-2 gap-2">
            {(['f', 'm'] as VerbaGender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setVerbaGender(g);
                  saveVerbaConfig({ gender: g });
                  notify(`Switched native pronunciation voice to ${g === 'f' ? 'Female' : 'Male'}.`);
                }}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  verbaGender === g
                    ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                    : 'border-[var(--border-editorial)] bg-[var(--bg-subcard)] text-[var(--fg-body)] hover:border-[#1F3D2B]'
                }`}
              >
                {g === 'f' ? 'Female Native Voice' : 'Male Native Voice'}
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-editorial)]">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="verba-endpoint" className="text-[var(--fg-body)] font-medium">
                Self-hosted Verba-TTS-Indic-Zero URL (optional)
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--fg-body)]">
                <input
                  type="checkbox"
                  checked={verbaEnabled}
                  onChange={(e) => {
                    setVerbaEnabled(e.target.checked);
                    saveVerbaConfig({ enabled: e.target.checked });
                  }}
                  className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                />
                Enabled
              </label>
            </div>
            <input
              id="verba-endpoint"
              type="url"
              value={verbaUrl}
              onChange={(e) => setVerbaUrl(e.target.value)}
              placeholder="https://your-verba-server/tts (or set VITE_VERBA_TTS_URL in .env)"
              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={verbaTesting}
                onClick={async () => {
                  saveVerbaConfig({ endpointUrl: verbaUrl.trim(), enabled: Boolean(verbaUrl.trim()), gender: verbaGender });
                  setVerbaEnabled(Boolean(verbaUrl.trim()));
                  if (!verbaUrl.trim()) {
                    testAudioOutput();
                    notify('Using built-in native browser voice. Tip: Open in Microsoft Edge for natural Neural Indian voices!');
                    return;
                  }
                  setVerbaTesting(true);
                  const res = await pingVerbaEndpoint(verbaUrl);
                  notify(res.message);
                  setVerbaTesting(false);
                }}
                className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {verbaTesting ? 'Testing...' : 'Save & Test Voice'}
              </button>
            </div>
          </div>
        </div>

        {/* Account Actions */}
        <div className="glass-panel rounded-3xl p-6 flex flex-wrap items-center justify-between gap-3 border border-rose-500/25">
          <button
            type="button"
            onClick={async () => {
              await logout();
              useStatusStore.getState().runPetGateNavigation(() => navigate('/login'));
            }}
            className="zv-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600/15 border border-rose-500/45 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-600/25 transition"
          >
            <Trash2 className="h-4 w-4" /> Delete Account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Account?"
        description="This deletes your profile, goals, learning history, and stored local documents on this device. This cannot be undone."
        confirmLabel="Delete Permanently"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteAccount();
          useStatusStore.getState().runPetGateNavigation(() => navigate('/', { state: { showLanding: true } }));
        }}
      />
    </AppShell>
  );
};
