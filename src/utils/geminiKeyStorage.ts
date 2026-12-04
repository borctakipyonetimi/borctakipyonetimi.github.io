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
const LEGACY_IDB_KEY = "user_gemini_api_key_record";
const CACHE_NAME = "butcempro-settings-cache";
const LEGACY_CACHE_URL = "/_app_cache_gemini_key.json";

const PLACEHOLDER_KEY_REGEX = /^(MY_GEMINI_API_KEY|YOUR_.*|placeholder|undefined|null)$/i;

export type GeminiAccountHint =
  | string
  | {
      uid?: string | null;
      email?: string | null;
    }
  | null
  | undefined;

interface ResolvedGeminiAccountScope {
  uid: string | null;
  email: string | null;
  isGuest: boolean;
  localKeys: string[];
  updatedAtKeys: string[];
  durableIds: string[];
}

interface DurableGeminiRecord {
  key: string;
  updatedAt: number;
  ownerUid?: string | null;
  ownerEmail?: string | null;
}

export function isValidGeminiApiKeyValue(key?: string | null): boolean {
  if (typeof key !== "string") return false;
  const trimmed = key.trim();
  return trimmed.length > 5 && !PLACEHOLDER_KEY_REGEX.test(trimmed);
}

function sanitizeScopePart(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_@.-]/g, "_");
}

function getUserScopedStorageKey(uidOrEmail?: string | null): string | null {
  const clean = (uidOrEmail || "").trim().toLowerCase();
  if (!clean) return null;
  return `user_gemini_api_key_${sanitizeScopePart(clean)}`;
}

function getEmailDocId(email?: string | null): string | null {
  const clean = (email || "").trim().toLowerCase();
  if (!clean || !clean.includes("@") || clean === "misafir@butcempro.app") return null;
  return "email_" + clean.replace(/[^a-zA-Z0-9_]/g, "_");
}

function resolveAccountScope(accountHint?: GeminiAccountHint): ResolvedGeminiAccountScope | null {
  const fbUser = auth.currentUser;
  const fbUid = fbUser?.uid ? fbUser.uid.trim() : null;
  const fbEmail = fbUser?.email ? fbUser.email.trim().toLowerCase() : null;
  const fbIsAnon = Boolean(fbUser?.isAnonymous);

  const explicitNull = accountHint === null;
  let hintUid: string | null = null;
  let hintEmail: string | null = null;

  if (typeof accountHint === "string") {
    const cleanHint = accountHint.trim();
    if (cleanHint) {
      if (cleanHint.includes("@")) {
        hintEmail = cleanHint.toLowerCase();
      } else {
        hintUid = cleanHint;
      }
    }
  } else if (typeof accountHint === "object" && accountHint !== null) {
    hintUid = accountHint.uid ? accountHint.uid.trim() : null;
    hintEmail = accountHint.email ? accountHint.email.trim().toLowerCase() : null;
  }

  let isLocallyLoggedIn = false;
  let isGuestTrial = false;
  let isGuestFlag = false;
  let storedCurrentUser = "";
  if (typeof window !== "undefined") {
    try {
      isLocallyLoggedIn = localStorage.getItem("userLoggedIn") === "true";
      isGuestTrial = localStorage.getItem("is_guest_trial") === "true";
      isGuestFlag = localStorage.getItem("is_guest") === "true";
      storedCurrentUser = (localStorage.getItem("currentUser") || "").trim().toLowerCase();
    } catch {
      // ignore storage access issues
    }
  }

  // If explicitly logged out (currentUser === null and no local active session), do not expose any key
  if (explicitNull && !isLocallyLoggedIn && !isGuestTrial && (!fbUser || fbIsAnon)) {
    return null;
  }

  let uid: string | null = null;
  let email: string | null = null;
  let isGuest = false;

  if (fbEmail && !fbIsAnon) {
    // Authenticated email user in Firebase Auth is authoritative
    if (explicitNull && !isLocallyLoggedIn && !isGuestTrial) {
      return null;
    }
    uid = fbUid;
    email = fbEmail;
    isGuest = fbEmail === "misafir@butcempro.app";
  } else if (fbUid && fbIsAnon) {
    if (!isLocallyLoggedIn && !isGuestTrial && !hintEmail && !hintUid) {
      return null;
    }
    if (hintEmail && hintEmail.includes("@") && hintEmail !== "misafir@butcempro.app") {
      uid = hintUid;
      email = hintEmail;
      isGuest = false;
    } else {
      uid = fbUid;
      email = "misafir@butcempro.app";
      isGuest = true;
    }
  } else {
    // Firebase Auth not yet initialized or offline local session
    if (explicitNull) return null;
    if (!isLocallyLoggedIn && !isGuestTrial && !hintEmail && !hintUid) {
      return null;
    }
    const candidateEmail =
      hintEmail ||
      (storedCurrentUser && storedCurrentUser.includes("@") ? storedCurrentUser : null);
    const candidateUid =
      hintUid ||
      (storedCurrentUser && !storedCurrentUser.includes("@") ? storedCurrentUser : null);

    email = candidateEmail;
    uid = candidateUid;
    isGuest =
      email === "misafir@butcempro.app" ||
      (!email && (isGuestFlag || isGuestTrial));
    if (isGuest && !email) {
      email = "misafir@butcempro.app";
    }
    if (!uid && !email) return null;
  }

  if (isGuest) {
    return {
      uid: uid || null,
      email: "misafir@butcempro.app",
      isGuest: true,
      localKeys: ["user_gemini_api_key_guest_misafir"],
      updatedAtKeys: ["user_gemini_api_key_updated_at_guest_misafir"],
      durableIds: ["guest_misafir"]
    };
  }

  const localKeys: string[] = [];
  const updatedAtKeys: string[] = [];
  const durableIds: string[] = [];

  if (uid) {
    const scopedUid = getUserScopedStorageKey(uid);
    if (scopedUid) {
      localKeys.push(scopedUid);
      updatedAtKeys.push(`user_gemini_api_key_updated_at_${sanitizeScopePart(uid)}`);
      durableIds.push(`uid_${sanitizeScopePart(uid)}`);
    }
  }
  if (email) {
    const scopedEmail = getUserScopedStorageKey(email);
    if (scopedEmail && !localKeys.includes(scopedEmail)) {
      localKeys.push(scopedEmail);
      updatedAtKeys.push(`user_gemini_api_key_updated_at_${sanitizeScopePart(email)}`);
      durableIds.push(`email_${sanitizeScopePart(email)}`);
    }
  }

  if (localKeys.length === 0) return null;

  return {
    uid,
    email,
    isGuest: false,
    localKeys,
    updatedAtKeys,
    durableIds
  };
}

function doesRecordMatchScope(
  record: DurableGeminiRecord | null,
  scope: ResolvedGeminiAccountScope
): boolean {
  if (!record || !isValidGeminiApiKeyValue(record.key)) return false;
  const recEmail = record.ownerEmail ? record.ownerEmail.trim().toLowerCase() : null;
  const recUid = record.ownerUid ? record.ownerUid.trim() : null;

  if (scope.isGuest) {
    return !recEmail || recEmail === "misafir@butcempro.app";
  }
  if (recEmail && scope.email && recEmail !== scope.email) {
    return false;
  }
  if (recUid && scope.uid && recUid !== scope.uid) {
    return false;
  }
  return true;
}

/**
 * Ortak (hesaba bağlı olmayan) eski yerel API anahtarı kopyalarını temizler.
 * Farklı hesaplar arasında anahtar sızıntısını önlemek için çıkış ve hesap değişimlerinde çağrılır.
 */
export function purgeLegacyUnscopedGeminiKeys(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(USER_GEMINI_API_KEY_STORAGE);
      localStorage.removeItem(USER_GEMINI_API_KEY_BACKUP_STORAGE);
      localStorage.removeItem(USER_GEMINI_API_KEY_UPDATED_AT_STORAGE);
    } catch {
      // ignore storage errors
    }
  }
  deleteFromIndexedDbKey(LEGACY_IDB_KEY).catch(() => {});
  deleteFromCacheStorageUrl(LEGACY_CACHE_URL).catch(() => {});
}

export function getStoredGeminiApiKeyUpdatedAt(accountHint?: GeminiAccountHint): number {
  if (typeof window === "undefined") return 0;
  const scope = resolveAccountScope(accountHint);
  if (!scope) return 0;
  try {
    let latest = 0;
    for (const tsKey of scope.updatedAtKeys) {
      const raw = Number(localStorage.getItem(tsKey) || 0);
      if (Number.isFinite(raw) && raw > latest) {
        latest = raw;
      }
    }
    return latest;
  } catch {
    return 0;
  }
}

export function getStoredGeminiApiKey(accountHint?: GeminiAccountHint): string {
  if (typeof window === "undefined") return "";
  const scope = resolveAccountScope(accountHint);
  if (!scope) return "";

  try {
    for (const storageKey of scope.localKeys) {
      const val = localStorage.getItem(storageKey) || "";
      if (isValidGeminiApiKeyValue(val)) {
        const cleanVal = val.trim();
        // Ensure both uid and email scoped keys stay synchronized for the same account
        const ts = getStoredGeminiApiKeyUpdatedAt(accountHint);
        writeScopedLocalStorage(scope, cleanVal, ts);
        return cleanVal;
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

export function hasAnyGeminiApiKey(accountHint?: GeminiAccountHint): boolean {
  return Boolean(getStoredGeminiApiKey(accountHint) || getBuildGeminiApiKey());
}

// --- Durable IndexedDB & CacheStorage helpers (strictly scoped per user account) ---
function getScopedIdbKey(durableId: string): string {
  return `user_gemini_api_key_record_${durableId}`;
}

function getScopedCacheUrl(durableId: string): string {
  return `/_app_cache_gemini_key_${encodeURIComponent(durableId)}.json`;
}

function writeToIndexedDbKey(idbKey: string, record: DurableGeminiRecord | null): Promise<void> {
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
            store.put(record, idbKey);
          } else {
            store.delete(idbKey);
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

function deleteFromIndexedDbKey(idbKey: string): Promise<void> {
  return writeToIndexedDbKey(idbKey, null);
}

function readFromIndexedDbKey(idbKey: string): Promise<DurableGeminiRecord | null> {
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
          const getReq = store.get(idbKey);
          getReq.onsuccess = () => {
            const val = getReq.result;
            try { db.close(); } catch {}
            if (val && typeof val.key === "string" && isValidGeminiApiKeyValue(val.key)) {
              resolve({
                key: val.key.trim(),
                updatedAt: Number(val.updatedAt || 0),
                ownerUid: typeof val.ownerUid === "string" ? val.ownerUid : null,
                ownerEmail: typeof val.ownerEmail === "string" ? val.ownerEmail : null
              });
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

async function writeToCacheStorageUrl(cacheUrl: string, record: DurableGeminiRecord | null): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    if (record && record.key) {
      await cache.put(
        cacheUrl,
        new Response(JSON.stringify(record), {
          headers: { "Content-Type": "application/json" }
        })
      );
    } else {
      await cache.delete(cacheUrl);
    }
  } catch {
    // ignore CacheStorage errors
  }
}

async function deleteFromCacheStorageUrl(cacheUrl: string): Promise<void> {
  return writeToCacheStorageUrl(cacheUrl, null);
}

async function readFromCacheStorageUrl(cacheUrl: string): Promise<DurableGeminiRecord | null> {
  if (typeof window === "undefined" || !("caches" in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(cacheUrl);
    if (!res) return null;
    const data = await res.json();
    if (data && typeof data.key === "string" && isValidGeminiApiKeyValue(data.key)) {
      return {
        key: data.key.trim(),
        updatedAt: Number(data.updatedAt || 0),
        ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : null,
        ownerEmail: typeof data.ownerEmail === "string" ? data.ownerEmail : null
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeScopedLocalStorage(
  scope: ResolvedGeminiAccountScope,
  trimmedKey: string,
  updatedAt: number
): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of scope.localKeys) {
      localStorage.setItem(k, trimmedKey);
    }
    if (updatedAt > 0) {
      for (const tsKey of scope.updatedAtKeys) {
        localStorage.setItem(tsKey, String(updatedAt));
      }
    }
    // Eski ortak anahtarları temiz tutarak hesaplar arası sızıntıyı engelle
    localStorage.removeItem(USER_GEMINI_API_KEY_STORAGE);
    localStorage.removeItem(USER_GEMINI_API_KEY_BACKUP_STORAGE);
    localStorage.removeItem(USER_GEMINI_API_KEY_UPDATED_AT_STORAGE);
  } catch {
    // ignore storage errors
  }
}

function removeScopedLocalStorage(scope: ResolvedGeminiAccountScope): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of scope.localKeys) {
      localStorage.removeItem(k);
    }
    for (const tsKey of scope.updatedAtKeys) {
      localStorage.removeItem(tsKey);
    }
  } catch {
    // ignore storage errors
  }
}

async function writeScopedDurableStorage(
  scope: ResolvedGeminiAccountScope,
  record: DurableGeminiRecord | null
): Promise<void> {
  const tasks: Promise<void>[] = [];
  for (const durableId of scope.durableIds) {
    tasks.push(writeToIndexedDbKey(getScopedIdbKey(durableId), record));
    tasks.push(writeToCacheStorageUrl(getScopedCacheUrl(durableId), record));
  }
  await Promise.all(tasks);
}

async function readScopedDurableStorage(
  scope: ResolvedGeminiAccountScope
): Promise<DurableGeminiRecord | null> {
  for (const durableId of scope.durableIds) {
    const idbRecord = await readFromIndexedDbKey(getScopedIdbKey(durableId));
    if (doesRecordMatchScope(idbRecord, scope)) {
      return idbRecord;
    }
    const cacheRecord = await readFromCacheStorageUrl(getScopedCacheUrl(durableId));
    if (doesRecordMatchScope(cacheRecord, scope)) {
      return cacheRecord;
    }
  }
  return null;
}

/**
 * Kaydedilmiş API anahtarını authenticated kullanıcının Firestore dokümanına (uid ve e-posta kaydına) yazar.
 */
export async function syncGeminiApiKeyToFirestore(key: string, updatedAt: number = Date.now()): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.isAnonymous) return;
  const cleanKey = (key || "").trim();
  const cleanEmail = fbUser.email ? fbUser.email.trim().toLowerCase() : "";
  const path = `users/${fbUser.uid}`;
  const payload = {
    geminiApiKey: cleanKey,
    receiptApiKey: cleanKey,
    aiApiKey: cleanKey,
    geminiApiKeyUpdatedAt: updatedAt,
    ...(cleanEmail ? { email: cleanEmail, emailLower: cleanEmail } : {}),
    userUid: fbUser.uid,
    updatedAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(firestore, "users", fbUser.uid), payload, { merge: true });
    const emailDocId = getEmailDocId(cleanEmail);
    if (emailDocId) {
      await setDoc(doc(firestore, "users", emailDocId), payload, { merge: true }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Yalnızca aktif kullanıcı hesabına ait kalıcı yerel depolardan (IndexedDB / CacheStorage)
 * API anahtarını geri yükler. Başka hesapların verilerini asla okumaz.
 */
export async function hydrateGeminiApiKeyFromDurableStorage(accountHint?: GeminiAccountHint): Promise<string> {
  purgeLegacyUnscopedGeminiKeys();
  const scope = resolveAccountScope(accountHint);
  if (!scope) return "";

  const existing = getStoredGeminiApiKey(accountHint);
  if (existing) {
    const ts = getStoredGeminiApiKeyUpdatedAt(accountHint) || Date.now();
    writeScopedLocalStorage(scope, existing, ts);
    writeScopedDurableStorage(scope, {
      key: existing,
      updatedAt: ts,
      ownerUid: scope.uid,
      ownerEmail: scope.email
    }).catch(() => {});
    return existing;
  }

  const fromDurable = await readScopedDurableStorage(scope);
  if (fromDurable && isValidGeminiApiKeyValue(fromDurable.key)) {
    const ts = fromDurable.updatedAt || Date.now();
    writeScopedLocalStorage(scope, fromDurable.key, ts);
    writeScopedDurableStorage(scope, {
      key: fromDurable.key,
      updatedAt: ts,
      ownerUid: scope.uid,
      ownerEmail: scope.email
    }).catch(() => {});
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return fromDurable.key;
  }

  return "";
}

/**
 * Oturum açıldığında, hesap değiştirildiğinde veya sayfa yenilendiğinde aktif hesabın
 * Firestore kullanıcı belgesindeki API anahtarını yalnızca o hesaba özel yerel depolamayla eşitler.
 */
export async function syncGeminiApiKeyWithFirestore(
  uid?: string | null,
  prefetchedUserData?: Record<string, any> | null,
  emailHint?: string | null
): Promise<string> {
  const targetUid = uid || auth.currentUser?.uid || null;
  const resolvedEmail = (
    emailHint ||
    auth.currentUser?.email ||
    prefetchedUserData?.email ||
    ""
  ).trim().toLowerCase() || null;

  const accountHint: GeminiAccountHint = targetUid || resolvedEmail
    ? { uid: targetUid, email: resolvedEmail }
    : null;

  const scope = resolveAccountScope(accountHint);
  if (!scope || scope.isGuest || !targetUid) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return scope ? await hydrateGeminiApiKeyFromDurableStorage(accountHint) : "";
  }

  const hydratedLocal = await hydrateGeminiApiKeyFromDurableStorage(accountHint);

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

  // Eğer UID dokümanında anahtar yoksa e-posta dokümanını kontrol et (e-posta eşleşmesi doğrulanır)
  let rawCloudKey =
    (typeof userData?.geminiApiKey === "string" && userData.geminiApiKey) ||
    (typeof userData?.receiptApiKey === "string" && userData.receiptApiKey) ||
    (typeof userData?.aiApiKey === "string" && userData.aiApiKey) ||
    "";
  let cloudUpdatedAt = Number(userData?.geminiApiKeyUpdatedAt || 0);

  if (!rawCloudKey && cloudUpdatedAt === 0 && resolvedEmail) {
    const emailDocId = getEmailDocId(resolvedEmail);
    if (emailDocId) {
      try {
        const emailSnap = await getDoc(doc(firestore, "users", emailDocId));
        if (emailSnap.exists()) {
          const eData = emailSnap.data();
          const docEmail = (eData?.email || "").trim().toLowerCase();
          if (!docEmail || docEmail === resolvedEmail) {
            rawCloudKey =
              (typeof eData?.geminiApiKey === "string" && eData.geminiApiKey) ||
              (typeof eData?.receiptApiKey === "string" && eData.receiptApiKey) ||
              (typeof eData?.aiApiKey === "string" && eData.aiApiKey) ||
              "";
            cloudUpdatedAt = Number(eData?.geminiApiKeyUpdatedAt || 0);
          }
        }
      } catch {
        // ignore optional email-doc lookup errors
      }
    }
  }

  const cloudKey = isValidGeminiApiKeyValue(rawCloudKey) ? rawCloudKey.trim() : "";
  const localUpdatedAt = getStoredGeminiApiKeyUpdatedAt(accountHint);

  // Durum 1: Bulutta bu hesaba ait geçerli bir anahtar var ve yerel boş ya da bulut daha güncel
  if (cloudKey && (!hydratedLocal || (cloudUpdatedAt > localUpdatedAt && cloudKey !== hydratedLocal))) {
    const resolvedTs = cloudUpdatedAt || Date.now();
    writeScopedLocalStorage(scope, cloudKey, resolvedTs);
    await writeScopedDurableStorage(scope, {
      key: cloudKey,
      updatedAt: resolvedTs,
      ownerUid: scope.uid,
      ownerEmail: scope.email
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return cloudKey;
  }

  // Durum 2: Anahtar bulutta daha yeni bir tarihte silinmiş (boşaltılmış)
  if (!cloudKey && cloudUpdatedAt > localUpdatedAt && hydratedLocal) {
    removeScopedLocalStorage(scope);
    await writeScopedDurableStorage(scope, null);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return "";
  }

  // Durum 3: Bu hesabın yerel anahtarı daha güncel veya henüz buluta yazılmamış
  if (hydratedLocal && (!cloudKey || (localUpdatedAt > cloudUpdatedAt && hydratedLocal !== cloudKey))) {
    await syncGeminiApiKeyToFirestore(hydratedLocal, localUpdatedAt || Date.now());
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
    return hydratedLocal;
  }

  // Hesap değiştiğinde tüm açık UI bileşenlerinin yeni hesabın durumuna (var veya boş) güncellenmesini garantile
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
  }

  return hydratedLocal || cloudKey;
}

export interface SaveGeminiKeyOptions {
  skipCloudSync?: boolean;
  accountHint?: GeminiAccountHint;
}

export function saveGeminiApiKey(key: string, options?: SaveGeminiKeyOptions): string {
  const trimmed = (key || "").trim();
  if (!isValidGeminiApiKeyValue(trimmed)) {
    // Boş veya geçersiz çağrılarda mevcut anahtarı kazara silme; silme yalnızca clearGeminiApiKey ile yapılır.
    return getStoredGeminiApiKey(options?.accountHint);
  }

  const scope = resolveAccountScope(options?.accountHint);
  if (!scope) {
    return "";
  }

  const nowTs = Date.now();
  writeScopedLocalStorage(scope, trimmed, nowTs);
  writeScopedDurableStorage(scope, {
    key: trimmed,
    updatedAt: nowTs,
    ownerUid: scope.uid,
    ownerEmail: scope.email
  }).catch(() => {});

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
  }

  if (!options?.skipCloudSync && !scope.isGuest && auth.currentUser && !auth.currentUser.isAnonymous) {
    syncGeminiApiKeyToFirestore(trimmed, nowTs).catch(() => {});
  }

  return trimmed;
}

export function clearGeminiApiKey(options?: SaveGeminiKeyOptions): void {
  const nowTs = Date.now();
  purgeLegacyUnscopedGeminiKeys();

  const scope = resolveAccountScope(options?.accountHint);
  if (scope) {
    removeScopedLocalStorage(scope);
    writeScopedDurableStorage(scope, null).catch(() => {});
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
  }

  if (!options?.skipCloudSync && auth.currentUser && !auth.currentUser.isAnonymous) {
    syncGeminiApiKeyToFirestore("", nowTs).catch(() => {});
  }
}
