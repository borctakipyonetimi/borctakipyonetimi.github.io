import {
  auth,
  firestore,
  doc,
  getDoc,
  setDoc,
  handleFirestoreError,
  OperationType,
} from "./firebase";

export type DesignThemeId =
  | "emerald-night"
  | "navy-pro"
  | "glass-neon"
  | "clean-day"
  | "gold-accent";

export type LayoutDensityId = "classic" | "compact" | "spacious";

export interface DesignThemeDefinition {
  id: DesignThemeId;
  name: string;
  shortName: string;
  tagline: string;
  isDark: boolean;
  /** Companion colorTheme id used by legacy badge/chart helpers */
  legacyColorTheme: string;
  /** Solid status-bar / fast-boot background */
  canvasBg: string;
  /** Card surface color (for preview & JS helpers) */
  cardBg: string;
  /** Subtle secondary elevated surface */
  elevatedBg: string;
  /** Border preview color */
  borderColor: string;
  /** Primary brand accent */
  accent: string;
  /** Secondary highlight accent */
  accentSecondary: string;
  /** Primary button ink color for guaranteed contrast */
  accentInk: string;
  /** Preview corner radius label */
  radiusLabel: string;
  /** Preview corner radius in px */
  previewRadiusPx: number;
  /** Surface style label */
  styleLabel: string;
  /** Optional subtle backdrop gradient for mini preview */
  previewGradient?: string;
  /** Optional glass indicator */
  isGlass?: boolean;
}

export interface LayoutDensityDefinition {
  id: LayoutDensityId;
  name: string;
  description: string;
  previewBars: number;
}

export interface UserThemePreferences {
  designTheme: DesignThemeId;
  layoutDensity: LayoutDensityId;
  updatedAt: number;
}

export const DESIGN_THEMES: DesignThemeDefinition[] = [
  {
    id: "emerald-night",
    name: "Zümrüt Gece",
    shortName: "Zümrüt",
    tagline: "Derin orman zemini, yumuşak köşeler ve modern zümrüt vurgular",
    isDark: true,
    legacyColorTheme: "green",
    canvasBg: "#05120d",
    cardBg: "#0b2219",
    elevatedBg: "#113024",
    borderColor: "rgba(16, 185, 129, 0.28)",
    accent: "#10b981",
    accentSecondary: "#34d399",
    accentInk: "#042117",
    radiusLabel: "Yumuşak",
    previewRadiusPx: 14,
    styleLabel: "Derin & Modern",
    previewGradient: "radial-gradient(circle at top right, rgba(16,185,129,0.22), transparent 55%)",
  },
  {
    id: "navy-pro",
    name: "Lacivert Pro",
    shortName: "Lacivert",
    tagline: "Keskin hatlı kurumsal lacivert, net çizgiler ve yüksek kontrast",
    isDark: true,
    legacyColorTheme: "blue",
    canvasBg: "#060e1d",
    cardBg: "#0f1c35",
    elevatedBg: "#162747",
    borderColor: "rgba(96, 165, 250, 0.28)",
    accent: "#3b82f6",
    accentSecondary: "#60a5fa",
    accentInk: "#ffffff",
    radiusLabel: "Keskin",
    previewRadiusPx: 6,
    styleLabel: "Kurumsal & Net",
    previewGradient: "linear-gradient(180deg, rgba(59,130,246,0.12) 0%, transparent 45%)",
  },
  {
    id: "glass-neon",
    name: "Cam / Neon",
    shortName: "Cam",
    tagline: "Yarı saydam buzlu cam kartlar, parlak camgöbeği çizgiler ve derin gece",
    isDark: true,
    legacyColorTheme: "cyan",
    canvasBg: "#07071a",
    cardBg: "rgba(21, 19, 51, 0.72)",
    elevatedBg: "rgba(33, 29, 77, 0.80)",
    borderColor: "rgba(34, 211, 238, 0.36)",
    accent: "#22d3ee",
    accentSecondary: "#a78bfa",
    accentInk: "#041a24",
    radiusLabel: "Kavisli",
    previewRadiusPx: 18,
    styleLabel: "Cam & Parlak",
    previewGradient:
      "radial-gradient(circle at 85% 15%, rgba(167,139,250,0.30), transparent 50%), radial-gradient(circle at 12% 85%, rgba(34,211,238,0.22), transparent 52%)",
    isGlass: true,
  },
  {
    id: "clean-day",
    name: "Sade Gündüz",
    shortName: "Gündüz",
    tagline: "Ferah kırık beyaz zemin, saf kartlar ve yüksek okunabilirlik",
    isDark: false,
    legacyColorTheme: "indigo",
    canvasBg: "#f3f6fb",
    cardBg: "#ffffff",
    elevatedBg: "#eef2f8",
    borderColor: "#d5deec",
    accent: "#4f46e5",
    accentSecondary: "#6366f1",
    accentInk: "#ffffff",
    radiusLabel: "Dengeli",
    previewRadiusPx: 12,
    styleLabel: "Aydınlık & Sade",
    previewGradient: "linear-gradient(180deg, rgba(79,70,229,0.06) 0%, transparent 40%)",
  },
  {
    id: "gold-accent",
    name: "Altın Vurgu",
    shortName: "Altın",
    tagline: "Mat obsidyen zemin, sıcak bronz çerçeveler ve şampanya altın detaylar",
    isDark: true,
    legacyColorTheme: "orange",
    canvasBg: "#0b0a08",
    cardBg: "#171410",
    elevatedBg: "#211c15",
    borderColor: "rgba(240, 185, 73, 0.30)",
    accent: "#f0b949",
    accentSecondary: "#fcd34d",
    accentInk: "#171207",
    radiusLabel: "Zarif",
    previewRadiusPx: 10,
    styleLabel: "Prestijli & Sıcak",
    previewGradient: "radial-gradient(circle at top left, rgba(240,185,73,0.18), transparent 50%)",
  },
];

export const LAYOUT_DENSITIES: LayoutDensityDefinition[] = [
  {
    id: "classic",
    name: "Klasik",
    description: "Dengeli kart boşlukları ve standart yazı boyutu",
    previewBars: 3,
  },
  {
    id: "compact",
    name: "Kompakt",
    description: "Daha sıkı yerleşim ile tek ekranda daha fazla veri",
    previewBars: 4,
  },
  {
    id: "spacious",
    name: "Ferah",
    description: "Geniş nefes alanları ve rahat okuma temposu",
    previewBars: 2,
  },
];

export const DEFAULT_DARK_DESIGN_THEME: DesignThemeId = "emerald-night";
export const DEFAULT_LIGHT_DESIGN_THEME: DesignThemeId = "clean-day";
export const DEFAULT_LAYOUT_DENSITY: LayoutDensityId = "classic";

export const FAST_BOOT_DESIGN_THEME_KEY = "butcem_design_theme";
export const FAST_BOOT_LAYOUT_DENSITY_KEY = "butcem_layout_density";
export const LAST_DARK_DESIGN_THEME_KEY = "butcem_last_dark_design_theme";
export const DESIGN_THEME_UPDATED_EVENT = "design-theme-changed";

export function isValidDesignThemeId(val: unknown): val is DesignThemeId {
  return (
    val === "emerald-night" ||
    val === "navy-pro" ||
    val === "glass-neon" ||
    val === "clean-day" ||
    val === "gold-accent"
  );
}

export function isValidLayoutDensityId(val: unknown): val is LayoutDensityId {
  return val === "classic" || val === "compact" || val === "spacious";
}

export function getDesignThemeById(id?: string | null): DesignThemeDefinition {
  const found = DESIGN_THEMES.find((t) => t.id === id);
  return found || DESIGN_THEMES[0];
}

export function getLayoutDensityById(id?: string | null): LayoutDensityDefinition {
  const found = LAYOUT_DENSITIES.find((d) => d.id === id);
  return found || LAYOUT_DENSITIES[0];
}

function sanitizeScope(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_@.-]/g, "_");
}

export type ThemeAccountHint =
  | string
  | { uid?: string | null; email?: string | null }
  | null
  | undefined;

interface ResolvedScope {
  uid: string | null;
  email: string | null;
  isGuest: boolean;
  themeKeys: string[];
  densityKeys: string[];
  tsKeys: string[];
  lastDarkKeys: string[];
}

function resolveThemeAccountScope(accountHint?: ThemeAccountHint): ResolvedScope {
  const fbUser = auth.currentUser;
  const fbUid = fbUser?.uid ? fbUser.uid.trim() : null;
  const fbEmail = fbUser?.email ? fbUser.email.trim().toLowerCase() : null;
  const fbIsAnon = Boolean(fbUser?.isAnonymous);

  let hintUid: string | null = null;
  let hintEmail: string | null = null;

  if (typeof accountHint === "string" && accountHint.trim()) {
    const clean = accountHint.trim();
    if (clean.includes("@")) hintEmail = clean.toLowerCase();
    else hintUid = clean;
  } else if (typeof accountHint === "object" && accountHint !== null) {
    if (accountHint.uid?.trim()) hintUid = accountHint.uid.trim();
    if (accountHint.email?.trim()) hintEmail = accountHint.email.trim().toLowerCase();
  }

  let storedUser = "";
  let isGuestFlag = false;
  if (typeof window !== "undefined") {
    try {
      storedUser = (localStorage.getItem("currentUser") || "").trim().toLowerCase();
      isGuestFlag =
        localStorage.getItem("is_guest") === "true" ||
        localStorage.getItem("is_guest_trial") === "true";
    } catch {
      // ignore storage errors
    }
  }

  const email =
    hintEmail ||
    (fbEmail && !fbIsAnon ? fbEmail : null) ||
    (storedUser && storedUser.includes("@") ? storedUser : null);
  const uid =
    hintUid ||
    (fbUid && !fbIsAnon ? fbUid : null) ||
    (storedUser && !storedUser.includes("@") ? storedUser : null);

  const isGuest =
    !email ||
    email === "misafir@butcempro.app" ||
    (fbIsAnon && !hintEmail) ||
    (isGuestFlag && !hintEmail && !fbEmail);

  if (isGuest) {
    return {
      uid: fbUid,
      email: "misafir@butcempro.app",
      isGuest: true,
      themeKeys: ["butcem_design_theme_guest"],
      densityKeys: ["butcem_layout_density_guest"],
      tsKeys: ["butcem_design_theme_ts_guest"],
      lastDarkKeys: ["butcem_last_dark_design_theme_guest"],
    };
  }

  const ids: string[] = [];
  if (uid) ids.push(`uid_${sanitizeScope(uid)}`);
  if (email) ids.push(`email_${sanitizeScope(email)}`);

  return {
    uid,
    email,
    isGuest: false,
    themeKeys: ids.map((i) => `butcem_design_theme_${i}`),
    densityKeys: ids.map((i) => `butcem_layout_density_${i}`),
    tsKeys: ids.map((i) => `butcem_design_theme_ts_${i}`),
    lastDarkKeys: ids.map((i) => `butcem_last_dark_design_theme_${i}`),
  };
}

function mapLegacyThemeModeToInitialDesignTheme(): DesignThemeId {
  if (typeof window === "undefined") return DEFAULT_DARK_DESIGN_THEME;
  try {
    const fast = localStorage.getItem(FAST_BOOT_DESIGN_THEME_KEY);
    if (isValidDesignThemeId(fast)) return fast;
    const mode = localStorage.getItem("themeMode") || "auto";
    if (mode === "light") return DEFAULT_LIGHT_DESIGN_THEME;
    if (mode === "dark") {
      const legacyColor = localStorage.getItem("colorTheme") || "default";
      if (legacyColor === "blue") return "navy-pro";
      if (legacyColor === "cyan") return "glass-neon";
      if (legacyColor === "orange" || legacyColor === "amber") return "gold-accent";
      return DEFAULT_DARK_DESIGN_THEME;
    }
    const sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return sysDark ? DEFAULT_DARK_DESIGN_THEME : DEFAULT_LIGHT_DESIGN_THEME;
  } catch {
    return DEFAULT_DARK_DESIGN_THEME;
  }
}

export function loadUserThemePrefs(accountHint?: ThemeAccountHint): UserThemePreferences {
  if (typeof window === "undefined") {
    return {
      designTheme: DEFAULT_DARK_DESIGN_THEME,
      layoutDensity: DEFAULT_LAYOUT_DENSITY,
      updatedAt: 0,
    };
  }

  const scope = resolveThemeAccountScope(accountHint);
  let designTheme: DesignThemeId | null = null;
  let layoutDensity: LayoutDensityId | null = null;
  let updatedAt = 0;

  try {
    for (const k of scope.themeKeys) {
      const val = localStorage.getItem(k);
      if (isValidDesignThemeId(val)) {
        designTheme = val;
        break;
      }
    }
    for (const k of scope.densityKeys) {
      const val = localStorage.getItem(k);
      if (isValidLayoutDensityId(val)) {
        layoutDensity = val;
        break;
      }
    }
    for (const k of scope.tsKeys) {
      const num = Number(localStorage.getItem(k) || 0);
      if (Number.isFinite(num) && num > updatedAt) updatedAt = num;
    }

    if (!designTheme) {
      designTheme = mapLegacyThemeModeToInitialDesignTheme();
    }
    if (!layoutDensity) {
      const fastDensity = localStorage.getItem(FAST_BOOT_LAYOUT_DENSITY_KEY);
      layoutDensity = isValidLayoutDensityId(fastDensity) ? fastDensity : DEFAULT_LAYOUT_DENSITY;
    }
  } catch {
    designTheme = designTheme || DEFAULT_DARK_DESIGN_THEME;
    layoutDensity = layoutDensity || DEFAULT_LAYOUT_DENSITY;
  }

  return { designTheme, layoutDensity, updatedAt };
}

export function getLastDarkDesignTheme(accountHint?: ThemeAccountHint): DesignThemeId {
  if (typeof window === "undefined") return DEFAULT_DARK_DESIGN_THEME;
  const scope = resolveThemeAccountScope(accountHint);
  try {
    for (const k of scope.lastDarkKeys) {
      const val = localStorage.getItem(k);
      if (isValidDesignThemeId(val) && getDesignThemeById(val).isDark) {
        return val;
      }
    }
    const fast = localStorage.getItem(LAST_DARK_DESIGN_THEME_KEY);
    if (isValidDesignThemeId(fast) && getDesignThemeById(fast).isDark) {
      return fast;
    }
  } catch {
    // ignore
  }
  return DEFAULT_DARK_DESIGN_THEME;
}

function writeScopedThemePrefsLocal(
  scope: ResolvedScope,
  themeId: DesignThemeId,
  densityId: LayoutDensityId,
  updatedAt: number
): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of scope.themeKeys) localStorage.setItem(k, themeId);
    for (const k of scope.densityKeys) localStorage.setItem(k, densityId);
    for (const k of scope.tsKeys) localStorage.setItem(k, String(updatedAt));
    localStorage.setItem(FAST_BOOT_DESIGN_THEME_KEY, themeId);
    localStorage.setItem(FAST_BOOT_LAYOUT_DENSITY_KEY, densityId);
    if (getDesignThemeById(themeId).isDark) {
      for (const k of scope.lastDarkKeys) localStorage.setItem(k, themeId);
      localStorage.setItem(LAST_DARK_DESIGN_THEME_KEY, themeId);
    }
  } catch {
    // ignore storage errors
  }
}

export function applyDesignThemeToDom(
  themeId: DesignThemeId,
  densityId: LayoutDensityId
): void {
  if (typeof document === "undefined") return;
  const theme = getDesignThemeById(themeId);
  const density = getLayoutDensityById(densityId);
  const root = document.documentElement;
  const body = document.body;

  root.setAttribute("data-theme", theme.id);
  root.setAttribute("data-density", density.id);
  body.setAttribute("data-theme", theme.id);
  body.setAttribute("data-density", density.id);

  if (theme.isDark) {
    root.classList.add("dark");
    body.classList.add("dark", "dark-mode");
  } else {
    root.classList.remove("dark");
    body.classList.remove("dark", "dark-mode");
  }

  root.style.backgroundColor = theme.canvasBg;
  body.style.backgroundColor = theme.canvasBg;
  root.style.setProperty("--theme-primary", theme.accent);
  root.style.setProperty("--theme-accent", theme.accentSecondary);
  root.style.setProperty("--theme-glow", `${theme.accent}40`);

  let metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (!metaThemeColor) {
    metaThemeColor = document.createElement("meta");
    metaThemeColor.setAttribute("name", "theme-color");
    document.head.appendChild(metaThemeColor);
  }
  metaThemeColor.setAttribute("content", theme.canvasBg);
}

export async function saveThemePrefsToFirestore(
  prefs: Pick<UserThemePreferences, "designTheme" | "layoutDensity">,
  updatedAt: number = Date.now()
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.isAnonymous) return;
  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(
      doc(firestore, "users", fbUser.uid),
      {
        designTheme: prefs.designTheme,
        layoutDensity: prefs.layoutDensity,
        designThemeUpdatedAt: updatedAt,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function saveUserThemePrefs(
  prefs: { designTheme: DesignThemeId; layoutDensity: LayoutDensityId },
  options?: { accountHint?: ThemeAccountHint; skipCloudSync?: boolean }
): UserThemePreferences {
  const nowTs = Date.now();
  const safeTheme: DesignThemeId = isValidDesignThemeId(prefs.designTheme)
    ? prefs.designTheme
    : DEFAULT_DARK_DESIGN_THEME;
  const safeDensity: LayoutDensityId = isValidLayoutDensityId(prefs.layoutDensity)
    ? prefs.layoutDensity
    : DEFAULT_LAYOUT_DENSITY;

  const scope = resolveThemeAccountScope(options?.accountHint);
  writeScopedThemePrefsLocal(scope, safeTheme, safeDensity, nowTs);
  applyDesignThemeToDom(safeTheme, safeDensity);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(DESIGN_THEME_UPDATED_EVENT, {
        detail: { designTheme: safeTheme, layoutDensity: safeDensity },
      })
    );
  }

  if (
    !options?.skipCloudSync &&
    !scope.isGuest &&
    auth.currentUser &&
    !auth.currentUser.isAnonymous
  ) {
    saveThemePrefsToFirestore({ designTheme: safeTheme, layoutDensity: safeDensity }, nowTs).catch(
      () => {}
    );
  }

  return { designTheme: safeTheme, layoutDensity: safeDensity, updatedAt: nowTs };
}

export async function syncThemePrefsWithFirestore(
  uid?: string | null,
  prefetchedUserData?: Record<string, any> | null,
  emailHint?: string | null
): Promise<UserThemePreferences> {
  const targetUid = uid || auth.currentUser?.uid || null;
  const resolvedEmail = (
    emailHint ||
    auth.currentUser?.email ||
    prefetchedUserData?.email ||
    ""
  )
    .trim()
    .toLowerCase() || null;

  const accountHint: ThemeAccountHint =
    targetUid || resolvedEmail ? { uid: targetUid, email: resolvedEmail } : null;

  const scope = resolveThemeAccountScope(accountHint);
  const localPrefs = loadUserThemePrefs(accountHint);

  if (scope.isGuest || !targetUid) {
    applyDesignThemeToDom(localPrefs.designTheme, localPrefs.layoutDensity);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(DESIGN_THEME_UPDATED_EVENT, { detail: localPrefs })
      );
    }
    return localPrefs;
  }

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

  const cloudTheme = isValidDesignThemeId(userData?.designTheme) ? userData.designTheme : null;
  const cloudDensity = isValidLayoutDensityId(userData?.layoutDensity)
    ? userData.layoutDensity
    : null;
  const cloudTs = Number(userData?.designThemeUpdatedAt || 0);

  if (cloudTheme && cloudTs >= localPrefs.updatedAt) {
    const merged: UserThemePreferences = {
      designTheme: cloudTheme,
      layoutDensity: cloudDensity || localPrefs.layoutDensity,
      updatedAt: cloudTs || Date.now(),
    };
    writeScopedThemePrefsLocal(scope, merged.designTheme, merged.layoutDensity, merged.updatedAt);
    applyDesignThemeToDom(merged.designTheme, merged.layoutDensity);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(DESIGN_THEME_UPDATED_EVENT, { detail: merged })
      );
    }
    return merged;
  }

  // Push newer local preference to cloud for this authenticated account
  if (localPrefs.updatedAt > cloudTs && auth.currentUser && !auth.currentUser.isAnonymous) {
    saveThemePrefsToFirestore(localPrefs, localPrefs.updatedAt).catch(() => {});
  }

  applyDesignThemeToDom(localPrefs.designTheme, localPrefs.layoutDensity);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(DESIGN_THEME_UPDATED_EVENT, { detail: localPrefs })
    );
  }
  return localPrefs;
}
