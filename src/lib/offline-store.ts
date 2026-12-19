// Real IndexedDB storage for offline learning packs, lessons, library resources & emergency instructions (FR18)

export interface OfflinePack {
  id: string;
  kind: 'lesson' | 'library' | 'emergency';
  title: string;
  titleAr?: string;
  summary: string;
  content: string;
  sizeKb: number;
  savedAt: string;
}

const DB_NAME = 'ishara_hub_offline';
const DB_VERSION = 1;
const STORE_NAME = 'packs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflinePack(pack: OfflinePack): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(pack);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflinePacks(): Promise<OfflinePack[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflinePack[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteOfflinePack(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const OFFLINE_EMERGENCY_CARD: OfflinePack = {
  id: 'emergency-card-default',
  kind: 'emergency',
  title: 'Offline Emergency Instructions (Egypt)',
  titleAr: 'إرشادات الطوارئ دون إنترنت (مصر)',
  summary: 'Quick text cards and emergency numbers usable even with zero internet connection.',
  content:
    'Egypt Emergency Numbers:\n• Police: 122\n• Ambulance: 123\n• Fire: 180\n\nShow this screen to someone nearby:\n"I am deaf / hard-of-hearing. Please write down what you need to say or help me call my emergency contact."\n\nSigning Cues:\n• Help: Closed fist on opposite open palm, lifted upward.\n• Doctor: Two fingers tapped gently twice on inner wrist.\n• Family: Curved hands circling together.',
  sizeKb: 12,
  savedAt: new Date().toISOString(),
};
