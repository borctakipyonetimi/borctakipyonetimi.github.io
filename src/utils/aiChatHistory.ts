export interface SavedChatSource {
  url: string;
  title?: string;
}

export interface SavedChatMessage {
  sender: "user" | "bot";
  text: string;
  timestamp?: string;
  isError?: boolean;
  errorCode?: string;
  sources?: SavedChatSource[];
}

export interface SavedChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: SavedChatMessage[];
}

const SESSIONS_PREFIX = "butcem_ai_sessions_v1_";
const ACTIVE_ID_PREFIX = "butcem_ai_active_session_v1_";

function sanitizeScope(scopeKey: string): string {
  const clean = (scopeKey || "guest").trim().toLowerCase();
  return clean.replace(/[^a-z0-9_@.-]/g, "_") || "guest";
}

function getSessionsStorageKey(scopeKey: string): string {
  return `${SESSIONS_PREFIX}${sanitizeScope(scopeKey)}`;
}

function getActiveIdStorageKey(scopeKey: string): string {
  return `${ACTIVE_ID_PREFIX}${sanitizeScope(scopeKey)}`;
}

export function createSessionId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function deriveSessionTitle(firstText: string): string {
  const cleaned = (firstText || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Yeni Konuşma";
  return cleaned.length > 52 ? `${cleaned.slice(0, 52).trim()}…` : cleaned;
}

export function loadChatSessions(scopeKey: string): SavedChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getSessionsStorageKey(scopeKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is SavedChatSession =>
          Boolean(s) &&
          typeof s.id === "string" &&
          s.id.length > 0 &&
          Array.isArray(s.messages)
      )
      .map((s) => ({
        id: s.id,
        title: typeof s.title === "string" && s.title.trim() ? s.title.trim() : deriveSessionTitle(s.messages[0]?.text || ""),
        createdAt: Number.isFinite(Number(s.createdAt)) ? Number(s.createdAt) : Date.now(),
        updatedAt: Number.isFinite(Number(s.updatedAt)) ? Number(s.updatedAt) : Date.now(),
        messages: s.messages.filter(
          (m: any) =>
            m &&
            (m.sender === "user" || m.sender === "bot") &&
            typeof m.text === "string"
        ),
      }))
      .filter((s) => s.messages.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveChatSessions(scopeKey: string, sessions: SavedChatSession[]): void {
  if (typeof window === "undefined") return;
  try {
    const clean = sessions
      .filter((s) => s && s.id && s.messages.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    localStorage.setItem(getSessionsStorageKey(scopeKey), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors without breaking the active chat UI
  }
}

export function loadActiveSessionId(scopeKey: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(getActiveIdStorageKey(scopeKey));
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveActiveSessionId(scopeKey: string, sessionId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const key = getActiveIdStorageKey(scopeKey);
    if (sessionId && sessionId.trim()) {
      localStorage.setItem(key, sessionId.trim());
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function formatSessionTimestamp(ts: number): string {
  try {
    const d = new Date(ts);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const timePart = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    if (isSameDay) {
      return `Bugün • ${timePart}`;
    }
    const datePart = d.toLocaleDateString("tr-TR", {
      day: "2-digit",
      month: "short",
      ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
    });
    return `${datePart} • ${timePart}`;
  } catch {
    return "";
  }
}
