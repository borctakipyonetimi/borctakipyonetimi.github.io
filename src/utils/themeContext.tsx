import React, { createContext, useContext, useState, useEffect } from "react";

export interface ColorTheme {
  id: string;
  name: string;
  label: string;
  emoji: string;
  primary: string;
  accent: string;
  secondary?: string;
  isDual?: boolean;
  className: string;
}

export const COLOR_THEMES: ColorTheme[] = [
  // Single / Solid & Metallic Colors
  {
    id: "purple",
    name: "MOR",
    label: "MOR (Purple)",
    emoji: "🟣",
    primary: "#8B5CF6",
    accent: "#C4B5FD",
    className: "theme-purple",
  },
  {
    id: "green",
    name: "YEŞİL",
    label: "YEŞİL (Emerald)",
    emoji: "🟢",
    primary: "#10B981",
    accent: "#6EE7B7",
    className: "theme-green",
  },
  {
    id: "blue",
    name: "MAVİ",
    label: "MAVİ (Ocean)",
    emoji: "🔵",
    primary: "#0EA5E9",
    accent: "#38BDF8",
    className: "theme-blue",
  },
  {
    id: "pink",
    name: "PEMBE",
    label: "PEMBE (Neon Pink)",
    emoji: "🌸",
    primary: "#EC4899",
    accent: "#F472B6",
    className: "theme-pink",
  },
  {
    id: "orange",
    name: "AMBER",
    label: "AMBER (Gold/Orange)",
    emoji: "🟠",
    primary: "#F59E0B",
    accent: "#FCD34D",
    className: "theme-orange",
  },
  {
    id: "cyan",
    name: "TURKUAZ",
    label: "TURKUAZ (Cyber Cyan)",
    emoji: "💎",
    primary: "#06B6D4",
    accent: "#67E8F9",
    className: "theme-cyan",
  },
  {
    id: "coral",
    name: "MERCAN",
    label: "MERCAN (Coral Red)",
    emoji: "🔴",
    primary: "#F43F5E",
    accent: "#FDA4AF",
    className: "theme-coral",
  },
  {
    id: "indigo",
    name: "İNDİGO",
    label: "İNDİGO (Deep Indigo)",
    emoji: "🔷",
    primary: "#6366F1",
    accent: "#A5B4FC",
    className: "theme-indigo",
  },
  {
    id: "yellow",
    name: "SARI",
    label: "SARI (Bright Yellow)",
    emoji: "🟡",
    primary: "#EAB308",
    accent: "#FEF08A",
    className: "theme-yellow",
  },
  {
    id: "copper",
    name: "BAKIR",
    label: "BAKIR (Metallic Copper)",
    emoji: "🟤",
    primary: "#C2612B",
    accent: "#F0AB7E",
    className: "theme-copper",
  },
  {
    id: "slate",
    name: "FÜME",
    label: "FÜME (Graphite Slate)",
    emoji: "⚪",
    primary: "#475569",
    accent: "#CBD5E1",
    className: "theme-slate",
  },

  // Dual / Two-Tone Gradient Colors (İkili Renkler)
  {
    id: "sunset",
    name: "GÜN BATIMI",
    label: "GÜN BATIMI (Turuncu · Pembe)",
    emoji: "🟠",
    primary: "#F97316",
    secondary: "#EC4899",
    accent: "#FDBA74",
    isDual: true,
    className: "theme-sunset",
  },
  {
    id: "gold-navy",
    name: "LACİ-ALTIN",
    label: "LACİ-ALTIN (Lacivert · Altın)",
    emoji: "🟡",
    primary: "#1D4ED8",
    secondary: "#F59E0B",
    accent: "#FCD34D",
    isDual: true,
    className: "theme-gold-navy",
  },
  {
    id: "emerald-gold",
    name: "ZÜMRÜT-ALTIN",
    label: "ZÜMRÜT-ALTIN (Zümrüt · Altın)",
    emoji: "🟢",
    primary: "#059669",
    secondary: "#EAB308",
    accent: "#FDE047",
    isDual: true,
    className: "theme-emerald-gold",
  },
  {
    id: "ocean-mint",
    name: "OKYANUS-NANE",
    label: "OKYANUS-NANE (Mavi · Nane)",
    emoji: "🔵",
    primary: "#2563EB",
    secondary: "#14B8A6",
    accent: "#5EEAD4",
    isDual: true,
    className: "theme-ocean-mint",
  },
  {
    id: "copper-teal",
    name: "BAKIR-TURKUAZ",
    label: "BAKIR-TURKUAZ (Bakır · Turkuaz)",
    emoji: "🟤",
    primary: "#C2612B",
    secondary: "#0D9488",
    accent: "#5EEAD4",
    isDual: true,
    className: "theme-copper-teal",
  },
];

const THEME_EN_NAMES: Record<string, { name: string; label: string }> = {
  purple: { name: "PURPLE", label: "PURPLE (Violet)" },
  green: { name: "GREEN", label: "GREEN (Emerald)" },
  blue: { name: "BLUE", label: "BLUE (Ocean)" },
  pink: { name: "PINK", label: "PINK (Neon Pink)" },
  orange: { name: "AMBER", label: "AMBER (Gold/Orange)" },
  cyan: { name: "CYAN", label: "CYAN (Cyber Cyan)" },
  coral: { name: "CORAL", label: "CORAL (Coral Red)" },
  indigo: { name: "INDIGO", label: "INDIGO (Deep Indigo)" },
  yellow: { name: "YELLOW", label: "YELLOW (Bright Yellow)" },
  copper: { name: "COPPER", label: "COPPER (Metallic Copper)" },
  slate: { name: "SLATE", label: "SLATE (Graphite Slate)" },
  sunset: { name: "SUNSET", label: "SUNSET (Orange · Pink)" },
  "gold-navy": { name: "NAVY-GOLD", label: "NAVY-GOLD (Navy · Gold)" },
  "emerald-gold": { name: "EMERALD-GOLD", label: "EMERALD-GOLD (Emerald · Gold)" },
  "ocean-mint": { name: "OCEAN-MINT", label: "OCEAN-MINT (Blue · Mint)" },
  "copper-teal": { name: "COPPER-TEAL", label: "COPPER-TEAL (Copper · Teal)" },
};

export const getLocalizedThemeName = (theme: ColorTheme, language?: string): string => {
  if (language === "en") return THEME_EN_NAMES[theme.id]?.name || theme.name;
  return theme.name;
};

export const getLocalizedThemeLabel = (theme: ColorTheme, language?: string): string => {
  if (language === "en") return THEME_EN_NAMES[theme.id]?.label || theme.label;
  return theme.label;
};

export const getThemeById = (id?: string): ColorTheme => {
  const defaultTheme = COLOR_THEMES.find((t) => t.id === "indigo") || COLOR_THEMES[7];
  if (!id || id === "default") return defaultTheme;
  if (id === "amber") return COLOR_THEMES.find((t) => t.id === "orange") || defaultTheme;
  if (id === "emerald") return COLOR_THEMES.find((t) => t.id === "green") || defaultTheme;
  if (id === "ocean") return COLOR_THEMES.find((t) => t.id === "blue") || defaultTheme;
  const found = COLOR_THEMES.find((t) => t.id === id);
  return found || defaultTheme;
};

interface ThemeContextType {
  colorTheme: string;
  activeTheme: ColorTheme;
  setColorTheme: (themeId: string) => void;
  themes: ColorTheme[];
}

const ThemeContext = createContext<ThemeContextType>({
  colorTheme: "indigo",
  activeTheme: COLOR_THEMES[7],
  setColorTheme: () => {},
  themes: COLOR_THEMES,
});

export const applyThemeToDom = (themeId: string) => {
  const theme = getThemeById(themeId);
  const allThemeClasses = [
    "theme-default",
    ...COLOR_THEMES.map((t) => t.className),
  ];

  allThemeClasses.forEach((cls) => {
    document.documentElement.classList.remove(cls);
    document.body.classList.remove(cls);
  });

  document.documentElement.classList.add(theme.className);
  document.body.classList.add(theme.className);

  const secondary = theme.secondary || theme.accent;
  const gradient = theme.isDual && theme.secondary
    ? `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`
    : `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`;

  // Set CSS variables on root element
  document.documentElement.style.setProperty("--theme-primary", theme.primary);
  document.documentElement.style.setProperty("--theme-secondary", secondary);
  document.documentElement.style.setProperty("--theme-accent", theme.accent);
  document.documentElement.style.setProperty("--theme-gradient", gradient);
  document.documentElement.style.setProperty("--theme-glow", `${theme.primary}40`);

  // Update theme-color meta tag for mobile browsers and PWA
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", theme.primary);
  }
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [colorTheme, setColorThemeState] = useState<string>(() => {
    return localStorage.getItem("colorTheme") || "indigo";
  });

  const activeTheme = getThemeById(colorTheme);

  const setColorTheme = (themeId: string) => {
    setColorThemeState(themeId);
    localStorage.setItem("colorTheme", themeId);
    applyThemeToDom(themeId);
  };

  useEffect(() => {
    applyThemeToDom(colorTheme);
  }, [colorTheme]);

  return (
    <ThemeContext.Provider value={{ colorTheme, activeTheme, setColorTheme, themes: COLOR_THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
