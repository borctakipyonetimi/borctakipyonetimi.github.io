import React, { useState, useRef, useEffect } from "react";
import { 
  Send, 
  User, 
  Sparkles, 
  Brain, 
  Target, 
  MessageSquareCode, 
  Settings, 
  TrendingUp, 
  Copy, 
  CheckCheck, 
  X, 
  Zap, 
  ArrowRight,
  TrendingDown,
  Crown,
  Key,
  Eye,
  EyeOff,
  History,
  MessageSquare,
  MessageSquarePlus,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import appLogo from "../assets/logo.png";
import { Debt, Income, Expense, InstallmentDebt, FinancialStats } from "../types";
import { getApiUrl, isCapacitorOrStaticLocalOrigin } from "../utils/api";
import { t, tKey } from "../utils/translations";
import { getLanguageLocale, getLocalizedMonthNames, normalizeLanguage } from "../utils/i18nFormat";
import { parseDateParts } from "../utils/dateUtils";
import { useCurrency } from "../utils/CurrencyContext";
import { useAuth } from "../context/AuthContext";
import { buildCompactFinancialContext } from "../utils/aiContextBuilder";
import { callDirectGeminiAssistant, DirectChatError } from "../utils/directAssistantChat";
import {
  SavedChatSession,
  createSessionId,
  deriveSessionTitle,
  formatSessionTimestamp,
  loadActiveSessionId,
  loadChatSessions,
  saveActiveSessionId,
  saveChatSessions,
} from "../utils/aiChatHistory";
import { 
  getTemporaryPassTimeRemaining,
  getTemporaryPassDaysRemaining
} from "../utils/rewardedAdService";
import {
  GEMINI_KEY_UPDATED_EVENT,
  clearGeminiApiKey,
  getBuildGeminiApiKey,
  getStoredGeminiApiKey,
  hasAnyGeminiApiKey,
  hydrateGeminiApiKeyFromDurableStorage,
  isValidGeminiApiKeyValue,
  saveGeminiApiKey
} from "../utils/geminiKeyStorage";

interface ChatSource {
  url: string;
  title?: string;
}

interface ChatMessage {
  sender: "user" | "bot";
  text: string;
  timestamp?: string;
  isError?: boolean;
  errorCode?: string;
  sources?: ChatSource[];
}

interface AIChatProps {
  debts: Debt[];
  incomes: Income[];
  expenses: Expense[];
  installmentDebts: InstallmentDebt[];
  stats: FinancialStats;
  selectedMonth?: number | null;
  selectedYear?: number | null;
  expenseCategories?: { id: number; name: string; color?: string }[];
  language?: "tr" | "en";
  currentUser?: string | null;
  onTriggerToast?: (msg: string) => void;
  isPremium?: boolean;
  isTrialActive?: boolean;
  trialDaysRemaining?: number;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

const TURKISH_MONTHS = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
];

// Helper to highlight words between ** and money/percentage patterns
const renderFormattedSpan = (text: string) => {
  const parts = text.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, i) => {
    if (i % 2 === 1) {
      return (
        <strong 
          key={i} 
          className="font-bold text-slate-900 dark:text-emerald-50 bg-emerald-100/75 dark:bg-emerald-500/20 px-1.5 py-0.5 rounded-md text-[11px] sm:text-xs tracking-tight"
        >
          {part}
        </strong>
      );
    }
    
    // Highlight currency and percentages inside normal text
    const moneyParts = part.split(/(₺\s?[\d\.,]+|\$\s?[\d\.,]+|€\s?[\d\.,]+|%\s?[\d\.,]+)/g);
    if (moneyParts.length > 1) {
      return (
        <React.Fragment key={i}>
          {moneyParts.map((mp, j) => {
            if (/^(₺|\$|€|%)/.test(mp.trim())) {
              return (
                <span 
                  key={j} 
                  className="font-bold text-emerald-700 dark:text-emerald-300 font-mono text-[11px] sm:text-xs"
                >
                  {mp}
                </span>
              );
            }
            return mp;
          })}
        </React.Fragment>
      );
    }
    
    return part;
  });
};

// FormattedText component designed specifically for mobile vertical layout and high contrast in both Light & Dark modes
const FormattedText: React.FC<{ text: string }> = ({ text }) => {
  const rawLines = text.split("\n");
  
  // Group table rows together if markdown table exists
  const blocks: Array<{ type: "table" | "line"; content: string | string[] }> = [];
  let currentTable: string[] = [];

  rawLines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      currentTable.push(trimmed);
    } else {
      if (currentTable.length > 0) {
        blocks.push({ type: "table", content: [...currentTable] });
        currentTable = [];
      }
      blocks.push({ type: "line", content: line });
    }
  });

  if (currentTable.length > 0) {
    blocks.push({ type: "table", content: [...currentTable] });
  }

  return (
    <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed font-sans text-slate-900 dark:text-slate-100">
      {blocks.map((block, bIdx) => {
        if (block.type === "table") {
          const tableLines = block.content as string[];
          if (tableLines.length < 2) return null;
          
          // Parse header and rows (skipping delimiter line like | :--- |)
          const rows = tableLines.map(row => 
            row.split("|")
              .map(c => c.trim())
              .filter((c, idx, arr) => idx > 0 && idx < arr.length - 1)
          );
          
          const headerRow = rows[0];
          const dataRows = rows.slice(1).filter(r => !r.every(c => /^:?-+:?$/.test(c)));

          return (
            <div key={bIdx} className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-emerald-500/25 shadow-xs">
              <table className="w-full text-left text-[11px] sm:text-xs border-collapse">
                <thead>
                  <tr className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-200 font-bold border-b border-emerald-100 dark:border-emerald-500/20">
                    {headerRow.map((h, hIdx) => (
                      <th key={hIdx} className="p-2 sm:p-2.5 whitespace-nowrap">
                        {renderFormattedSpan(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-emerald-500/15 bg-white dark:bg-[#061510]">
                  {dataRows.map((r, rIdx) => (
                    <tr key={rIdx} className="hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10 transition">
                      {r.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2 sm:p-2.5 whitespace-nowrap text-slate-900 dark:text-slate-200 font-medium">
                          {renderFormattedSpan(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const line = block.content as string;
        const trimmed = line.trim();
        
        if (!trimmed) {
          return <div key={bIdx} className="h-1" />;
        }

        // Section Headers (### or emojis like 📊, 🚀, 💡, 🎯, 💰, 📌, ⚠️, 🟢, ⚡, 💵, 💸, 📈, 📉, 🔍, 🏆)
        if (
          trimmed.startsWith("###") ||
          trimmed.startsWith("##") ||
          trimmed.startsWith("#") ||
          /^(📊|🚀|💡|🎯|💰|📌|⚠️|🟢|⚡|💵|💸|📈|📉|🔍|🏆|🚨|⚖️|✨)/.test(trimmed)
        ) {
          const cleanText = trimmed.replace(/^#{1,4}\s*/, "");
          return (
            <div 
              key={bIdx} 
              className="mt-3.5 mb-1.5 p-2 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-transparent dark:from-emerald-500/15 dark:via-teal-500/10 dark:to-transparent rounded-lg border-l-3.5 border-emerald-600 dark:border-emerald-400 font-bold text-slate-950 dark:text-emerald-50 flex items-center gap-1.5 text-xs sm:text-sm tracking-tight shadow-2xs"
            >
              <span>{renderFormattedSpan(cleanText)}</span>
            </div>
          );
        }

        // Numbered Step Items (e.g. 1. Adım, 1️⃣, 2., 3.) - Vertically aligned step card
        const numMatch = trimmed.match(/^(\d+[\.\)]|\d+️⃣)\s*(.*)/);
        if (numMatch) {
          const stepNumber = numMatch[1].replace(/[\.\)️⃣]/g, "").trim();
          const stepContent = numMatch[2];
          return (
            <div 
              key={bIdx} 
              className="flex items-start gap-2.5 p-2.5 rounded-xl bg-emerald-50/60 dark:bg-[#061510] border border-emerald-100 dark:border-emerald-500/20 my-1.5 transition hover:border-emerald-300 dark:hover:border-emerald-500/35 shadow-2xs"
            >
              <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                {stepNumber}
              </div>
              <div className="flex-1 text-slate-900 dark:text-slate-100 font-medium">
                {renderFormattedSpan(stepContent)}
              </div>
            </div>
          );
        }

        // Bullet Points (•, -, *) - Distinct indented item with bullet dot
        if (trimmed.startsWith("•") || trimmed.startsWith("-") || trimmed.startsWith("*")) {
          const cleanText = trimmed.replace(/^[•\-\*]\s*/, "");
          return (
            <div key={bIdx} className="flex items-start gap-2 pl-1 sm:pl-2 py-0.5 text-slate-900 dark:text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 mt-2 shrink-0" />
              <div className="flex-1 leading-relaxed font-normal">{renderFormattedSpan(cleanText)}</div>
            </div>
          );
        }

        // Default Paragraph
        return (
          <p key={bIdx} className="text-slate-900 dark:text-slate-200 leading-relaxed font-normal">
            {renderFormattedSpan(line)}
          </p>
        );
      })}
    </div>
  );
};

export const AIChat: React.FC<AIChatProps> = ({
  debts,
  incomes,
  expenses,
  installmentDebts,
  stats,
  selectedMonth = new Date().getMonth(),
  selectedYear = new Date().getFullYear(),
  expenseCategories = [],
  language = "tr",
  currentUser,
  onTriggerToast,
  isPremium,
  isTrialActive: isTrialActiveProp,
  trialDaysRemaining: trialDaysRemainingProp,
  initialPrompt,
  onConsumeInitialPrompt,
}) => {
  const auth = useAuth();
  const activeLang = normalizeLanguage(language || "tr");
  const isEn = activeLang === "en";
  const activeLocale = getLanguageLocale(activeLang);
  const tr = (key: Parameters<typeof tKey>[0], params?: Record<string, string | number>) =>
    tKey(key, activeLang, params);
  const translate = (txt: string) => t(txt, activeLang);
  
  const { rates, rateDetails, lastUpdated: ratesLastUpdated } = useCurrency();

  // Toast notification helper that avoids intrusive browser window.alert
  const [chatToast, setChatToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    if (onTriggerToast) {
      onTriggerToast(msg);
    } else {
      setChatToast(msg);
      setTimeout(() => setChatToast(null), 3500);
    }
  };

  // Contacts and Contact Transactions from LocalStorage
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactTxs, setContactTxs] = useState<any[]>([]);

  useEffect(() => {
    const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
    const savedC = localStorage.getItem(`${spaceKey}_contacts_directory`);
    const savedT = localStorage.getItem(`${spaceKey}_contacts_transactions`);
    if (savedC) {
      try {
        setContacts(JSON.parse(savedC));
      } catch (e) {
        console.error("Error parsing contacts directory in AIChat:", e);
      }
    } else {
      setContacts([]);
    }
    if (savedT) {
      try {
        setContactTxs(JSON.parse(savedT));
      } catch (e) {
        console.error("Error parsing contact transactions in AIChat:", e);
      }
    } else {
      setContactTxs([]);
    }
  }, [currentUser]);

  const activeAccountHint = {
    uid: auth.user?.uid,
    email: currentUser || auth.currentUser
  };
  const accountScopeKey = activeAccountHint.uid || activeAccountHint.email || "guest";
  const accountScopeKeyRef = useRef<string>(accountScopeKey);
  const prevAccountScopeRef = useRef<string>(accountScopeKey);

  const [sessions, setSessions] = useState<SavedChatSession[]>(() =>
    loadChatSessions(accountScopeKey)
  );
  const sessionsRef = useRef<SavedChatSession[]>(sessions);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const initialSessions = loadChatSessions(accountScopeKey);
    const savedId = loadActiveSessionId(accountScopeKey);
    if (savedId === "__NEW__") return null;
    if (savedId && initialSessions.some((s) => s.id === savedId)) return savedId;
    return initialSessions[0]?.id ?? null;
  });
  const activeSessionIdRef = useRef<string | null>(activeSessionId);

  const [activePanel, setActivePanel] = useState<"chat" | "history">("chat");
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const messages: ChatMessage[] = activeSessionId
    ? sessions.find((s) => s.id === activeSessionId)?.messages ?? []
    : [];
  const messagesRef = useRef<ChatMessage[]>(messages);

  useEffect(() => {
    accountScopeKeyRef.current = accountScopeKey;
  }, [accountScopeKey]);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const commitSessions = (
    targetScope: string,
    updater: (prev: SavedChatSession[]) => SavedChatSession[]
  ) => {
    setSessions((prev) => {
      const next = updater(prev)
        .filter((s) => s && s.id && s.messages.length > 0)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      if (accountScopeKeyRef.current === targetScope) {
        sessionsRef.current = next;
      }
      saveChatSessions(targetScope, next);
      return next;
    });
  };

  const selectActiveSession = (nextId: string | null, targetScope: string = accountScopeKeyRef.current) => {
    setActiveSessionId(nextId);
    activeSessionIdRef.current = nextId;
    saveActiveSessionId(targetScope, nextId ?? "__NEW__");
  };

  // Switch saved conversation history cleanly when changing accounts (never wipes saved chats)
  useEffect(() => {
    if (prevAccountScopeRef.current !== accountScopeKey) {
      prevAccountScopeRef.current = accountScopeKey;
      accountScopeKeyRef.current = accountScopeKey;
      const loaded = loadChatSessions(accountScopeKey);
      const savedId = loadActiveSessionId(accountScopeKey);
      const resolvedId =
        savedId === "__NEW__"
          ? null
          : savedId && loaded.some((s) => s.id === savedId)
            ? savedId
            : loaded[0]?.id ?? null;
      setSessions(loaded);
      sessionsRef.current = loaded;
      setActiveSessionId(resolvedId);
      activeSessionIdRef.current = resolvedId;
      setActivePanel("chat");
      setConfirmDeleteSessionId(null);
      setConfirmClearAll(false);
    }
  }, [accountScopeKey]);

  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);
  const blurTimerRef = useRef<number | null>(null);
  const [hasRawInput, setHasRawInput] = useState(false);
  const [canSend, setCanSend] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 768 || window.innerHeight < 560;
  });
  const [keyboardBottomOffset, setKeyboardBottomOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredGeminiApiKey(activeAccountHint));
  const [showApiKeyField, setShowApiKeyField] = useState(false);
  const [showApiKeyValue, setShowApiKeyValue] = useState(false);
  const [isApiKeySaved, setIsApiKeySaved] = useState(() => Boolean(getStoredGeminiApiKey(activeAccountHint)));
  const [hasAnyApiKey, setHasAnyApiKey] = useState(() => hasAnyGeminiApiKey(activeAccountHint));
  const apiKeySettingsRef = useRef<HTMLDivElement>(null);
  const chatTopRef = useRef<HTMLDivElement>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [effectiveIsPremium, setEffectiveIsPremium] = useState<boolean>(() => {
    if (typeof isPremium === "boolean") return isPremium && Boolean(auth?.isPremium ?? true);
    if (typeof window !== "undefined") {
      const isGuestFlag = localStorage.getItem("is_guest") === "true";
      const pSource = localStorage.getItem("premium_source");
      return !isGuestFlag && pSource !== "trial" && localStorage.getItem("is_premium") === "true";
    }
    return false;
  });
  const [passRemaining, setPassRemaining] = useState<string | null>(null);
  const [passDaysRemaining, setPassDaysRemaining] = useState<number>(0);

  const effectiveTrialDays =
    typeof trialDaysRemainingProp === "number" ? trialDaysRemainingProp : auth.trialDaysRemaining;
  const effectiveTrialActive = Boolean(
    !effectiveIsPremium &&
      (typeof isTrialActiveProp === "boolean" ? isTrialActiveProp : auth.isTrialActive) &&
      effectiveTrialDays > 0
  );

  useEffect(() => {
    const accountScope = {
      uid: auth.user?.uid,
      email: currentUser || auth.currentUser
    };
    const syncKeyState = () => {
      const stored = getStoredGeminiApiKey(accountScope);
      setApiKeyInput(stored);
      setIsApiKeySaved(Boolean(stored));
      setHasAnyApiKey(hasAnyGeminiApiKey(accountScope));
    };
    syncKeyState();
    hydrateGeminiApiKeyFromDurableStorage(accountScope).then(() => {
      syncKeyState();
    }).catch(() => {});
    window.addEventListener(GEMINI_KEY_UPDATED_EVENT, syncKeyState);
    window.addEventListener("auth_state_changed", syncKeyState);
    return () => {
      window.removeEventListener(GEMINI_KEY_UPDATED_EVENT, syncKeyState);
      window.removeEventListener("auth_state_changed", syncKeyState);
    };
  }, [currentUser, auth.user?.uid, auth.currentUser]);

  useEffect(() => {
    const isPaidFromAuth = Boolean(auth.isPremium);
    if (typeof isPremium === "boolean") {
      setEffectiveIsPremium(isPremium && isPaidFromAuth);
    } else {
      setEffectiveIsPremium(isPaidFromAuth);
    }
  }, [isPremium, auth.isPremium]);

  useEffect(() => {
    const updatePass = () => {
      const isGuestFlag = localStorage.getItem("is_guest") === "true";
      const pSource = localStorage.getItem("premium_source");
      const storedPaidPremium =
        !isGuestFlag && pSource !== "trial" && localStorage.getItem("is_premium") === "true";
      const paidFlag =
        typeof isPremium === "boolean"
          ? isPremium && (auth.isPremium || storedPaidPremium)
          : auth.isPremium || storedPaidPremium;

      setEffectiveIsPremium(paidFlag);

      if (paidFlag || effectiveTrialActive) {
        setPassRemaining(null);
        setPassDaysRemaining(0);
      } else {
        setPassRemaining(getTemporaryPassTimeRemaining("ai"));
        setPassDaysRemaining(getTemporaryPassDaysRemaining("ai"));
      }
    };
    updatePass();
    window.addEventListener("rewarded_pass_updated", updatePass);
    window.addEventListener("storage", updatePass);
    window.addEventListener("premium_status_changed", updatePass);
    window.addEventListener("auth_state_changed", updatePass);
    return () => {
      window.removeEventListener("rewarded_pass_updated", updatePass);
      window.removeEventListener("storage", updatePass);
      window.removeEventListener("premium_status_changed", updatePass);
      window.removeEventListener("auth_state_changed", updatePass);
    };
  }, [isPremium, auth.isPremium, effectiveTrialActive]);
  
  // Custom scroll refs to target ONLY the scrollable chat container
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = (behavior: "smooth" | "auto" = "smooth") => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior,
      });
    }
  };

  const syncInputFlags = () => {
    const raw = inputRef.current?.value ?? "";
    const nextHasRaw = raw.length > 0;
    const nextCanSend = raw.trim().length > 0;
    setHasRawInput((prev) => (prev === nextHasRaw ? prev : nextHasRaw));
    setCanSend((prev) => (prev === nextCanSend ? prev : nextCanSend));
  };

  const clearInputField = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    isComposingRef.current = false;
    setHasRawInput(false);
    setCanSend(false);
  };

  const isComposerFloating = activePanel === "chat" && isInputFocused && isCompactViewport && !loading;

  useEffect(() => {
    const updateViewportMetrics = () => {
      if (typeof window === "undefined") return;
      const vv = window.visualViewport;
      const compact = window.innerWidth < 768 || window.innerHeight < 560 || (vv ? vv.height < 560 : false);
      setIsCompactViewport((prev) => (prev === compact ? prev : compact));
      if (vv) {
        const occludedBottom = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
        const nextOffset = occludedBottom > 40 ? occludedBottom : 0;
        setKeyboardBottomOffset((prev) => (prev === nextOffset ? prev : nextOffset));
      } else {
        setKeyboardBottomOffset(0);
      }
    };

    updateViewportMetrics();
    window.addEventListener("resize", updateViewportMetrics);
    window.visualViewport?.addEventListener("resize", updateViewportMetrics);
    window.visualViewport?.addEventListener("scroll", updateViewportMetrics);
    return () => {
      window.removeEventListener("resize", updateViewportMetrics);
      window.visualViewport?.removeEventListener("resize", updateViewportMetrics);
      window.visualViewport?.removeEventListener("scroll", updateViewportMetrics);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isComposerFloating) {
      document.documentElement.setAttribute("data-ai-chat-keyboard", "true");
      const timer = window.setTimeout(() => {
        scrollToBottom("auto");
      }, 120);
      return () => window.clearTimeout(timer);
    } else {
      document.documentElement.removeAttribute("data-ai-chat-keyboard");
    }
  }, [isComposerFloating]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      if (typeof document !== "undefined") {
        document.documentElement.removeAttribute("data-ai-chat-keyboard");
      }
    };
  }, []);

  const handleComposerFocus = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    setIsInputFocused(true);
    if (typeof window !== "undefined") {
      const compact = window.innerWidth < 768 || window.innerHeight < 560;
      setIsCompactViewport(compact);
      if (compact) {
        window.setTimeout(() => {
          scrollToBottom("auto");
        }, 180);
      }
    }
  };

  const handleComposerBlur = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
    }
    blurTimerRef.current = window.setTimeout(() => {
      if (document.activeElement !== inputRef.current) {
        setIsInputFocused(false);
      }
      blurTimerRef.current = null;
    }, 120);
  };

  useEffect(() => {
    if (messages.length > 0 || loading) {
      const t = setTimeout(() => scrollToBottom("smooth"), 80);
      return () => clearTimeout(t);
    }
  }, [messages, loading]);

  const handleCopyMessage = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const openApiKeySettings = () => {
    setShowApiKeyField(true);
    setTimeout(() => {
      apiKeySettingsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const appendMessageToSession = (
    targetScope: string,
    targetSessionId: string,
    msg: ChatMessage,
    firstMessageTitle?: string
  ) => {
    const now = Date.now();
    commitSessions(targetScope, (prev) => {
      const idx = prev.findIndex((s) => s.id === targetSessionId);
      if (idx === -1) {
        return [
          {
            id: targetSessionId,
            title: deriveSessionTitle(firstMessageTitle || msg.text),
            createdAt: now,
            updatedAt: now,
            messages: [msg],
          },
          ...prev,
        ];
      }
      const next = [...prev];
      const existing = next[idx];
      next[idx] = {
        ...existing,
        updatedAt: now,
        messages: [...existing.messages, msg],
      };
      return next;
    });
  };

  const handleStartNewConversation = () => {
    setConfirmDeleteSessionId(null);
    setConfirmClearAll(false);
    setActivePanel("chat");
    selectActiveSession(null);
    clearInputField();
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  };

  const handleOpenSession = (sessionId: string) => {
    setConfirmDeleteSessionId(null);
    setConfirmClearAll(false);
    selectActiveSession(sessionId);
    setActivePanel("chat");
    window.setTimeout(() => scrollToBottom("auto"), 60);
  };

  const handleDeleteSession = (sessionId: string) => {
    const targetScope = accountScopeKeyRef.current;
    const remaining = sessionsRef.current.filter((s) => s.id !== sessionId);
    commitSessions(targetScope, (prev) => prev.filter((s) => s.id !== sessionId));
    setConfirmDeleteSessionId(null);
    if (activeSessionIdRef.current === sessionId) {
      selectActiveSession(remaining[0]?.id ?? null, targetScope);
    }
    notify(isEn ? "Conversation deleted." : "Konuşma silindi.");
  };

  const handleDeleteAllSessions = () => {
    const targetScope = accountScopeKeyRef.current;
    commitSessions(targetScope, () => []);
    selectActiveSession(null, targetScope);
    setConfirmClearAll(false);
    setConfirmDeleteSessionId(null);
    notify(isEn ? "All conversations deleted." : "Tüm konuşmalar silindi.");
  };

  const handleSend = async (customText?: string, displayText?: string) => {
    const rawFromInput = inputRef.current?.value ?? "";
    const question = (customText ?? rawFromInput).trim();
    if (!question || loading) return;

    const targetScope = accountScopeKeyRef.current;
    let targetSessionId = activeSessionIdRef.current;
    const priorMessages = targetSessionId
      ? sessionsRef.current.find((s) => s.id === targetSessionId)?.messages ?? []
      : [];

    const timeStr = new Date().toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });
    const bubbleText = (displayText ?? question).trim();
    const priorHistory = priorMessages
      .filter((m) => !m.isError && m.text.trim().length > 0)
      .slice(-16)
      .map((m) => ({ sender: m.sender, text: m.text }));

    if (!targetSessionId) {
      targetSessionId = createSessionId();
      selectActiveSession(targetSessionId, targetScope);
    }

    setActivePanel("chat");
    setConfirmDeleteSessionId(null);
    setConfirmClearAll(false);

    const newMsg: ChatMessage = { sender: "user", text: bubbleText, timestamp: timeStr };
    appendMessageToSession(targetScope, targetSessionId, newMsg, bubbleText);
    clearInputField();
    setIsInputFocused(false);
    inputRef.current?.blur();
    setLoading(true);

    let userApiKey = getStoredGeminiApiKey(activeAccountHint) || "";
    if (isValidGeminiApiKeyValue(apiKeyInput) && apiKeyInput.trim() !== userApiKey) {
      userApiKey = saveGeminiApiKey(apiKeyInput, { accountHint: activeAccountHint });
    }
    const directApiKey = userApiKey || getBuildGeminiApiKey() || "";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const compactContext = buildCompactFinancialContext({
      debts,
      incomes,
      expenses,
      installmentDebts,
      stats,
      expenseCategories,
      contacts,
      contactTransactions: contactTxs,
      selectedMonth,
      selectedYear,
      rates,
      rateDetails,
      lastUpdated: ratesLastUpdated,
    });

    const runDirectFallback = async () => {
      const result = await callDirectGeminiAssistant({
        apiKey: directApiKey,
        message: question,
        compactContext,
        chatHistory: priorHistory,
        language: activeLang,
        signal: controller.signal,
      });
      const botTime = new Date().toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });
      const botReplyMsg: ChatMessage = {
        sender: "bot",
        text: result.reply,
        timestamp: botTime,
      };
      appendMessageToSession(targetScope, targetSessionId!, botReplyMsg);
    };

    const pushDirectError = (err: unknown) => {
      const botTime = new Date().toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });
      if (err instanceof DirectChatError) {
        const errorMsg: ChatMessage = {
          sender: "bot",
          text: err.message,
          timestamp: botTime,
          isError: true,
          errorCode: err.code,
        };
        appendMessageToSession(targetScope, targetSessionId!, errorMsg);
        return;
      }
      const isAbort = (err as any)?.name === "AbortError";
      const errorMsg: ChatMessage = {
        sender: "bot",
        text: isAbort ? tr("ai_err_timeout") : tr("ai_err_network"),
        timestamp: botTime,
        isError: true,
        errorCode: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      };
      appendMessageToSession(targetScope, targetSessionId!, errorMsg);
    };

    const chatEndpoint = getApiUrl("/api/chat");
    const isStaticOrApkWithoutBackend =
      isCapacitorOrStaticLocalOrigin() && !/^https?:\/\//i.test(chatEndpoint);

    try {
      // APK / static WebView bundles have no local Express /api/chat server; call Gemini directly with user's key
      if (isStaticOrApkWithoutBackend) {
        await runDirectFallback();
        clearTimeout(timeoutId);
        return;
      }

      const response = await fetch(chatEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: question,
          language: activeLang,
          context: {
            compact: compactContext,
            selectedMonth,
            selectedYear,
            rates,
            lastUpdated: ratesLastUpdated,
          },
          chatHistory: priorHistory,
          userApiKey: directApiKey,
        }),
      });

      const rawText = await response.text();
      let data: any = null;
      let isValidJson = false;
      try {
        data = rawText ? JSON.parse(rawText) : null;
        isValidJson = Boolean(data && typeof data === "object");
      } catch {
        isValidJson = false;
      }

      // If /api/chat returned non-JSON (e.g. HTML 404/index.html on static host) and user has a key, fall back directly
      if (!isValidJson) {
        if (directApiKey) {
          await runDirectFallback();
          clearTimeout(timeoutId);
          return;
        }
        clearTimeout(timeoutId);
        const botTime = new Date().toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });
        const errorMsg: ChatMessage = {
          sender: "bot",
          text: tr("ai_err_missing_key"),
          timestamp: botTime,
          isError: true,
          errorCode: "MISSING_API_KEY",
        };
        appendMessageToSession(targetScope, targetSessionId!, errorMsg);
        return;
      }

      clearTimeout(timeoutId);

      const botTime = new Date().toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });

      if (!response.ok || !data?.reply) {
        const errorText =
          typeof data?.error === "string" && data.error.trim()
            ? data.error.trim()
            : tr("ai_err_generic");
        const errorMsg: ChatMessage = {
          sender: "bot",
          text: errorText,
          timestamp: botTime,
          isError: true,
          errorCode: typeof data?.errorCode === "string" ? data.errorCode : undefined,
        };
        appendMessageToSession(targetScope, targetSessionId!, errorMsg);
        return;
      }

      const botReplyMsg: ChatMessage = {
        sender: "bot",
        text: data.reply,
        timestamp: botTime,
        sources: Array.isArray(data.sources) ? data.sources : undefined,
      };
      appendMessageToSession(targetScope, targetSessionId!, botReplyMsg);
    } catch (err: any) {
      if (err instanceof DirectChatError) {
        clearTimeout(timeoutId);
        pushDirectError(err);
        return;
      }

      const isAbort = err?.name === "AbortError";
      // On backend network failure (not manual timeout), fall back to direct Gemini if user has an API key
      if (!isAbort && !isStaticOrApkWithoutBackend && directApiKey) {
        try {
          await runDirectFallback();
          clearTimeout(timeoutId);
          return;
        } catch (directErr) {
          clearTimeout(timeoutId);
          pushDirectError(directErr);
          return;
        }
      }

      clearTimeout(timeoutId);
      pushDirectError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickQuestion = (qn: string) => {
    handleSend(qn);
  };

  useEffect(() => {
    if (!initialPrompt || !initialPrompt.trim() || loading) return;
    const promptToSend = initialPrompt;
    onConsumeInitialPrompt?.();
    chatTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    }, 200);
    handleSend(promptToSend);
  }, [initialPrompt, loading]);

  const handleGenerateMonthlyReport = () => {
    const mNum = selectedMonth !== null && selectedMonth !== undefined ? selectedMonth : new Date().getMonth();
    const yNum = selectedYear !== null && selectedYear !== undefined ? selectedYear : new Date().getFullYear();
    const monthName = TURKISH_MONTHS[mNum] || "Mevcut Ay";

    const monthlyExpenses = expenses.filter((e) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(e.date);
      if (!parts) return true;
      return parts.month === mNum && parts.year === yNum;
    });

    const monthlyIncomes = incomes.filter((i) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(i.date);
      if (!parts) return true;
      if (i.isRecurring !== false) {
        const selectedTime = yNum * 12 + mNum;
        const incomeTime = parts.year * 12 + parts.month;
        return selectedTime >= incomeTime;
      } else {
        return parts.month === mNum && parts.year === yNum;
      }
    });

    const categoryMap: { [key: number]: number } = {};
    monthlyExpenses.forEach((e) => {
      categoryMap[e.categoryId] = (categoryMap[e.categoryId] || 0) + e.amount;
    });

    let categoryDetailsStr = "";
    const availableCategories = expenseCategories && expenseCategories.length > 0 ? expenseCategories : [
      { id: 1, name: "Kira" },
      { id: 2, name: "Market" },
      { id: 3, name: "Ulaşım" },
      { id: 4, name: "Yeme İçme" },
      { id: 5, name: "Faturalar" }
    ];

    availableCategories.forEach((c) => {
      const amt = categoryMap[c.id] || 0;
      if (amt > 0) {
        categoryDetailsStr += `- ${c.name}: ₺${Math.round(amt).toLocaleString(activeLocale)}\n`;
      }
    });

    if (!categoryDetailsStr) {
      categoryDetailsStr = isEn
        ? "- No category-based expenses recorded for this month yet.\n"
        : "- Bu ay için henüz kategori bazlı bir harcama kaydedilmemiş.\n";
    }

    const calculatedMonthlyExpense = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
    const calculatedMonthlyIncome = monthlyIncomes.reduce((sum, i) => sum + i.amount, 0);

    const totalMonthlyExpense = stats?.totalExpense !== undefined ? stats.totalExpense : calculatedMonthlyExpense;
    const totalMonthlyIncome = stats?.totalIncome !== undefined ? stats.totalIncome : calculatedMonthlyIncome;
    const totalMonthlyNet = stats?.netIncome !== undefined ? stats.netIncome : (totalMonthlyIncome - totalMonthlyExpense);

    const thisMonthDebtDue = stats?.thisMonthKalanBorc ?? 0;
    const thisMonthDebtPaid = stats?.thisMonthPaidBorc ?? 0;
    const thisMonthDebtTotal = stats?.thisMonthTotalBorc ?? (thisMonthDebtDue + thisMonthDebtPaid);
    const overallRemainingDebt = stats?.remaining ?? 0;

    // --- TEKİLLEŞTİRİLMİŞ AKTİF BORÇLAR (Aynı borcu 2-3 kez tekrar yazmayı ve 0 TL ödenmişleri engeller) ---
    const activeDebtsMap = new Map<string, { name: string; category: string; totalAmount: number; totalPaid: number; remaining: number }>();
    let paidDebtsCount = 0;
    let paidDebtsTotal = 0;

    if (debts && debts.length > 0) {
      debts.forEach((d) => {
        const rem = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
        if (rem <= 0) {
          paidDebtsCount++;
          paidDebtsTotal += Number(d.paid) || Number(d.amount) || 0;
          return;
        }

        const normalizedName = d.name.trim().toLowerCase();
        if (!activeDebtsMap.has(normalizedName)) {
          activeDebtsMap.set(normalizedName, {
            name: d.name.trim(),
            category: d.category || "Genel",
            totalAmount: Number(d.amount) || 0,
            totalPaid: Number(d.paid) || 0,
            remaining: rem
          });
        } else {
          const item = activeDebtsMap.get(normalizedName)!;
          item.totalAmount += Number(d.amount) || 0;
          item.totalPaid += Number(d.paid) || 0;
          item.remaining += rem;
        }
      });
    }

    const sortedActiveDebts = Array.from(activeDebtsMap.values()).sort((a, b) => b.remaining - a.remaining);

    let debtsDetailsStr = "";
    if (sortedActiveDebts.length > 0) {
      sortedActiveDebts.forEach((d, idx) => {
        debtsDetailsStr += isEn
          ? `${idx + 1}. ${d.name} (${d.category}): Remaining ₺${Math.round(d.remaining).toLocaleString(activeLocale)} (Total: ₺${Math.round(d.totalAmount).toLocaleString(activeLocale)}, Paid: ₺${Math.round(d.totalPaid).toLocaleString(activeLocale)})\n`
          : `${idx + 1}. ${d.name} (${d.category}): Kalan ₺${Math.round(d.remaining).toLocaleString("tr-TR")} (Toplam: ₺${Math.round(d.totalAmount).toLocaleString("tr-TR")}, Ödenen: ₺${Math.round(d.totalPaid).toLocaleString("tr-TR")})\n`;
      });
    } else {
      debtsDetailsStr = isEn
        ? "- No active standard debts due at the moment.\n"
        : "- Şu an ödenecek aktif standart borç bulunmuyor.\n";
    }

    if (paidDebtsCount > 0) {
      debtsDetailsStr += isEn
        ? `• Paid-off Debts: ${paidDebtsCount} debt(s) completely settled (Total Paid: ₺${Math.round(paidDebtsTotal).toLocaleString(activeLocale)})\n`
        : `• Tamamen Kapatılmış/Ödenmiş Borçlar: ${paidDebtsCount} adet borç tamamen sıfırlandı (Toplam Kapatılan: ₺${Math.round(paidDebtsTotal).toLocaleString("tr-TR")})\n`;
    }

    // --- TEKİLLEŞTİRİLMİŞ TAKSİTLİ BORÇLAR ---
    const activeInstMap = new Map<string, { name: string; totalAmount: number; perInst: number; remCount: number; remAmount: number; totalCount: number }>();
    let paidInstCount = 0;

    if (installmentDebts && installmentDebts.length > 0) {
      installmentDebts.forEach((inst) => {
        const total = Number(inst.totalAmount) || 0;
        const count = Number(inst.installmentCount) || 1;
        const paidCount = Number(inst.paidInstallmentCount) || 0;
        const perInst = total / count;
        const remCount = Math.max(0, count - paidCount);
        const remAmount = Math.max(0, total - (paidCount * perInst));

        if (remCount <= 0 || remAmount <= 0) {
          paidInstCount++;
          return;
        }

        const normalizedName = inst.name.trim().toLowerCase();
        if (!activeInstMap.has(normalizedName)) {
          activeInstMap.set(normalizedName, {
            name: inst.name.trim(),
            totalAmount: total,
            perInst,
            remCount,
            remAmount,
            totalCount: count
          });
        } else {
          const item = activeInstMap.get(normalizedName)!;
          item.totalAmount += total;
          item.remAmount += remAmount;
          item.remCount = Math.max(item.remCount, remCount);
        }
      });
    }

    let installmentDetailsStr = "";
    const sortedActiveInsts = Array.from(activeInstMap.values()).sort((a, b) => b.remAmount - a.remAmount);
    if (sortedActiveInsts.length > 0) {
      sortedActiveInsts.forEach((inst, idx) => {
        installmentDetailsStr += isEn
          ? `${idx + 1}. ${inst.name}: Monthly Installment ₺${Math.round(inst.perInst).toLocaleString(activeLocale)} (${inst.remCount}/${inst.totalCount} months left, Total Remaining: ₺${Math.round(inst.remAmount).toLocaleString(activeLocale)})\n`
          : `${idx + 1}. ${inst.name}: Aylık Taksit ₺${Math.round(inst.perInst).toLocaleString("tr-TR")} (${inst.remCount}/${inst.totalCount} ay taksit kaldı, Toplam Kalan: ₺${Math.round(inst.remAmount).toLocaleString("tr-TR")})\n`;
      });
    } else {
      installmentDetailsStr = isEn
        ? "- No active installment debt plans recorded.\n"
        : "- Kayıtlı aktif taksitli borç planı bulunmuyor.\n";
    }

    if (paidInstCount > 0) {
      installmentDetailsStr += isEn
        ? `• Paid-off Installments: ${paidInstCount} installment plan(s) completely paid off.\n`
        : `• Tamamen Kapatılmış Taksitler: ${paidInstCount} adet taksitli borç tamamen ödendi.\n`;
    }

    const localizedMonthName = getLocalizedMonthNames(activeLang)[Math.max(0, Math.min(11, mNum))] || monthName;
    const prompt = isEn
      ? `Please generate my '${localizedMonthName} ${yNum} Monthly Financial Analysis Report' in English.
CRITICAL RULES:
1. LIST EVERY SINGLE DEBT & INSTALLMENT: Include every standard debt and installment plan individually. Never group items under 'other debts' or hide any item.
2. INSTALLMENTS SECTION: Add heading '### 🗓️ Active Installment Plans' with monthly payment, remaining installments, and total remaining.
3. STANDARD DEBTS SECTION: Add heading '### 💳 Active Standard Debts' with remaining balance for each item.
4. Analyze income vs. expenses vs. debt balance and give actionable savings tips.
5. Prioritize debts using Snowball or Avalanche method.
6. Keep formatting clean and mobile-friendly with clear headings and bullet points.

Monthly Snapshot (${localizedMonthName} ${yNum}):
- Total Monthly Income: ₺${Math.round(totalMonthlyIncome).toLocaleString(activeLocale)}
- Total Monthly Expense: ₺${Math.round(totalMonthlyExpense).toLocaleString(activeLocale)}
- Net Balance: ₺${Math.round(totalMonthlyNet).toLocaleString(activeLocale)} (${totalMonthlyNet >= 0 ? "Surplus" : "Deficit"})
- Debt Due Remaining This Month: ₺${Math.round(thisMonthDebtDue).toLocaleString(activeLocale)}
- Debt Paid This Month: ₺${Math.round(thisMonthDebtPaid).toLocaleString(activeLocale)}
- Total Debt Load This Month: ₺${Math.round(thisMonthDebtTotal).toLocaleString(activeLocale)}
- Overall Remaining Debt Portfolio: ₺${Math.round(overallRemainingDebt).toLocaleString(activeLocale)}

Spending by Category:
${categoryDetailsStr}

Active Standard Debts:
${debtsDetailsStr}

Active Installment Plans:
${installmentDetailsStr}`
      : `Lütfen benim için '${monthName} ${yNum} Aylık Finansal Analiz Raporu' oluştur.
KRİTİK VE KESİN KURALLAR:
1. TÜM BORÇLARI VE TAKSİTLERİ EKSİKSİZ TEK TEK SIRALA: Aşağıda verilen tüm standart borçları ve tüm taksitli borçları TEK TEK ayrı maddeler halinde döküm olarak listele. Asla 'Diğer borçlar', 've benzeri' adı altında gruplama yapma, hiçbir borcu gizleme!
2. TAKSİTLİ BORÇLAR BÖLÜMÜ: Raporda mutlaka '### 🗓️ Aktif Taksitli Borçlar ve Aylık Ödeme Planı' başlığı aç ve tüm taksitli borçları aylık taksiti, kalan taksit sayısı ve toplam kalan borcuyla tek tek listele.
3. STANDART BORÇLAR BÖLÜMÜ: '### 💳 Aktif Kalan Standart Borçlar' başlığı altında tüm standart borçları kalan tutarlarıyla tek tek listele.
4. Gelir, gider ve borç dengesini analiz et, tasarruf önerilerini net maddelerle sun.
5. Borçları Kartopu veya Çığ yöntemine göre önceliklendir.
6. Raporu mobil ekranda son derece ferah ve düzenli okunacak şekilde başlıklar ve maddelerle sun.

Aylık Finansal Durum Özetim (${monthName} ${yNum}):
- Toplam Aylık Gelir: ₺${Math.round(totalMonthlyIncome).toLocaleString("tr-TR")}
- Toplam Aylık Gider: ₺${Math.round(totalMonthlyExpense).toLocaleString("tr-TR")}
- Kalan Net Bakiye: ₺${Math.round(totalMonthlyNet).toLocaleString("tr-TR")} (${totalMonthlyNet >= 0 ? "Bütçe Fazla Veriyor" : "Bütçe Açık Veriyor"})
- Bu Ay Vadesi Gelen Kalan Borç: ₺${Math.round(thisMonthDebtDue).toLocaleString("tr-TR")}
- Bu Ay Ödenen Borç Tutarı: ₺${Math.round(thisMonthDebtPaid).toLocaleString("tr-TR")}
- Bu Ay Toplam Borç Yükü: ₺${Math.round(thisMonthDebtTotal).toLocaleString("tr-TR")}
- Genel Toplam Kalan Borç Portföyü: ₺${Math.round(overallRemainingDebt).toLocaleString("tr-TR")}

Kategori Bazlı Harcamalar:
${categoryDetailsStr}

Aktif Kalan Standart Borçlarım (Yalnızca ödenmesi gerekenler):
${debtsDetailsStr}

Aktif Taksitli Borçlarım:
${installmentDetailsStr}`;

    handleSend(
      prompt,
      isEn
        ? `📊 ${localizedMonthName} ${yNum} Monthly Financial Report`
        : `📊 ${monthName} ${yNum} Aylık Finansal Analiz Raporu`
    );
  };

  return (
    <div ref={chatTopRef} className="space-y-3.5 sm:space-y-4 pb-6 animate-fade-in w-full max-w-3xl mx-auto px-0 flex flex-col items-stretch scroll-mt-20">
      
      {/* Clean Single-Row Dark Emerald Header Card */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-br from-[#062319] via-[#0b3325] to-[#051a13] text-white rounded-3xl shadow-lg shadow-emerald-950/25 border border-emerald-500/30 relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-36 h-36 bg-emerald-400/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-teal-400/10 rounded-full blur-xl pointer-events-none" />
        
        <div className="relative flex items-center justify-between gap-2.5">
          {/* Left: Icon + Single-line Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900 border border-emerald-300/35 p-0.5 shadow-md shadow-emerald-950/40 shrink-0 overflow-hidden flex items-center justify-center">
              <img
                src={appLogo}
                alt={tr("ai_name")}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black tracking-tight text-white truncate whitespace-nowrap leading-tight">
                {tr("ai_name")}
              </h3>
              <p className="text-[11px] text-emerald-300/90 font-semibold mt-0.5 flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>{tr("ai_role")}</span>
              </p>
            </div>
          </div>

          {/* Right: New Conversation Icon + Monthly Report Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleStartNewConversation}
              title={tr("ai_new_chat_start")}
              aria-label={tr("ai_new_chat_start")}
              className="w-9 h-9 bg-white/10 hover:bg-white/20 text-emerald-100 rounded-xl border border-emerald-400/25 flex items-center justify-center transition cursor-pointer active:scale-95 shrink-0"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleGenerateMonthlyReport}
              disabled={loading}
              className="px-3 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-emerald-950 text-[11px] sm:text-xs font-black rounded-xl shadow-md shadow-emerald-950/30 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 active:scale-95 whitespace-nowrap"
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>{tr("ai_monthly_report")}</span>
            </motion.button>
          </div>
        </div>

        {/* Streamlined Single Status Row */}
        {effectiveIsPremium ? (
          <div className="mt-3 pt-2.5 border-t border-emerald-400/15 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-black text-[10px] tracking-wider uppercase border border-emerald-400/35">
              <Crown className="w-3 h-3 text-emerald-300" />
              {tr("ai_pro_active")}
            </span>
            <span className="text-[11px] text-emerald-100/75 font-medium truncate">
              {tr("ai_pro_desc")}
            </span>
          </div>
        ) : effectiveTrialActive ? (
          <div className="mt-3 pt-2.5 border-t border-emerald-400/15 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-black text-[10px] tracking-wider uppercase border border-emerald-400/35">
              {tr("ai_trial_badge")}
            </span>
            <span className="font-mono font-bold text-emerald-200 text-[11px] shrink-0">
              {tr("ai_days_left", { days: effectiveTrialDays })}
            </span>
          </div>
        ) : passRemaining ? (
          <div className="mt-3 pt-2.5 border-t border-emerald-400/15 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200 text-[11px]">
              {tr("ai_ad_unlocked")}
            </span>
            <span className="font-mono font-bold text-emerald-200 text-[11px] shrink-0">
              {tr("ai_days_left", { days: Math.max(1, passDaysRemaining) })} ({passRemaining})
            </span>
          </div>
        ) : (
          <div className="mt-3 pt-2.5 border-t border-emerald-400/15 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emerald-100/80 text-[11px]">
              {tr("ai_free_mode")}
            </span>
            <span className="font-mono font-bold text-emerald-300 text-[11px] shrink-0">
              {tr("ai_unlock_with_ad")}
            </span>
          </div>
        )}
      </div>

      {/* Horizontal Scrollable Quick Questions Row (Right under the welcome card) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none -mx-0.5 px-0.5">
        {[
          { text: tr("ai_quick_1_text"), label: tr("ai_quick_1_label") },
          { text: tr("ai_quick_2_text"), label: tr("ai_quick_2_label") },
          { text: tr("ai_quick_3_text"), label: tr("ai_quick_3_label") },
          { text: tr("ai_quick_4_text"), label: tr("ai_quick_4_label") },
        ].map((qn, i) => (
          <motion.button
            key={i}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => handleQuickQuestion(qn.text)}
            disabled={loading}
            className="whitespace-nowrap px-3.5 py-2 bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-800 text-xs font-bold rounded-full border border-emerald-200/80 hover:border-emerald-400 dark:bg-[#082219] dark:text-emerald-100 dark:hover:text-white dark:border-emerald-500/30 dark:hover:border-emerald-400/60 dark:hover:bg-[#0c3124] transition-all shadow-2xs cursor-pointer shrink-0 disabled:opacity-40"
          >
            {qn.label}
          </motion.button>
        ))}
      </div>

      {/* Compact API Key Notice when not yet configured */}
      {!hasAnyApiKey && (
        <div className="px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Key className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 leading-snug">
              {tr("ai_key_notice")}
            </span>
          </div>
          <button
            type="button"
            onClick={openApiKeySettings}
            className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[10px] rounded-xl shrink-0 cursor-pointer transition"
          >
            {tr("ai_key_enter")}
          </button>
        </div>
      )}

      {/* Main Chat Conversation Container */}
      <div className="relative border border-slate-200/80 dark:border-emerald-500/25 bg-white dark:bg-[#061510] rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-2xl dark:shadow-black/40 overflow-hidden flex flex-col w-full mx-auto">
        
        {/* Floating in-chat notification */}
        <AnimatePresence>
          {chatToast && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15, scale: 0.95 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 bg-[#062319]/95 text-emerald-100 text-xs font-semibold rounded-full shadow-lg border border-emerald-500/30 backdrop-blur-md flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{chatToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sohbet / Geçmiş / Yeni Konuşma Tab Bar */}
        <div className="px-3 py-2.5 bg-emerald-50/70 dark:bg-[#071f17] border-b border-slate-200/80 dark:border-emerald-500/20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-white/80 dark:bg-[#04130e] p-1 rounded-xl border border-slate-200/80 dark:border-emerald-500/20 min-w-0">
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteSessionId(null);
                setConfirmClearAll(false);
                setActivePanel("chat");
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activePanel === "chat"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-emerald-200/75 hover:text-emerald-700 dark:hover:text-white"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>{tr("ai_tab_chat")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsInputFocused(false);
                inputRef.current?.blur();
                setActivePanel("history");
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activePanel === "history"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-emerald-200/75 hover:text-emerald-700 dark:hover:text-white"
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>{tr("ai_tab_history")}</span>
              {sessions.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-black leading-none ${
                    activePanel === "history"
                      ? "bg-white/25 text-white"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {sessions.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleStartNewConversation}
            disabled={loading}
            className="px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-[11px] font-black rounded-xl shadow-xs flex items-center gap-1.5 transition cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
            <span>{tr("ai_new_chat")}</span>
          </button>
        </div>

        {/* History Panel */}
        {activePanel === "history" && (
          <div className="h-[448px] sm:h-[508px] md:h-[548px] overflow-y-auto p-3.5 sm:p-4 space-y-2.5 bg-slate-50/70 dark:bg-gradient-to-b dark:from-[#081d16] dark:via-[#061510] dark:to-[#040f0b]">
            <div className="flex items-center justify-between gap-2 pb-1">
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-emerald-50">
                  {tr("ai_history_title")}
                </h4>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-emerald-200/65">
                  {tr("ai_history_desc")}
                </p>
              </div>
              {sessions.length > 0 && (
                confirmClearAll ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleDeleteAllSessions}
                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black rounded-lg cursor-pointer transition"
                    >
                      {tr("confirm_delete")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-2 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold rounded-lg cursor-pointer transition"
                    >
                      {tr("cancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteSessionId(null);
                      setConfirmClearAll(true);
                    }}
                    className="px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 text-[10px] font-bold rounded-xl flex items-center gap-1 cursor-pointer transition shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{tr("delete_all")}</span>
                  </button>
                )
              )}
            </div>

            {sessions.length === 0 ? (
              <div className="min-h-[300px] flex flex-col items-center justify-center text-center px-5 py-8">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mb-3">
                  <History className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-slate-800 dark:text-emerald-50">
                  {tr("ai_history_empty_title")}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/70 max-w-xs">
                  {tr("ai_history_empty_desc")}
                </p>
                <button
                  type="button"
                  onClick={handleStartNewConversation}
                  className="mt-4 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl flex items-center gap-1.5 cursor-pointer transition"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{tr("ai_new_chat_start")}</span>
                </button>
              </div>
            ) : (
              sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const lastMsg = session.messages[session.messages.length - 1];
                const isConfirmingDelete = confirmDeleteSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`rounded-2xl border p-3 transition ${
                      isActive
                        ? "bg-emerald-50 dark:bg-[#0d2d22] border-emerald-400 dark:border-emerald-400/50 shadow-sm"
                        : "bg-white dark:bg-[#0a231a] border-slate-200/90 dark:border-emerald-500/20 hover:border-emerald-400/60"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenSession(session.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-emerald-50 truncate">
                            {session.title}
                          </span>
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] font-black uppercase shrink-0">
                              {tr("ai_history_open")}
                            </span>
                          )}
                        </div>
                        {lastMsg && (
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-emerald-200/70 line-clamp-1">
                            {lastMsg.sender === "user" ? `${tr("ai_you")}: ` : `${tr("ai_assistant_short")}: `}
                            {lastMsg.text.replace(/\s+/g, " ").trim()}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-medium text-slate-500 dark:text-emerald-300/60 font-mono">
                          <span>{formatSessionTimestamp(session.updatedAt)}</span>
                          <span>•</span>
                          <span>{tr("ai_history_messages", { count: session.messages.length })}</span>
                        </div>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1 shrink-0 self-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(session.id)}
                            className="px-2 py-1 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black rounded-lg cursor-pointer transition"
                          >
                            {tr("delete")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSessionId(null)}
                            className="px-2 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold rounded-lg cursor-pointer transition"
                          >
                            {tr("dismiss")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmClearAll(false);
                            setConfirmDeleteSessionId(session.id);
                          }}
                          title={tr("ai_history_delete_title")}
                          aria-label={tr("ai_history_delete_title")}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition shrink-0 self-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Messages Scroll Viewport */}
        <div
          ref={chatContainerRef}
          className={`${
            activePanel === "history" ? "hidden" : ""
          } h-[380px] sm:h-[440px] md:h-[480px] overflow-y-auto p-3.5 sm:p-5 space-y-4 scrollbar-thin scrollbar-thumb-emerald-500/30 scroll-smooth bg-slate-50/70 dark:bg-gradient-to-b dark:from-[#081d16] dark:via-[#061510] dark:to-[#040f0b]`}
        >
          {messages.length === 0 && !loading && (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-5 py-8">
              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-400/30 p-1 shadow-lg shadow-emerald-950/30 mb-3.5 overflow-hidden flex items-center justify-center">
                <img
                  src={appLogo}
                  alt={tr("ai_name")}
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-emerald-50">
                {tr("ai_ready_title")}
              </h4>
              <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-slate-600 dark:text-emerald-200/75 leading-relaxed">
                {tr("ai_ready_desc")}
              </p>
              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActivePanel("history")}
                  className="mt-4 px-3.5 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 border border-emerald-500/30 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{tr("ai_history_view_prev", { count: sessions.length })}</span>
                </button>
              )}
            </div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              const isUser = msg.sender === "user";
              const isErr = Boolean(msg.isError);
              const needsKeyAction = msg.errorCode === "MISSING_API_KEY" || msg.errorCode === "INVALID_API_KEY";
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className={`flex flex-col ${isUser ? "items-end ml-auto" : "items-stretch"} w-full`}
                >
                  {/* Sender Header Badge */}
                  <div className={`flex items-center gap-1.5 mb-1.5 text-[10px] font-bold text-slate-500 dark:text-emerald-300/70 px-1 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
                    <span className="flex items-center gap-1">
                      {isUser ? (
                        <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                          <User className="w-2.5 h-2.5" />
                        </div>
                      ) : (
                        <div className={`w-5 h-5 rounded-full bg-white dark:bg-slate-900 border p-0.5 overflow-hidden flex items-center justify-center shrink-0 ${isErr ? "border-amber-500/45" : "border-emerald-400/35"}`}>
                          <img
                            src={appLogo}
                            alt={tr("ai_name")}
                            className="w-full h-full object-contain rounded-full"
                          />
                        </div>
                      )}
                      <span className="font-extrabold">{isUser ? tr("ai_you") : tr("ai_name")}</span>
                    </span>
                    {msg.timestamp && (
                      <span className="text-[9px] opacity-75 font-mono">
                        • {msg.timestamp}
                      </span>
                    )}
                  </div>

                  {/* Message Card Bubble */}
                  <div
                    className={`rounded-2xl sm:rounded-3xl transition-all shadow-sm ${
                      isUser
                        ? "max-w-[90%] sm:max-w-[80%] p-3.5 sm:p-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-tr-xs border border-emerald-400/35 shadow-md shadow-emerald-950/20"
                        : isErr
                          ? "w-full p-4 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-100 rounded-tl-xs border border-amber-300 dark:border-amber-500/30 shadow-sm"
                          : "w-full p-4 sm:p-5 bg-white dark:bg-[#0a231a] text-slate-900 dark:text-emerald-50/95 rounded-tl-xs border border-slate-200/90 dark:border-emerald-500/20 shadow-md dark:shadow-black/30"
                    }`}
                  >
                    {isUser ? (
                      <p className="text-xs sm:text-sm font-semibold leading-relaxed break-words whitespace-pre-wrap">
                        {msg.text}
                      </p>
                    ) : isErr ? (
                      <div className="space-y-2.5">
                        <p className="text-xs sm:text-sm font-medium leading-relaxed">{msg.text}</p>
                        {needsKeyAction && (
                          <button
                            type="button"
                            onClick={openApiKeySettings}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer transition"
                          >
                            <Key className="w-3.5 h-3.5" />
                            <span>{tr("ai_key_setup")}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <FormattedText text={msg.text} />

                        {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                          <div className="pt-2 flex flex-wrap gap-1.5">
                            {msg.sources.map((src, sIdx) => (
                              <a
                                key={sIdx}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200 hover:underline max-w-[220px] truncate"
                              >
                                <span className="truncate">{src.title || src.url.replace(/^https?:\/\//, "")}</span>
                              </a>
                            ))}
                          </div>
                        )}
                        
                        {/* Bot Action Bar */}
                        <div className="pt-2.5 mt-2.5 border-t border-slate-200 dark:border-emerald-500/20 flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-emerald-200/70">
                          <span className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                            <span className="w-4 h-4 rounded-md bg-white dark:bg-slate-900 border border-emerald-500/25 p-[1px] overflow-hidden flex items-center justify-center shrink-0">
                              <img
                                src={appLogo}
                                alt={tr("ai_name")}
                                className="w-full h-full object-contain rounded-xs"
                              />
                            </span>
                            <span>{tr("ai_name")}</span>
                          </span>

                          <button
                            onClick={() => handleCopyMessage(msg.text, idx)}
                            title={tr("copy")}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#061510] dark:hover:bg-[#0d2c21] dark:text-emerald-100 dark:border-emerald-500/25 transition cursor-pointer flex items-center gap-1 active:scale-95"
                          >
                            {copiedIdx === idx ? (
                              <>
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-black">{tr("copied")}</span>
                              </>
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Loading Animation */}
          {loading && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 w-full"
            >
              <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400/35 p-0.5 shadow-md animate-pulse shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={appLogo}
                  alt={tr("ai_name")}
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0a231a] border border-emerald-200 dark:border-emerald-500/25 shadow-md space-y-2 w-full">
                <div className="flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
                  <span>{tr("ai_thinking")}</span>
                  <span className="flex items-center gap-0.5">
                    <motion.span
                      animate={{ y: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 0.6, delay: 0 }}
                      className="w-1.5 h-1.5 bg-emerald-500 dark:bg-emerald-400 rounded-full"
                    />
                    <motion.span
                      animate={{ y: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 0.6, delay: 0.15 }}
                      className="w-1.5 h-1.5 bg-emerald-500 dark:bg-emerald-400 rounded-full"
                    />
                    <motion.span
                      animate={{ y: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 0.6, delay: 0.3 }}
                      className="w-1.5 h-1.5 bg-emerald-500 dark:bg-emerald-400 rounded-full"
                    />
                  </span>
                </div>
                <p className="text-[10px] text-slate-600 dark:text-emerald-200/70 font-medium">
                  {tr("ai_thinking_sub")}
                </p>
              </div>
            </motion.div>
          )}
        </div>

        {/* Spacer kept permanently in tree so composer input never remounts when floating above keyboard */}
        <div
          className={activePanel === "chat" && isComposerFloating ? "h-[68px] shrink-0" : "hidden"}
          aria-hidden="true"
        />

        {/* Sticky Bottom Writing & Input Bar (floats above mobile keyboard while focused) */}
        <div
          key="ai-chat-composer-bar"
          style={
            activePanel === "chat" && isComposerFloating
              ? { bottom: `${keyboardBottomOffset}px`, paddingBottom: "max(0.625rem, env(safe-area-inset-bottom, 0px))" }
              : undefined
          }
          className={
            activePanel === "history"
              ? "hidden"
              : isComposerFloating
                ? "fixed inset-x-0 z-[90] px-3 pt-2.5 bg-white dark:bg-[#061812] border-t border-emerald-500/40 shadow-[0_-10px_30px_rgba(0,0,0,0.45)]"
                : "sticky bottom-0 z-20 p-3 sm:p-3.5 bg-white/95 dark:bg-[#061812]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-emerald-500/25"
          }
        >
          <div className="flex items-center gap-2 sm:gap-2.5 max-w-3xl mx-auto">
            <div className="flex items-center flex-1 min-w-0 bg-slate-50 dark:bg-[#0b271e] border border-slate-200 focus-within:border-emerald-500 dark:border-emerald-500/35 dark:focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/20 rounded-2xl shadow-inner transition-colors">
              <input
                key="ai-chat-composer-input"
                ref={inputRef}
                type="text"
                dir="ltr"
                lang={activeLang}
                inputMode="text"
                enterKeyHint="send"
                autoComplete="off"
                autoCapitalize="sentences"
                spellCheck={false}
                defaultValue=""
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={() => {
                  isComposingRef.current = false;
                  syncInputFlags();
                }}
                onInput={syncInputFlags}
                onChange={syncInputFlags}
                onFocus={handleComposerFocus}
                onBlur={handleComposerBlur}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !isComposingRef.current &&
                    !e.nativeEvent.isComposing &&
                    !loading
                  ) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                disabled={loading}
                placeholder={tr("ai_placeholder")}
                className="no-forced-border flex-1 min-w-0 pl-4 pr-1 py-3 bg-transparent border-0 text-left text-slate-900 dark:text-white text-base sm:text-sm focus:outline-none placeholder-slate-400 dark:placeholder-emerald-200/40 font-medium"
              />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  clearInputField();
                  inputRef.current?.focus();
                }}
                tabIndex={hasRawInput ? 0 : -1}
                aria-hidden={!hasRawInput}
                className={`mr-2 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0 transition-opacity ${
                  hasRawInput ? "opacity-100 cursor-pointer" : "opacity-0 pointer-events-none"
                }`}
                title={tr("clear")}
                aria-label={tr("clear")}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Send Message Button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSend()}
              disabled={loading || !canSend}
              className="w-11 h-11 bg-gradient-to-tr from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-2xl flex items-center justify-center shadow-md shadow-emerald-900/30 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 cursor-pointer transition active:scale-95 border border-emerald-400/30"
              title={tr("send")}
              aria-label={tr("send")}
            >
              <Send className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

      </div>

      {/* Advanced API Key / Engine Settings Drawer */}
      <div ref={apiKeySettingsRef} className="overflow-hidden bg-slate-50/70 dark:bg-[#082219]/70 border border-slate-200/80 dark:border-emerald-500/20 rounded-3xl p-4 sm:p-5 shadow-2xs">
        <button
          onClick={() => setShowApiKeyField(!showApiKeyField)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none"
        >
          <div className="flex items-center gap-3">
            <span className="p-2 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
              <Settings className="w-4 h-4" />
            </span>
            <div>
              <span className="text-xs font-bold uppercase text-slate-800 dark:text-emerald-50 block">
                {tr("ai_settings_title")}
              </span>
              <p className="text-[10px] text-slate-500 dark:text-emerald-200/60 font-medium">
                {tr("ai_settings_desc")}
              </p>
            </div>
          </div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-xl font-bold transition uppercase tracking-wider shrink-0">
            {showApiKeyField ? `${tr("hide")} ▲` : `${tr("configure")} ▼`}
          </span>
        </button>

        <AnimatePresence>
          {showApiKeyField && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden mt-3 pt-3 border-t border-slate-200 dark:border-emerald-500/20 space-y-3"
            >
              <p className="text-xs text-slate-600 dark:text-emerald-100/75 leading-relaxed font-normal">
                {tr("ai_settings_body")}
              </p>
              
              <div className="flex flex-col sm:flex-row gap-2 items-stretch max-w-lg">
                <div className="relative flex-1">
                  <input
                    type={showApiKeyValue ? "text" : "password"}
                    dir="ltr"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={apiKeyInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setApiKeyInput(val);
                      const trimmed = val.trim();
                      if (/^AIza[0-9A-Za-z_-]{25,}$/.test(trimmed) && trimmed !== getStoredGeminiApiKey(activeAccountHint)) {
                        saveGeminiApiKey(trimmed, { accountHint: activeAccountHint });
                        setIsApiKeySaved(true);
                        setHasAnyApiKey(hasAnyGeminiApiKey(activeAccountHint));
                      } else {
                        setIsApiKeySaved(false);
                      }
                    }}
                    onBlur={() => {
                      const trimmed = apiKeyInput.trim();
                      if (isValidGeminiApiKeyValue(trimmed) && trimmed !== getStoredGeminiApiKey(activeAccountHint)) {
                        saveGeminiApiKey(trimmed, { accountHint: activeAccountHint });
                        setIsApiKeySaved(true);
                        setHasAnyApiKey(hasAnyGeminiApiKey(activeAccountHint));
                      }
                    }}
                    placeholder={tr("ai_key_placeholder")}
                    className="w-full pl-3.5 pr-9 py-2 text-base sm:text-xs bg-white dark:bg-[#061510] text-slate-900 dark:text-white border border-slate-200 dark:border-emerald-500/30 focus:border-emerald-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKeyValue((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-emerald-200 cursor-pointer"
                    title={showApiKeyValue ? tr("hide") : tr("show")}
                  >
                    {showApiKeyValue ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isValidGeminiApiKeyValue(apiKeyInput)) {
                      setIsApiKeySaved(Boolean(getStoredGeminiApiKey(activeAccountHint)));
                      return;
                    }
                    const saved = saveGeminiApiKey(apiKeyInput, { accountHint: activeAccountHint });
                    setIsApiKeySaved(Boolean(saved));
                    setHasAnyApiKey(hasAnyGeminiApiKey(activeAccountHint));
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl shadow-xs transition cursor-pointer shrink-0"
                >
                  {tr("save")} 💾
                </button>
                {isApiKeySaved && (
                  <button
                    type="button"
                    onClick={() => {
                      clearGeminiApiKey({ accountHint: activeAccountHint });
                      setApiKeyInput("");
                      setIsApiKeySaved(false);
                      setHasAnyApiKey(hasAnyGeminiApiKey(activeAccountHint));
                    }}
                    className="px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 font-bold text-xs text-slate-700 dark:text-slate-200 rounded-xl transition cursor-pointer shrink-0"
                  >
                    {tr("delete")}
                  </button>
                )}
              </div>
              
              {isApiKeySaved && (
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold border border-emerald-500/20 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>{tr("ai_key_saved")}</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
};
