import { isPushConfigured, vapidPublicKey } from '@/services/supabase';

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function showLocalNotification(title: string, body: string, url = '/hub'): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, {
        body,
        icon: '/icons/icon.svg',
        badge: '/icons/icon.svg',
        data: { url },
      });
      return true;
    }
    new Notification(title, { body, icon: '/icons/icon.svg' });
    return true;
  } catch {
    return false;
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;

  // In development, unregister any stale service worker & clear caches so EVERY update shows live
  if (import.meta.env.DEV) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore
    }
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    void reg.update();
    return reg;
  } catch {
    return null;
  }
}

export async function subscribeWebPush(): Promise<{
  ok: boolean;
  reason?: string;
  subscription?: PushSubscriptionJSON;
}> {
  if (!isPushConfigured) {
    return {
      ok: false,
      reason: 'Background Web Push requires VITE_VAPID_PUBLIC_KEY and deployed Supabase Edge Function secrets.',
    };
  }
  if (!('PushManager' in window)) {
    return { ok: false, reason: 'Push API is not supported on this browser.' };
  }
  const perm = await requestBrowserNotificationPermission();
  if (perm !== 'granted') {
    return { ok: false, reason: 'Notification permission was not granted.' };
  }
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });
  return { ok: true, subscription: sub.toJSON() };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
