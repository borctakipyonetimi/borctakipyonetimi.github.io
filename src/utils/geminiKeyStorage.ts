import {
  auth,
  firestore,
  doc,
  getDoc,
  setDoc,
  handleFirestoreError,
  OperationType
} from "./firebase";

export const USER_GEMINI_API_KEY_STORAGE = "user_gemini_api_key";
export const USER_GEMINI_API_KEY_BACKUP_STORAGE = "butcem_persistent_gemini_api_key";
export const USER_GEMINI_API_KEY_UPDATED_AT_STORAGE = "user_gemini_api_key_updated_at";
export const GEMINI_KEY_UPDATED_EVENT = "gemini-api-key-updated";

const IDB_NAME = "butcem_pro_persistent_kv";
const IDB_STORE = "kv_store";
const IDB_KEY = "user_gemini_api_key_record";
const CACHE_NAME = "butcempro-settings-cache";
const CACHE_URL = "/_app_cache_gemini_key.json";

const PLACEHOLDER_KEY_REGEX = /^(MY_GEMINI_API_KEY|YOUR_.*|placeholder|undefined|null)$/i;

export function isValidGeminiApiKeyValue(key?: string | null): boolean {
  if (typeof key !== "string") return false;
  const trimmed = key.trim();
  return trimmed.length > 5 && !PLACEHOLDER_KEY_REGEX.test(trimmed);
}

function getUserScopedStorageKey(uidOrEmail?: string | null): string | null {
  const clean = (uidOrEmail || "").trim().toLowerCase();
  if (!clean) return null;
  return `user_gemini_api_key_${clean.replace(/[^a-z0-9_@.-]/g, "_")}`;
}

function getLocalUpdatedAt(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = Number(localStorage.getItem(USER_GEMINI_API_KEY_UPDATED_AT_STORAGE) || 0);
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

export function getStoredGeminiApiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const primary = localStorage.getItem(USER_GEMINI_API_KEY_STORAGE) || "";
    if (isValidGeminiApiKeyValue(primary)) return primary.trim();

    const backup = localStorage.getItem(USER_GEMINI_API_KEY_BACKUP_STORAGE) || "";
    if (isValidGeminiApiKeyValue(backup)) {
      const cleanBackup = backup.trim();
      try {
        localStorage.setItem(USER_GEMINI_API_KEY_STORAGE, cleanBackup);
      } catch {}
      return cleanBackup;
    }

    const activeUid = auth.currentUser?.uid;
    const activeEmail = auth.currentUser?.email || localStorage.getItem("currentUser");
    for (const candidate of [activeUid, activeEmail]) {
      const scopedKey = getUserScopedStorageKey(candidate);
      if (!scopedKey) continue;
      const scopedVal = localStorage.getItem(scopedKey) || "";
      if (isValidGeminiApiKeyValue(scopedVal)) {
        const cleanScoped = scopedVal.trim();
        try {
          localStorage.setItem(USER_GEMINI_API_KEY_STORAGE, cleanScoped);
          localStorage.setItem(USER_GEMINI_API_KEY_BACKUP_STORAGE, cleanScoped);
        } catch {}
        return cleanScoped;
      }
    }
    return "";
  } catch {
    return "";
  }
}

export function getBuildGeminiApiKey(): string {
  try {
    const raw = (import.meta as any)?.env?.VITE_GEMINI_API_KEY;
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    return isValidGeminiApiKeyValue(trimmed) ? trimmed : "";
  } catch {
    return "";
  }
}

export function hasAnyGeminiApiKey(): boolean {
  return Boolean(getStoredGeminiApiKey() || getBuildGeminiApiKey());
}

// --- Durable IndexedDB & CacheStorage helpers (survive WebView/tab reloads) ---
function writeToIndexedDb(record: { key: string; updatedAt: number } | null): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, "readwrite");
          const store = tx.objectStore(IDB_STORE);
          if (record && record.key) {
            store.put(record, IDB_KEY);
          } else {
            store.delete(IDB_KEY);
          }
          tx.oncomplete = () => {
            try { db.close(); } catch {}
            resolve();
          };
          tx.onerror = () => {
            try { db.close(); } catch {}
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readFromIndexedDb(): Promise<{ key: string; updatedAt: number } | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, "readonly");
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(IDB_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result;
            try { db.close(); } catch {}
            if (val && typeof val.key === "string" && isValidGeminiApiKeyValue(val.key)) {
              resolve({ key: val.key.trim(), updatedAt: Number(val.updatedAt || 0) });
            } else {
              resolve(null);
            }
          };
          getReq.onerror = () => {
            try { db.close(); } catch {}
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToCacheStorage(record: { key: string; updatedAt: number } | null): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    if (record && record.key) {
      await cache.put(
        CACHE_URL,
        new Response(JSON.stringify(record), {
          headers: { "Content-Type": "application/json" }
        })
      );
    } else {
      await cache.delete(CACHE_URL);
    }
  } catch {
    // ignore CacheStorage errors
  }
}

async function readFromCacheStorage(): Promise<{ key: string; updatedAt: number } | null> {
  if (typeof window === "undefined" || !("caches" in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(CACHE_URL);
    if (!res) return null;
    const data = await res.json();
    if (data && typeof data.key === "string" && isValidGeminiApiKeyValue(data.key)) {
      return { key: data.key.trim(), updatedAt: Number(data.updatedAt || 0) };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalStorageCopies(trimmedKey: string, updatedAt: number): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(USER_GEMINI_API_KEY_STORAGE, trimmedKey);
    localStorage.setItem(USER_GEMINI_API_KEY_BACKUP_STORAGE, trimmedKey);
    localStorage.setItem(USER_GEMINI_API_KEY_UPDATED_AT_STORAGE, String(updatedAt));

    const uidKey = getUserScopedStorageKey(auth.currentUser?.uid);
    if (uidKey) localStorage.setItem(uidKey, trimmedKey);

    const emailKey = getUserScopedStorageKey(auth.currentUser?.email || localStorage.getItem("currentUser"));
    if (emailKey) localStorage.setItem(emailKey, trimmedKey);
  } catch {
    // ignore storage errors
  }
}

function removeLocalStorageCopies(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(USER_GEMINI_API_KEY_STORAGE);
    localStorage.removeItem(USER_GEMINI_API_KEY_BACKUP_STORAGE);
    localStorage.removeItem(USER_GEMINI_API_KEY_UPDATED_AT_STORAGE);

    const uidKey = getUserScopedStorageKey(auth.currentUser?.uid);
    if (uidKey) localStorage.removeItem(uidKey);

    const emailKey = getUserScopedStorageKey(auth.currentUser?.email || localStorage.getItem("currentUser"));
    if (emailKey) localStorage.removeItem(emailKey);
  } catch {
    // ignore storage errors
  }
}

/**
 * Kaydedilmiş API anahtarını authenticated kullanıcının Firestore dokümanına yazar.
 */
export async function syncGeminiApiKeyToFirestore(key: string, updatedAt: number = Date.now()): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) return;
  const cleanKey = (key || "").trim();
  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(
      doc(firestore, "users", fbUser.uid),
      {
        geminiApiKey: cleanKey,
        receiptApiKey: cleanKey,
        aiApiKey: cleanKey,
        geminiApiKeyUpdatedAt: updatedAt,
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Uygulama açılışında veya bileşen yüklenmesinde kalıcı yerel depolardan (IndexedDB / CacheStorage)
 * silinmiş olabilecek localStorage API anahtarını otomatik geri yükler.
 */
export async function hydrateGeminiApiKeyFromDurableStorage(): Promise<string> {
  const existing = getStoredGeminiApiKey();
  if (existing) {
    const ts = getLocalUpdatedAt() || Date.now();
    writeLocalStorageCopies(existing, ts);
    writeToIndexedDb({ key: existing, updatedAt: ts }).catch(() => {});
    writeToCacheStorage({ key: existing, updatedAt: ts }).catch(() => {});
    return existing;
  }

  const fromIdb = await readFromIndexedDb();
  const fromCache = fromIdb || (await readFromCacheStorage());
  if (fromCache && isValidGeminiApiKeyValue(fromCache.key)) {
    const ts = fromCache.updatedAt || Date.now();
    writeLocalStorageCopies(fromCache.key, ts);
    writeToIndexedDb({ key: fromCache.key, updatedAt: ts }).catch(() => {});
    writeToCacheStorage({ key: fromCache.key, updatedAt: ts }).catch(() => {});
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return fromCache.key;
  }

  return "";
}

/**
 * Oturum açıldığında veya sayfa yenilendiğinde Firestore kullanıcı belgesindeki API anahtarını
 * yerel depolamayla çift yönlü eşitler.
 */
export async function syncGeminiApiKeyWithFirestore(
  uid?: string | null,
  prefetchedUserData?: Record<string, any> | null
): Promise<string> {
  const targetUid = uid || auth.currentUser?.uid;
  const hydratedLocal = await hydrateGeminiApiKeyFromDurableStorage();
  if (!targetUid) return hydratedLocal;

  let userData = prefetchedUserData || null;
  if (!userData) {
    const path = `users/${targetUid}`;
    try {
      const snap = await getDoc(doc(firestore, "users", targetUid));
      if (snap.exists()) {
        userData = snap.data();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }

  const rawCloudKey =
    (typeof userData?.geminiApiKey === "string" && userData.geminiApiKey) ||
    (typeof userData?.receiptApiKey === "string" && userData.receiptApiKey) ||
    (typeof userData?.aiApiKey === "string" && userData.aiApiKey) ||
    "";
  const cloudKey = isValidGeminiApiKeyValue(rawCloudKey) ? rawCloudKey.trim() : "";
  const cloudUpdatedAt = Number(userData?.geminiApiKeyUpdatedAt || 0);
  const localUpdatedAt = getLocalUpdatedAt();

  if (cloudKey && (!hydratedLocal || (cloudUpdatedAt > localUpdatedAt && cloudKey !== hydratedLocal))) {
    const resolvedTs = cloudUpdatedAt || Date.now();
    writeLocalStorageCopies(cloudKey, resolvedTs);
    await Promise.all([
      writeToIndexedDb({ key: cloudKey, updatedAt: resolvedTs }),
      writeToCacheStorage({ key: cloudKey, updatedAt: resolvedTs })
    ]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return cloudKey;
  }

  if (hydratedLocal && (!cloudKey || (localUpdatedAt > cloudUpdatedAt && hydratedLocal !== cloudKey))) {
    await syncGeminiApiKeyToFirestore(hydratedLocal, localUpdatedAt || Date.now());
    return hydratedLocal;
  }

  return hydratedLocal || cloudKey;
}

export interface SaveGeminiKeyOptions {
  skipCloudSync?: boolean;
}

export function saveGeminiApiKey(key: string, options?: SaveGeminiKeyOptions): string {
  const trimmed = (key || "").trim();
  if (!isValidGeminiApiKeyValue(trimmed)) {
    // Boş veya geçersiz çağrılarda mevcut anahtarı kazara silme; silme yalnızca clearGeminiApiKey ile yapılır.
    return getStoredGeminiApiKey();
  }

  const nowTs = Date.now();
  writeLocalStorageCopies(trimmed, nowTs);
  writeToIndexedDb({ key: trimmed, updatedAt: nowTs }).catch(() => {});
  writeToCacheStorage({ key: trimmed, updatedAt: nowTs }).catch(() => {});

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
  }

  if (!options?.skipCloudSync && auth.currentUser) {
    syncGeminiApiKeyToFirestore(trimmed, nowTs).catch(() => {});
  }

  return trimmed;
}

export function clearGeminiApiKey(options?: SaveGeminiKeyOptions): void {
  const nowTs = Date.now();
  removeLocalStorageCopies();
  writeToIndexedDb(null).catch(() => {});
  writeToCacheStorage(null).catch(() => {});

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
  }

  if (!options?.skipCloudSync && auth.currentUser) {
    syncGeminiApiKeyToFirestore("", nowTs).catch(() => {});
  }
}
