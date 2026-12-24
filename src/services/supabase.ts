import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_REF') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE') &&
    supabaseUrl.startsWith('https://')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'slh-supabase-auth',
      },
    })
  : null;

export const OAUTH_NEXT_STORAGE_KEY = 'slh-oauth-next';

export function sanitizePostAuthPath(path?: string | null): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) {
    return '/planner';
  }
  const pathname = path.split('?')[0]?.split('#')[0] ?? path;
  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/auth/callback' ||
    pathname === '/forgot-password'
  ) {
    return '/planner';
  }
  return path;
}

export function extractOAuthErrorFromUrl(
  search = typeof window !== 'undefined' ? window.location.search : '',
  hash = typeof window !== 'undefined' ? window.location.hash : ''
): string | null {
  const searchParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const rawDesc =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');
  if (!rawDesc) return null;
  let decoded = rawDesc.trim();
  try {
    if (/%[0-9A-Fa-f]{2}/.test(decoded)) {
      decoded = decodeURIComponent(decoded.replace(/\+/g, ' ')).trim();
    }
  } catch {
    // URLSearchParams already decodes once; keep original decoded value if secondary decode fails
  }
  if (decoded.toLowerCase() === 'access_denied') {
    return 'Google sign-in was cancelled. You can try again whenever you are ready.';
  }
  if (decoded.toLowerCase().includes('unable to exchange external code')) {
    return `${decoded} — Google rejected Supabase's token exchange. Verify in Supabase Dashboard → Authentication → Providers → Google that Client ID matches Google Cloud Console and Client Secret (GOCSPX-...) is active with no extra spaces, and that the Google OAuth client type is Web application.`;
  }
  return decoded;
}

export async function getAuthProviderStatus(): Promise<{
  email: boolean;
  google: boolean;
  phone: boolean;
} | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      external?: { email?: boolean; google?: boolean; phone?: boolean };
    };
    return {
      email: Boolean(json.external?.email),
      google: Boolean(json.external?.google),
      phone: Boolean(json.external?.phone),
    };
  } catch {
    return null;
  }
}

export async function getSmsProviderStatus(): Promise<{
  supabasePhone: boolean;
  twilioConfigured: boolean;
  twilioMode: 'verify' | 'messaging' | null;
}> {
  const [supaStatus, twRes] = await Promise.all([
    getAuthProviderStatus(),
    fetch('/api/sms-otp', { method: 'GET' })
      .then(async (r) => (r.ok ? ((await r.json()) as { configured?: boolean; mode?: 'verify' | 'messaging' | null }) : null))
      .catch(() => null),
  ]);
  return {
    supabasePhone: Boolean(supaStatus?.phone),
    twilioConfigured: Boolean(twRes?.configured),
    twilioMode: twRes?.mode ?? null,
  };
}

export const isGoogleAuthEnabled = isSupabaseConfigured;
export const isPhoneAuthEnabled = isSupabaseConfigured;

export const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || '';
export const isPushConfigured =
  Boolean(vapidPublicKey) && !vapidPublicKey.includes('YOUR_VAPID');
