// Vault binary store helpers.
// Cloud-authenticated documents live exclusively in Supabase Storage + public.documents (zero device storage).
// Ephemeral guest/preview blobs stay in memory only so camera/scanner captures do not consume user disk storage.
const DB_NAME = 'smart_life_hub_vault';
const DB_VERSION = 1;
const STORE_NAME = 'files';

const sessionBlobCache = new Map<string, Blob>();

export function setSessionVaultBlob(id: string, blob: Blob): void {
  sessionBlobCache.set(id, blob);
}

export function getSessionVaultBlob(id: string): Blob | null {
  return sessionBlobCache.get(id) ?? null;
}

export function deleteSessionVaultBlob(id: string): void {
  sessionBlobCache.delete(id);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putVaultBlob(id: string, blob: Blob): Promise<void> {
  sessionBlobCache.set(id, blob);
}

export async function getVaultBlob(id: string): Promise<Blob | null> {
  const inMemory = sessionBlobCache.get(id);
  if (inMemory) return inMemory;
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteVaultBlob(id: string): Promise<void> {
  sessionBlobCache.delete(id);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup error if DB does not exist yet
  }
}
