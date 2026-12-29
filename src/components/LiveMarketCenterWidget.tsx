import React, { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Clock,
  Coins,
  DollarSign,
  ExternalLink,
  Lightbulb,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X
} from "lucide-react";
import { useCurrency } from "../utils/CurrencyContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../utils/themeContext";
import { auth, onAuthStateChanged } from "../utils/firebase";
import {
  AssetDefinition,
  AssetQuote,
  calculateAssetPosition,
  CustomWatchlistAsset,
  DEFAULT_BIST_ASSETS,
  DEFAULT_CRYPTO_ASSETS,
  DEFAULT_FOREX_ASSETS,
  DEFAULT_GOLD_ASSETS,
  fetchBistQuotes,
  fetchCryptoQuotes,
  fetchMarketNews,
  getCachedBistQuotes,
  getCachedCryptoQuotes,
  getCachedMarketNews,
  getLocalizedMarketDisclaimer,
  getLocalizedMarketTips,
  InvestmentSide,
  InvestmentTransaction,
  loadLocalPortfolioState,
  loadPortfolioStateFromCloud,
  localizeAssetName,
  localizeUnitLabel,
  MarketNewsItem,
  MarketTabId,
  savePortfolioState
} from "../utils/portfolioService";

interface LiveMarketCenterWidgetProps {
  onAskAI?: (prompt: string) => void;
  className?: string;
  showConverter?: boolean;
  triggerToast?: (msg: string) => void;
}

interface MarketThemePalette {
  shell: string;
  panel: string;
  card: string;
  cardBorder: string;
  iconBox: string;
  iconText: string;
  activeTab: string;
  inactiveTab: string;
  tabBar: string;
  btnSecondary: string;
  btnPrimary: string;
  btnAccent: string;
  input: string;
  divider: string;
  mutedText: string;
  subtleText: string;
  headingAccent: string;
  modalBg: string;
  pillLive: string;
}

const THEME_PALETTES: Record<string, MarketThemePalette> = {
  purple: {
    shell: "border-purple-500/35 bg-gradient-to-br from-[#190d2e] via-[#21123a] to-[#120922]",
    panel: "border-purple-500/25 bg-[#120924]/85",
    card: "bg-gradient-to-br from-[#241340]/95 to-[#160b29]/95",
    cardBorder: "border-purple-500/25 hover:border-amber-400/45",
    iconBox: "bg-purple-500/20 border-purple-400/35",
    iconText: "text-purple-200",
    activeTab: "bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white border-amber-400/40 shadow-md shadow-purple-950/60",
    inactiveTab: "text-purple-200/75 hover:text-white hover:bg-purple-500/15 border-transparent",
    tabBar: "bg-[#110820] border-purple-500/25",
    btnSecondary: "bg-purple-500/15 hover:bg-purple-500/25 border-purple-400/35 text-purple-100",
    btnPrimary: "bg-purple-500/25 hover:bg-purple-500/35 border-purple-400/40 text-white",
    btnAccent: "bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400 text-white",
    input: "bg-purple-950/75 border-purple-500/35 text-white placeholder-purple-200/40 focus:border-amber-400",
    divider: "border-purple-500/20",
    mutedText: "text-purple-200/75",
    subtleText: "text-purple-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-purple-500/45 bg-gradient-to-br from-[#1d0e36] via-[#170b2b] to-[#0f061d]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  green: {
    shell: "border-emerald-500/35 bg-gradient-to-br from-[#062319] via-[#082b20] to-[#041711]",
    panel: "border-emerald-500/25 bg-[#041912]/85",
    card: "bg-gradient-to-br from-[#0b3124]/95 to-[#061e16]/95",
    cardBorder: "border-emerald-500/25 hover:border-amber-400/45",
    iconBox: "bg-emerald-500/20 border-emerald-400/35",
    iconText: "text-emerald-200",
    activeTab: "bg-gradient-to-r from-emerald-600 to-teal-500 text-white border-amber-400/40 shadow-md shadow-emerald-950/60",
    inactiveTab: "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15 border-transparent",
    tabBar: "bg-[#041811] border-emerald-500/25",
    btnSecondary: "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-100",
    btnPrimary: "bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white",
    input: "bg-emerald-950/75 border-emerald-500/35 text-white placeholder-emerald-200/40 focus:border-amber-400",
    divider: "border-emerald-500/20",
    mutedText: "text-emerald-200/75",
    subtleText: "text-emerald-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-emerald-500/45 bg-gradient-to-br from-[#07261c] via-[#062018] to-[#041510]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  blue: {
    shell: "border-sky-500/35 bg-gradient-to-br from-[#081d33] via-[#0b2744] to-[#051324]",
    panel: "border-sky-500/25 bg-[#061627]/85",
    card: "bg-gradient-to-br from-[#0d2d4e]/95 to-[#081d33]/95",
    cardBorder: "border-sky-500/25 hover:border-amber-400/45",
    iconBox: "bg-sky-500/20 border-sky-400/35",
    iconText: "text-sky-200",
    activeTab: "bg-gradient-to-r from-sky-600 to-blue-500 text-white border-amber-400/40 shadow-md shadow-sky-950/60",
    inactiveTab: "text-sky-200/75 hover:text-white hover:bg-sky-500/15 border-transparent",
    tabBar: "bg-[#051424] border-sky-500/25",
    btnSecondary: "bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/35 text-sky-100",
    btnPrimary: "bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-sky-600 to-blue-500 hover:from-sky-500 hover:to-blue-400 text-white",
    input: "bg-sky-950/75 border-sky-500/35 text-white placeholder-sky-200/40 focus:border-amber-400",
    divider: "border-sky-500/20",
    mutedText: "text-sky-200/75",
    subtleText: "text-sky-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-sky-500/45 bg-gradient-to-br from-[#09223b] via-[#071b30] to-[#04111f]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  pink: {
    shell: "border-pink-500/35 bg-gradient-to-br from-[#2a0c21] via-[#341028] to-[#1b0715]",
    panel: "border-pink-500/25 bg-[#1f0818]/85",
    card: "bg-gradient-to-br from-[#3a122e]/95 to-[#230a1b]/95",
    cardBorder: "border-pink-500/25 hover:border-amber-400/45",
    iconBox: "bg-pink-500/20 border-pink-400/35",
    iconText: "text-pink-200",
    activeTab: "bg-gradient-to-r from-pink-600 to-rose-500 text-white border-amber-400/40 shadow-md shadow-pink-950/60",
    inactiveTab: "text-pink-200/75 hover:text-white hover:bg-pink-500/15 border-transparent",
    tabBar: "bg-[#1a0714] border-pink-500/25",
    btnSecondary: "bg-pink-500/15 hover:bg-pink-500/25 border-pink-400/35 text-pink-100",
    btnPrimary: "bg-pink-500/20 hover:bg-pink-500/30 border-pink-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white",
    input: "bg-pink-950/75 border-pink-500/35 text-white placeholder-pink-200/40 focus:border-amber-400",
    divider: "border-pink-500/20",
    mutedText: "text-pink-200/75",
    subtleText: "text-pink-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-pink-500/45 bg-gradient-to-br from-[#2f0e25] via-[#260b1e] to-[#170612]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  orange: {
    shell: "border-amber-500/35 bg-gradient-to-br from-[#261807] via-[#301e09] to-[#1a1004]",
    panel: "border-amber-500/25 bg-[#1b1105]/85",
    card: "bg-gradient-to-br from-[#36220a]/95 to-[#211406]/95",
    cardBorder: "border-amber-500/25 hover:border-amber-300/55",
    iconBox: "bg-amber-500/20 border-amber-400/35",
    iconText: "text-amber-200",
    activeTab: "bg-gradient-to-r from-amber-600 to-orange-500 text-white border-amber-300/45 shadow-md shadow-amber-950/60",
    inactiveTab: "text-amber-200/75 hover:text-white hover:bg-amber-500/15 border-transparent",
    tabBar: "bg-[#170e04] border-amber-500/25",
    btnSecondary: "bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/35 text-amber-100",
    btnPrimary: "bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white",
    input: "bg-amber-950/75 border-amber-500/35 text-white placeholder-amber-200/40 focus:border-amber-300",
    divider: "border-amber-500/20",
    mutedText: "text-amber-100/75",
    subtleText: "text-amber-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-amber-500/45 bg-gradient-to-br from-[#2a1a08] via-[#221506] to-[#140c03]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  cyan: {
    shell: "border-cyan-500/35 bg-gradient-to-br from-[#062229] via-[#092d36] to-[#04161b]",
    panel: "border-cyan-500/25 bg-[#051a20]/85",
    card: "bg-gradient-to-br from-[#0b333d]/95 to-[#062027]/95",
    cardBorder: "border-cyan-500/25 hover:border-amber-400/45",
    iconBox: "bg-cyan-500/20 border-cyan-400/35",
    iconText: "text-cyan-200",
    activeTab: "bg-gradient-to-r from-cyan-600 to-teal-500 text-white border-amber-400/40 shadow-md shadow-cyan-950/60",
    inactiveTab: "text-cyan-200/75 hover:text-white hover:bg-cyan-500/15 border-transparent",
    tabBar: "bg-[#04151a] border-cyan-500/25",
    btnSecondary: "bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/35 text-cyan-100",
    btnPrimary: "bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-white",
    input: "bg-cyan-950/75 border-cyan-500/35 text-white placeholder-cyan-200/40 focus:border-amber-400",
    divider: "border-cyan-500/20",
    mutedText: "text-cyan-200/75",
    subtleText: "text-cyan-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-cyan-500/45 bg-gradient-to-br from-[#07262e] via-[#061f26] to-[#031317]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  coral: {
    shell: "border-rose-500/35 bg-gradient-to-br from-[#2a0e16] via-[#34121c] to-[#1b080e]",
    panel: "border-rose-500/25 bg-[#1e0a10]/85",
    card: "bg-gradient-to-br from-[#3a1420]/95 to-[#240c14]/95",
    cardBorder: "border-rose-500/25 hover:border-amber-400/45",
    iconBox: "bg-rose-500/20 border-rose-400/35",
    iconText: "text-rose-200",
    activeTab: "bg-gradient-to-r from-rose-600 to-pink-500 text-white border-amber-400/40 shadow-md shadow-rose-950/60",
    inactiveTab: "text-rose-200/75 hover:text-white hover:bg-rose-500/15 border-transparent",
    tabBar: "bg-[#19080d] border-rose-500/25",
    btnSecondary: "bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/35 text-rose-100",
    btnPrimary: "bg-rose-500/20 hover:bg-rose-500/30 border-rose-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-rose-600 to-pink-500 hover:from-rose-500 hover:to-pink-400 text-white",
    input: "bg-rose-950/75 border-rose-500/35 text-white placeholder-rose-200/40 focus:border-amber-400",
    divider: "border-rose-500/20",
    mutedText: "text-rose-200/75",
    subtleText: "text-rose-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-rose-500/45 bg-gradient-to-br from-[#2f1019] via-[#260c14] to-[#17070c]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  yellow: {
    shell: "border-yellow-500/35 bg-gradient-to-br from-[#241f06] via-[#2e2709] to-[#181404]",
    panel: "border-yellow-500/25 bg-[#1b1705]/85",
    card: "bg-gradient-to-br from-[#342c0a]/95 to-[#201b06]/95",
    cardBorder: "border-yellow-500/25 hover:border-yellow-300/55",
    iconBox: "bg-yellow-500/20 border-yellow-400/35",
    iconText: "text-yellow-200",
    activeTab: "bg-gradient-to-r from-yellow-500 to-amber-500 text-slate-950 border-yellow-300/50 shadow-md shadow-yellow-950/60",
    inactiveTab: "text-yellow-200/75 hover:text-white hover:bg-yellow-500/15 border-transparent",
    tabBar: "bg-[#171304] border-yellow-500/25",
    btnSecondary: "bg-yellow-500/15 hover:bg-yellow-500/25 border-yellow-400/35 text-yellow-100",
    btnPrimary: "bg-yellow-500/20 hover:bg-yellow-500/30 border-yellow-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-slate-950",
    input: "bg-yellow-950/75 border-yellow-500/35 text-white placeholder-yellow-200/40 focus:border-yellow-300",
    divider: "border-yellow-500/20",
    mutedText: "text-yellow-100/75",
    subtleText: "text-yellow-200/55",
    headingAccent: "text-yellow-300",
    modalBg: "border-yellow-500/45 bg-gradient-to-br from-[#292308] via-[#211c06] to-[#141103]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  copper: {
    shell: "border-orange-600/35 bg-gradient-to-br from-[#261309] via-[#31190c] to-[#190c06]",
    panel: "border-orange-600/25 bg-[#1d0e07]/85",
    card: "bg-gradient-to-br from-[#3a1d0f]/95 to-[#221109]/95",
    cardBorder: "border-orange-600/25 hover:border-orange-400/50",
    iconBox: "bg-orange-600/20 border-orange-400/35",
    iconText: "text-orange-200",
    activeTab: "bg-gradient-to-r from-[#C2612B] to-[#9A471E] text-white border-orange-300/45 shadow-md shadow-orange-950/60",
    inactiveTab: "text-orange-200/75 hover:text-white hover:bg-orange-600/15 border-transparent",
    tabBar: "bg-[#170b05] border-orange-600/25",
    btnSecondary: "bg-orange-600/15 hover:bg-orange-600/25 border-orange-400/35 text-orange-100",
    btnPrimary: "bg-orange-600/20 hover:bg-orange-600/30 border-orange-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-[#C2612B] to-[#9A471E] hover:from-[#D47038] hover:to-[#B55423] text-white",
    input: "bg-[#2e170b] border-orange-600/35 text-white placeholder-orange-200/40 focus:border-orange-400",
    divider: "border-orange-600/20",
    mutedText: "text-orange-100/75",
    subtleText: "text-orange-200/55",
    headingAccent: "text-orange-300",
    modalBg: "border-orange-600/45 bg-gradient-to-br from-[#2b150a] via-[#221008] to-[#140904]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  slate: {
    shell: "border-slate-500/35 bg-gradient-to-br from-[#141a24] via-[#1b2230] to-[#0c1017]",
    panel: "border-slate-500/25 bg-[#10151e]/85",
    card: "bg-gradient-to-br from-[#222b3b]/95 to-[#141a24]/95",
    cardBorder: "border-slate-500/30 hover:border-slate-300/45",
    iconBox: "bg-slate-500/20 border-slate-400/35",
    iconText: "text-slate-200",
    activeTab: "bg-gradient-to-r from-slate-600 to-slate-500 text-white border-slate-300/40 shadow-md shadow-black/50",
    inactiveTab: "text-slate-300/75 hover:text-white hover:bg-slate-500/15 border-transparent",
    tabBar: "bg-[#0d1118] border-slate-500/25",
    btnSecondary: "bg-slate-500/15 hover:bg-slate-500/25 border-slate-400/35 text-slate-100",
    btnPrimary: "bg-slate-500/20 hover:bg-slate-500/30 border-slate-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-slate-600 to-slate-500 hover:from-slate-500 hover:to-slate-400 text-white",
    input: "bg-slate-900/80 border-slate-500/35 text-white placeholder-slate-400/50 focus:border-slate-300",
    divider: "border-slate-500/20",
    mutedText: "text-slate-200/75",
    subtleText: "text-slate-300/55",
    headingAccent: "text-slate-200",
    modalBg: "border-slate-500/45 bg-gradient-to-br from-[#19202d] via-[#131922] to-[#0a0e14]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  sunset: {
    shell: "border-orange-500/35 bg-gradient-to-br from-[#2a120d] via-[#2e1022] to-[#1a0814]",
    panel: "border-pink-500/25 bg-[#1e0b16]/85",
    card: "bg-gradient-to-br from-[#3b1622]/95 to-[#240d18]/95",
    cardBorder: "border-orange-500/25 hover:border-pink-400/45",
    iconBox: "bg-gradient-to-br from-orange-500/25 to-pink-500/25 border-orange-400/35",
    iconText: "text-orange-200",
    activeTab: "bg-gradient-to-r from-orange-500 to-pink-500 text-white border-orange-300/40 shadow-md shadow-pink-950/60",
    inactiveTab: "text-orange-200/75 hover:text-white hover:bg-pink-500/15 border-transparent",
    tabBar: "bg-[#190912] border-pink-500/25",
    btnSecondary: "bg-pink-500/15 hover:bg-pink-500/25 border-pink-400/35 text-pink-100",
    btnPrimary: "bg-orange-500/20 hover:bg-orange-500/30 border-orange-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-orange-500 to-pink-500 hover:from-orange-400 hover:to-pink-400 text-white",
    input: "bg-[#2a101c] border-pink-500/35 text-white placeholder-orange-200/40 focus:border-orange-400",
    divider: "border-pink-500/20",
    mutedText: "text-orange-100/75",
    subtleText: "text-pink-200/55",
    headingAccent: "text-orange-300",
    modalBg: "border-pink-500/45 bg-gradient-to-br from-[#2d1218] via-[#260d1e] to-[#170711]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  "gold-navy": {
    shell: "border-amber-500/35 bg-gradient-to-br from-[#0c1b3e] via-[#13254f] to-[#081229]",
    panel: "border-blue-500/25 bg-[#0a1632]/85",
    card: "bg-gradient-to-br from-[#162d61]/95 to-[#0d1c3d]/95",
    cardBorder: "border-blue-500/30 hover:border-amber-400/55",
    iconBox: "bg-gradient-to-br from-blue-600/25 to-amber-500/25 border-amber-400/35",
    iconText: "text-amber-200",
    activeTab: "bg-gradient-to-r from-blue-700 to-amber-500 text-white border-amber-300/45 shadow-md shadow-blue-950/60",
    inactiveTab: "text-blue-200/75 hover:text-white hover:bg-blue-500/15 border-transparent",
    tabBar: "bg-[#081229] border-amber-500/25",
    btnSecondary: "bg-blue-500/15 hover:bg-blue-500/25 border-blue-400/35 text-blue-100",
    btnPrimary: "bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-blue-700 to-amber-500 hover:from-blue-600 hover:to-amber-400 text-white",
    input: "bg-blue-950/80 border-blue-500/35 text-white placeholder-blue-200/40 focus:border-amber-400",
    divider: "border-amber-500/20",
    mutedText: "text-blue-100/75",
    subtleText: "text-amber-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-amber-500/45 bg-gradient-to-br from-[#0f224d] via-[#0c1b3d] to-[#060f22]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  "emerald-gold": {
    shell: "border-emerald-500/35 bg-gradient-to-br from-[#07241a] via-[#122b18] to-[#051811]",
    panel: "border-emerald-500/25 bg-[#061b14]/85",
    card: "bg-gradient-to-br from-[#0e3627]/95 to-[#092117]/95",
    cardBorder: "border-emerald-500/25 hover:border-yellow-400/50",
    iconBox: "bg-gradient-to-br from-emerald-500/25 to-yellow-500/25 border-yellow-400/35",
    iconText: "text-yellow-200",
    activeTab: "bg-gradient-to-r from-emerald-600 to-yellow-500 text-white border-yellow-300/45 shadow-md shadow-emerald-950/60",
    inactiveTab: "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15 border-transparent",
    tabBar: "bg-[#05150f] border-emerald-500/25",
    btnSecondary: "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-100",
    btnPrimary: "bg-yellow-500/20 hover:bg-yellow-500/30 border-yellow-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-emerald-600 to-yellow-500 hover:from-emerald-500 hover:to-yellow-400 text-white",
    input: "bg-emerald-950/80 border-emerald-500/35 text-white placeholder-emerald-200/40 focus:border-yellow-400",
    divider: "border-emerald-500/20",
    mutedText: "text-emerald-100/75",
    subtleText: "text-yellow-200/55",
    headingAccent: "text-yellow-300",
    modalBg: "border-yellow-500/40 bg-gradient-to-br from-[#0a2b1f] via-[#0e2418] to-[#04120d]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  "ocean-mint": {
    shell: "border-teal-500/35 bg-gradient-to-br from-[#081d3a] via-[#082c34] to-[#051322]",
    panel: "border-teal-500/25 bg-[#061826]/85",
    card: "bg-gradient-to-br from-[#0e324b]/95 to-[#081f2c]/95",
    cardBorder: "border-teal-500/25 hover:border-teal-300/50",
    iconBox: "bg-gradient-to-br from-blue-500/25 to-teal-500/25 border-teal-400/35",
    iconText: "text-teal-200",
    activeTab: "bg-gradient-to-r from-blue-600 to-teal-500 text-white border-teal-300/45 shadow-md shadow-teal-950/60",
    inactiveTab: "text-teal-200/75 hover:text-white hover:bg-teal-500/15 border-transparent",
    tabBar: "bg-[#05131f] border-teal-500/25",
    btnSecondary: "bg-teal-500/15 hover:bg-teal-500/25 border-teal-400/35 text-teal-100",
    btnPrimary: "bg-blue-500/20 hover:bg-blue-500/30 border-blue-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 text-white",
    input: "bg-[#0a2334] border-teal-500/35 text-white placeholder-teal-200/40 focus:border-teal-300",
    divider: "border-teal-500/20",
    mutedText: "text-teal-100/75",
    subtleText: "text-blue-200/55",
    headingAccent: "text-teal-300",
    modalBg: "border-teal-500/45 bg-gradient-to-br from-[#0a2242] via-[#092930] to-[#04111c]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  "copper-teal": {
    shell: "border-teal-500/35 bg-gradient-to-br from-[#26130a] via-[#0d2829] to-[#081718]",
    panel: "border-teal-500/25 bg-[#0f1f20]/85",
    card: "bg-gradient-to-br from-[#2f1a10]/95 to-[#0b2728]/95",
    cardBorder: "border-teal-500/25 hover:border-orange-400/50",
    iconBox: "bg-gradient-to-br from-orange-600/25 to-teal-500/25 border-teal-400/35",
    iconText: "text-teal-200",
    activeTab: "bg-gradient-to-r from-[#C2612B] to-teal-600 text-white border-teal-300/40 shadow-md shadow-teal-950/60",
    inactiveTab: "text-teal-200/75 hover:text-white hover:bg-teal-500/15 border-transparent",
    tabBar: "bg-[#0a1819] border-teal-500/25",
    btnSecondary: "bg-teal-500/15 hover:bg-teal-500/25 border-teal-400/35 text-teal-100",
    btnPrimary: "bg-orange-600/20 hover:bg-orange-600/30 border-orange-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-[#C2612B] to-teal-600 hover:from-[#D47038] hover:to-teal-500 text-white",
    input: "bg-[#122626] border-teal-500/35 text-white placeholder-teal-200/40 focus:border-orange-400",
    divider: "border-teal-500/20",
    mutedText: "text-teal-100/75",
    subtleText: "text-orange-200/55",
    headingAccent: "text-orange-300",
    modalBg: "border-teal-500/45 bg-gradient-to-br from-[#28150c] via-[#0c2627] to-[#061314]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  },
  indigo: {
    shell: "border-indigo-500/35 bg-gradient-to-br from-[#11132e] via-[#171a3e] to-[#0b0c20]",
    panel: "border-indigo-500/25 bg-[#0d0f24]/85",
    card: "bg-gradient-to-br from-[#1a1d47]/95 to-[#10122e]/95",
    cardBorder: "border-indigo-500/25 hover:border-amber-400/45",
    iconBox: "bg-indigo-500/20 border-indigo-400/35",
    iconText: "text-indigo-200",
    activeTab: "bg-gradient-to-r from-indigo-600 to-violet-500 text-white border-amber-400/40 shadow-md shadow-indigo-950/60",
    inactiveTab: "text-indigo-200/75 hover:text-white hover:bg-indigo-500/15 border-transparent",
    tabBar: "bg-[#0a0c1f] border-indigo-500/25",
    btnSecondary: "bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-400/35 text-indigo-100",
    btnPrimary: "bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-400/35 text-white",
    btnAccent: "bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-500 hover:to-violet-400 text-white",
    input: "bg-indigo-950/75 border-indigo-500/35 text-white placeholder-indigo-200/40 focus:border-amber-400",
    divider: "border-indigo-500/20",
    mutedText: "text-indigo-200/75",
    subtleText: "text-indigo-200/55",
    headingAccent: "text-amber-300",
    modalBg: "border-indigo-500/45 bg-gradient-to-br from-[#141738] via-[#10122d] to-[#090a1b]",
    pillLive: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
  }
};

const formatTry = (val: number, maxDecimals = 2): string => {
  if (!Number.isFinite(val)) return "—";
  return `₺${val.toLocaleString("tr-TR", {
    minimumFractionDigits: Math.abs(val) < 10 ? Math.min(2, maxDecimals) : 2,
    maximumFractionDigits: maxDecimals
  })}`;
};

const formatUsd = (val: number): string => {
  if (!Number.isFinite(val)) return "—";
  const dec = val < 2 ? 4 : 2;
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  })}`;
};

const formatQty = (val: number): string => {
  if (!Number.isFinite(val)) return "0";
  return val.toLocaleString("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6
  });
};

const formatShortTime = (stamp: string | null): string => {
  if (!stamp) return "—";
  const m = stamp.match(/(\d{2}:\d{2}:\d{2})/);
  return m ? m[1] : stamp;
};

const getTodayIso = (): string => {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const parseDecimalInput = (raw: string): number => {
  const normalized = raw.trim().replace(/\s+/g, "").replace(",", ".");
  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
};

const getTabItems = (isEn: boolean): Array<{ id: MarketTabId; label: string; shortLabel: string }> =>
  isEn
    ? [
        { id: "forex", label: "Forex", shortLabel: "Forex" },
        { id: "gold", label: "Gold", shortLabel: "Gold" },
        { id: "bist", label: "Stocks (BIST)", shortLabel: "BIST" },
        { id: "crypto", label: "Crypto", shortLabel: "Crypto" }
      ]
    : [
        { id: "forex", label: "Döviz", shortLabel: "Döviz" },
        { id: "gold", label: "Altın", shortLabel: "Altın" },
        { id: "bist", label: "Hisse (BIST)", shortLabel: "BIST" },
        { id: "crypto", label: "Kripto Para", shortLabel: "Kripto" }
      ];

export const LiveMarketCenterWidget: React.FC<LiveMarketCenterWidgetProps> = ({
  onAskAI,
  className = "",
  showConverter = true,
  triggerToast
}) => {
  const {
    rates,
    rateDetails,
    isFetching: isRatesFetching,
    lastUpdated,
    updateRatesFromAPI,
    isStale: isRatesStale,
    hasLiveSnapshot
  } = useCurrency();

  const { activeTheme } = useTheme();
  const { language } = useLanguage();
  const isEn = language === "en";
  const activeLocale = isEn ? "en-US" : "tr-TR";
  const disclaimerText = getLocalizedMarketDisclaimer(language === "en" ? "en" : "tr");
  const marketTips = useMemo(() => getLocalizedMarketTips(language === "en" ? "en" : "tr"), [language]);
  const tabItems = useMemo(() => getTabItems(isEn), [isEn]);
  const p = THEME_PALETTES[activeTheme?.id || "indigo"] || THEME_PALETTES.indigo;

  const [activeTab, setActiveTab] = useState<MarketTabId>("forex");
  const [infoTab, setInfoTab] = useState<"news" | "tips">("news");
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<{ type: "info" | "error" | "success"; text: string } | null>(null);

  // Portfolio state (localStorage + Firebase Firestore sync when logged in)
  const [transactions, setTransactions] = useState<InvestmentTransaction[]>(() => loadLocalPortfolioState().transactions);
  const [customWatchlist, setCustomWatchlist] = useState<CustomWatchlistAsset[]>(() => loadLocalPortfolioState().customWatchlist);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => auth.currentUser?.uid || null);

  // BIST & Crypto live quote caches
  const [bistQuotes, setBistQuotes] = useState<Record<string, AssetQuote>>(() => getCachedBistQuotes());
  const [cryptoQuotes, setCryptoQuotes] = useState<Record<string, AssetQuote>>(() => getCachedCryptoQuotes());
  const [isBistLoading, setIsBistLoading] = useState(false);
  const [isCryptoLoading, setIsCryptoLoading] = useState(false);
  const [isBistStale, setIsBistStale] = useState(false);
  const [isCryptoStale, setIsCryptoStale] = useState(false);
  const [bistFailed, setBistFailed] = useState(false);

  // Market news state
  const [newsItems, setNewsItems] = useState<MarketNewsItem[]>(() => getCachedMarketNews());
  const [isNewsLoading, setIsNewsLoading] = useState(false);
  const [isNewsStale, setIsNewsStale] = useState(false);

  // Custom watchlist add form
  const [showAddAssetForm, setShowAddAssetForm] = useState(false);
  const [newAssetSymbol, setNewAssetSymbol] = useState("");
  const [newAssetName, setNewAssetName] = useState("");
  const [isAddingAsset, setIsAddingAsset] = useState(false);
  const [addAssetError, setAddAssetError] = useState<string | null>(null);

  // Buy / Sell modal state
  const [selectedAsset, setSelectedAsset] = useState<AssetDefinition | null>(null);
  const [tradeSide, setTradeSide] = useState<InvestmentSide>("buy");
  const [tradeQty, setTradeQty] = useState("");
  const [tradeUnitPrice, setTradeUnitPrice] = useState("");
  const [tradeDate, setTradeDate] = useState(getTodayIso());
  const [tradeNote, setTradeNote] = useState("");
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [isSavingTrade, setIsSavingTrade] = useState(false);

  // Converter state
  const [calcAmount, setCalcAmount] = useState<string>("1000");
  const [fromCurr, setFromCurr] = useState<string>("TRY");
  const [toCurr, setToCurr] = useState<string>("USD");

  const showNotice = useCallback(
    (type: "info" | "error" | "success", text: string) => {
      setInlineNotice({ type, text });
      if (triggerToast && type !== "info") {
        triggerToast(text);
      }
    },
    [triggerToast]
  );

  useEffect(() => {
    if (!inlineNotice) return;
    const t = setTimeout(() => setInlineNotice(null), 4500);
    return () => clearTimeout(t);
  }, [inlineNotice]);

  // Load portfolio from localStorage / Firebase when auth state changes
  useEffect(() => {
    let active = true;
    const syncPortfolio = async () => {
      const loaded = await loadPortfolioStateFromCloud();
      if (!active) return;
      setTransactions(loaded.transactions);
      setCustomWatchlist(loaded.customWatchlist);
    };

    syncPortfolio().catch(() => {});

    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUserId(u?.uid || null);
      loadPortfolioStateFromCloud()
        .then((loaded) => {
          if (!active) return;
          setTransactions(loaded.transactions);
          setCustomWatchlist(loaded.customWatchlist);
        })
        .catch(() => {});
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const persistPortfolio = useCallback(
    async (nextTransactions: InvestmentTransaction[], nextWatchlist: CustomWatchlistAsset[]) => {
      setTransactions(nextTransactions);
      setCustomWatchlist(nextWatchlist);
      await savePortfolioState({
        transactions: nextTransactions,
        customWatchlist: nextWatchlist,
        updatedAt: new Date().toISOString()
      });
    },
    []
  );

  const bistAssets = useMemo<AssetDefinition[]>(() => {
    const custom = customWatchlist
      .filter((a) => a.market === "bist")
      .map((a) => ({ ...a, isCustom: true }));
    return [...DEFAULT_BIST_ASSETS, ...custom];
  }, [customWatchlist]);

  const cryptoAssets = useMemo<AssetDefinition[]>(() => {
    const custom = customWatchlist
      .filter((a) => a.market === "crypto")
      .map((a) => ({ ...a, isCustom: true }));
    return [...DEFAULT_CRYPTO_ASSETS, ...custom];
  }, [customWatchlist]);

  const allAssets = useMemo<AssetDefinition[]>(
    () => [...DEFAULT_FOREX_ASSETS, ...DEFAULT_GOLD_ASSETS, ...bistAssets, ...cryptoAssets],
    [bistAssets, cryptoAssets]
  );

  const visibleAssets = useMemo<AssetDefinition[]>(() => {
    switch (activeTab) {
      case "forex":
        return DEFAULT_FOREX_ASSETS;
      case "gold":
        return DEFAULT_GOLD_ASSETS;
      case "bist":
        return bistAssets;
      case "crypto":
        return cryptoAssets;
    }
  }, [activeTab, bistAssets, cryptoAssets]);

  const usdRate = rates.USD && rates.USD > 0 ? rates.USD : 0;

  const refreshBist = useCallback(async (extraSymbols: string[] = []) => {
    const syms = Array.from(new Set([...bistAssets.map((a) => a.symbol), ...extraSymbols]));
    setIsBistLoading(true);
    setBistFailed(false);
    try {
      const { quotes, stale, failed } = await fetchBistQuotes(syms);
      setBistQuotes(quotes);
      setIsBistStale(stale);
      const hasAnyPrice = syms.some((s) => quotes[s]?.priceTry > 0);
      setBistFailed(Boolean(failed) && !hasAnyPrice);
      return quotes;
    } finally {
      setIsBistLoading(false);
    }
  }, [bistAssets]);

  const refreshCrypto = useCallback(
    async (extraSymbols: string[] = []) => {
      const syms = Array.from(new Set([...cryptoAssets.map((a) => a.symbol), ...extraSymbols]));
      setIsCryptoLoading(true);
      try {
        const { quotes, stale } = await fetchCryptoQuotes(syms, usdRate);
        setCryptoQuotes(quotes);
        setIsCryptoStale(stale);
        return quotes;
      } finally {
        setIsCryptoLoading(false);
      }
    },
    [cryptoAssets, usdRate]
  );

  const refreshNews = useCallback(async () => {
    setIsNewsLoading(true);
    try {
      const { items, stale } = await fetchMarketNews();
      setNewsItems(items);
      setIsNewsStale(stale);
    } finally {
      setIsNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    const hasBistPositions = transactions.some((t) => t.market === "bist");
    if (activeTab === "bist" || hasBistPositions) {
      refreshBist().catch(() => {});
    }
  }, [activeTab, transactions.length, refreshBist]);

  useEffect(() => {
    const hasCryptoPositions = transactions.some((t) => t.market === "crypto");
    if (activeTab === "crypto" || hasCryptoPositions) {
      refreshCrypto().catch(() => {});
    }
  }, [activeTab, transactions.length, refreshCrypto]);

  useEffect(() => {
    refreshNews().catch(() => {});
  }, [refreshNews]);

  const getAssetQuote = useCallback(
    (asset: AssetDefinition): AssetQuote => {
      if (asset.market === "forex") {
        const sell = rates[asset.id];
        const detail = rateDetails[asset.id];
        const priceTry = sell && sell > 0 ? sell : (detail?.selling || 0);
        return {
          symbol: asset.symbol,
          priceTry,
          buyingTry: detail?.buying && detail.buying > 0 ? detail.buying : undefined,
          sellingTry: detail?.selling && detail.selling > 0 ? detail.selling : undefined,
          changePct: detail ? detail.change : null,
          updatedAt: lastUpdated,
          stale: isRatesStale
        };
      }

      if (asset.market === "gold") {
        if (asset.id === "GOLD_ONS") {
          const onsUsd = rates.GOLD_ONS && rates.GOLD_ONS > 0 ? rates.GOLD_ONS : 0;
          const detail = rateDetails.GOLD_ONS;
          const priceTry = onsUsd > 0 && usdRate > 0 ? onsUsd * usdRate : 0;
          return {
            symbol: asset.symbol,
            priceUsd: onsUsd > 0 ? onsUsd : undefined,
            priceTry,
            changePct: detail ? detail.change : null,
            updatedAt: lastUpdated,
            stale: isRatesStale
          };
        }
        const sell = rates[asset.id];
        const detail = rateDetails[asset.id];
        const priceTry = sell && sell > 0 ? sell : (detail?.selling || 0);
        return {
          symbol: asset.symbol,
          priceTry,
          buyingTry: detail?.buying && detail.buying > 0 ? detail.buying : undefined,
          sellingTry: detail?.selling && detail.selling > 0 ? detail.selling : undefined,
          changePct: detail ? detail.change : null,
          updatedAt: lastUpdated,
          stale: isRatesStale
        };
      }

      if (asset.market === "bist") {
        const q = bistQuotes[asset.symbol];
        if (q && q.priceTry > 0) return q;
        return { symbol: asset.symbol, priceTry: 0, changePct: null, updatedAt: null, stale: false };
      }

      const cq = cryptoQuotes[asset.symbol];
      if (cq && (cq.priceTry > 0 || (cq.priceUsd && cq.priceUsd > 0))) {
        const priceTry = cq.priceUsd && usdRate > 0 ? cq.priceUsd * usdRate : cq.priceTry;
        return { ...cq, priceTry };
      }
      const ctxUsd = rates[`${asset.symbol}_USD`] || 0;
      const ctxTry = rates[`${asset.symbol}_TRY`] || (ctxUsd > 0 && usdRate > 0 ? ctxUsd * usdRate : 0);
      const ctxDetail = rateDetails[asset.symbol];
      if (ctxTry > 0) {
        return {
          symbol: asset.symbol,
          priceUsd: ctxUsd > 0 ? ctxUsd : undefined,
          priceTry: ctxTry,
          changePct: ctxDetail ? ctxDetail.change : null,
          updatedAt: lastUpdated,
          stale: isRatesStale
        };
      }
      return { symbol: asset.symbol, priceTry: 0, changePct: null, updatedAt: null, stale: false };
    },
    [rates, rateDetails, lastUpdated, isRatesStale, usdRate, bistQuotes, cryptoQuotes]
  );

  const portfolioSummary = useMemo(() => {
    const assetIds = Array.from(new Set(transactions.map((t) => t.assetId)));
    let totalInvested = 0;
    let totalCurrentValue = 0;
    let totalRealizedPnl = 0;
    let totalUnrealizedPnl = 0;
    let totalBoughtAll = 0;
    let openPositions = 0;

    for (const id of assetIds) {
      const def = allAssets.find((a) => a.id === id);
      const livePrice = def ? getAssetQuote(def).priceTry : 0;
      const pos = calculateAssetPosition(id, transactions, livePrice);
      if (pos.quantityHeld > 0) {
        openPositions++;
        totalInvested += pos.totalInvested;
        if (pos.hasLivePrice) {
          totalCurrentValue += pos.currentValue;
          totalUnrealizedPnl += pos.unrealizedPnl;
        } else {
          totalCurrentValue += pos.totalInvested;
        }
      }
      totalRealizedPnl += pos.realizedPnl;
      totalBoughtAll += pos.totalBoughtAmount;
    }

    const netPnl = totalUnrealizedPnl + totalRealizedPnl;
    const marginPct =
      totalInvested > 0
        ? (totalUnrealizedPnl / totalInvested) * 100
        : totalBoughtAll > 0
        ? (totalRealizedPnl / totalBoughtAll) * 100
        : 0;

    return {
      hasTrades: transactions.length > 0,
      openPositions,
      totalInvested,
      totalCurrentValue,
      totalRealizedPnl,
      netPnl,
      marginPct
    };
  }, [transactions, allAssets, getAssetQuote]);

  const handleManualRefresh = async () => {
    setIsManualRefreshing(true);
    try {
      const [ratesOk] = await Promise.all([
        updateRatesFromAPI(true),
        activeTab === "bist" || transactions.some((t) => t.market === "bist") ? refreshBist() : Promise.resolve(null),
        activeTab === "crypto" || transactions.some((t) => t.market === "crypto") ? refreshCrypto() : Promise.resolve(null),
        refreshNews()
      ]);
      if (ratesOk) {
        showNotice("success", isEn ? "Market data updated." : "Piyasa verileri güncellendi.");
      } else {
        showNotice("info", isEn ? "Keeping last valid prices due to a connection error." : "Bağlantı hatası nedeniyle son geçerli fiyatlar korunuyor.");
      }
    } finally {
      setIsManualRefreshing(false);
    }
  };

  const handleAddCustomAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddAssetError(null);

    if (activeTab !== "bist" && activeTab !== "crypto") return;

    const rawSym = newAssetSymbol.trim().toUpperCase().replace(/\.IS$|USDT$/i, "");
    if (!/^[A-Z0-9]{2,12}$/.test(rawSym)) {
      setAddAssetError(isEn ? "Enter a valid symbol (e.g. TCELL, LINK)." : "Geçerli bir sembol girin (örn. TCELL, LINK).");
      return;
    }

    const prefix = activeTab === "bist" ? "BIST" : "CRYPTO";
    const assetId = `${prefix}:${rawSym}`;
    if (allAssets.some((a) => a.id === assetId)) {
      setAddAssetError(isEn ? `${rawSym} is already in your watchlist.` : `${rawSym} zaten takip listenizde bulunuyor.`);
      return;
    }

    setIsAddingAsset(true);
    try {
      if (activeTab === "bist") {
        const fetched = await fetchBistQuotes([rawSym]);
        setBistQuotes(fetched.quotes);
        if (!fetched.quotes[rawSym] || fetched.quotes[rawSym].priceTry <= 0) {
          setAddAssetError(isEn ? `No live price found for BIST:${rawSym}. Please check the symbol.` : `BIST:${rawSym} için canlı fiyat bulunamadı. Sembolü kontrol edin.`);
          return;
        }
      } else {
        const fetched = await fetchCryptoQuotes([rawSym], usdRate);
        setCryptoQuotes(fetched.quotes);
        if (!fetched.quotes[rawSym] || (!fetched.quotes[rawSym].priceUsd && fetched.quotes[rawSym].priceTry <= 0)) {
          setAddAssetError(isEn ? `${rawSym}/USDT pair not found. Please check the symbol.` : `${rawSym}/USDT çifti bulunamadı. Sembolü kontrol edin.`);
          return;
        }
      }

      const newEntry: CustomWatchlistAsset = {
        id: assetId,
        symbol: rawSym,
        name: newAssetName.trim() || (activeTab === "bist" ? (isEn ? `${rawSym} Stock` : `${rawSym} Hisse`) : (isEn ? `${rawSym} Crypto` : `${rawSym} Kripto`)),
        market: activeTab,
        unitLabel: activeTab === "bist" ? "1 Pay" : "1 Adet",
        addedAt: Date.now()
      };

      await persistPortfolio(transactions, [...customWatchlist, newEntry]);
      setNewAssetSymbol("");
      setNewAssetName("");
      setShowAddAssetForm(false);
      showNotice("success", isEn ? `${rawSym} added to watchlist.` : `${rawSym} takip listesine eklendi.`);
    } finally {
      setIsAddingAsset(false);
    }
  };

  const handleRemoveCustomAsset = async (asset: AssetDefinition) => {
    const nextWatchlist = customWatchlist.filter((a) => a.id !== asset.id);
    await persistPortfolio(transactions, nextWatchlist);
    showNotice("info", isEn ? `${asset.symbol} removed from watchlist.` : `${asset.symbol} takip listesinden çıkarıldı.`);
  };

  const openTradeModal = (asset: AssetDefinition) => {
    const q = getAssetQuote(asset);
    setSelectedAsset(asset);
    setTradeSide("buy");
    setTradeQty("");
    setTradeUnitPrice(q.priceTry > 0 ? String(Number(q.priceTry.toFixed(q.priceTry < 10 ? 4 : 2))) : "");
    setTradeDate(getTodayIso());
    setTradeNote("");
    setTradeError(null);
  };

  const closeTradeModal = () => {
    setSelectedAsset(null);
    setTradeError(null);
  };

  const selectedAssetQuote = useMemo(
    () => (selectedAsset ? getAssetQuote(selectedAsset) : null),
    [selectedAsset, getAssetQuote]
  );

  const selectedAssetPosition = useMemo(
    () =>
      selectedAsset
        ? calculateAssetPosition(selectedAsset.id, transactions, selectedAssetQuote?.priceTry || 0)
        : null,
    [selectedAsset, transactions, selectedAssetQuote]
  );

  const selectedAssetHistory = useMemo(
    () =>
      selectedAsset
        ? transactions
            .filter((t) => t.assetId === selectedAsset.id)
            .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt))
        : [],
    [selectedAsset, transactions]
  );

  const handleSaveTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    setTradeError(null);

    const qty = parseDecimalInput(tradeQty);
    const price = parseDecimalInput(tradeUnitPrice);

    if (!Number.isFinite(qty) || qty <= 0) {
      setTradeError(isEn ? "Please enter a valid quantity greater than 0." : "Lütfen 0'dan büyük geçerli bir miktar girin.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setTradeError(isEn ? "Please enter a valid unit price (₺)." : "Lütfen geçerli bir birim fiyat (₺) girin.");
      return;
    }
    if (!tradeDate) {
      setTradeError(isEn ? "Please select a transaction date." : "Lütfen işlem tarihini seçin.");
      return;
    }

    if (tradeSide === "sell") {
      const held = selectedAssetPosition?.quantityHeld || 0;
      if (qty > held + 1e-9) {
        setTradeError(isEn ? `Insufficient quantity (${formatQty(held)}). Enter a lower sell amount.` : `Mevcut miktar (${formatQty(held)}) yetersiz. Daha düşük bir satış miktarı girin.`);
        return;
      }
    }

    setIsSavingTrade(true);
    try {
      const newTx: InvestmentTransaction = {
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        assetId: selectedAsset.id,
        symbol: selectedAsset.symbol,
        name: selectedAsset.name,
        market: selectedAsset.market,
        side: tradeSide,
        quantity: qty,
        unitPrice: price,
        date: tradeDate,
        note: tradeNote.trim() || undefined,
        createdAt: Date.now()
      };

      await persistPortfolio([newTx, ...transactions], customWatchlist);
      setTradeQty("");
      setTradeNote("");
      showNotice(
        "success",
        isEn
          ? `${selectedAsset.symbol} ${tradeSide === "buy" ? "buy" : "sell"} record added.`
          : `${selectedAsset.symbol} ${tradeSide === "buy" ? "alış" : "satış"} kaydı eklendi.`
      );
    } catch {
      setTradeError(isEn ? "An error occurred while saving. Please try again." : "Kayıt sırasında bir sorun oluştu. Lütfen tekrar deneyin.");
    } finally {
      setIsSavingTrade(false);
    }
  };

  const handleDeleteTrade = async (txId: string) => {
    const next = transactions.filter((t) => t.id !== txId);
    await persistPortfolio(next, customWatchlist);
    showNotice("info", isEn ? "Transaction deleted." : "İşlem kaydı silindi.");
  };

  const converterOptions = useMemo(
    () => [
      { id: "TRY", label: "TRY (₺)" },
      { id: "USD", label: "USD ($)" },
      { id: "EUR", label: "EUR (€)" },
      { id: "GBP", label: "GBP (£)" },
      { id: "CHF", label: "CHF" },
      { id: "GOLD_GRAM", label: isEn ? "Gram Gold" : "Gram Altın" },
      { id: "GOLD_CEYREK", label: isEn ? "Quarter Gold" : "Çeyrek Altın" }
    ],
    [isEn]
  );

  const getRateTry = useCallback(
    (code: string): number => {
      if (code === "TRY") return 1;
      const val = rates[code];
      return val && val > 0 ? val : 0;
    },
    [rates]
  );

  const convertedAmount = useMemo(() => {
    const amount = parseDecimalInput(calcAmount);
    const fromRate = getRateTry(fromCurr);
    const toRate = getRateTry(toCurr);
    if (!Number.isFinite(amount) || amount < 0 || fromRate <= 0 || toRate <= 0) return null;
    return (amount * fromRate) / toRate;
  }, [calcAmount, fromCurr, toCurr, getRateTry]);

  const anyRefreshing = isManualRefreshing || isRatesFetching || isBistLoading || isCryptoLoading;
  const activeTabStale =
    activeTab === "bist" ? isBistStale : activeTab === "crypto" ? isCryptoStale : isRatesStale;

  const tradePreviewTotal = useMemo(() => {
    const q = parseDecimalInput(tradeQty);
    const pNum = parseDecimalInput(tradeUnitPrice);
    if (!Number.isFinite(q) || !Number.isFinite(pNum) || q <= 0 || pNum <= 0) return null;
    return q * pNum;
  }, [tradeQty, tradeUnitPrice]);

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 shadow-xl shadow-black/40 space-y-3.5 text-white transition-colors duration-300 ${p.shell} ${className}`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${p.iconBox}`}>
              <Activity className="w-4 h-4 text-amber-300" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              {isEn ? "Live Market & Investment Portfolio" : "Canlı Piyasa & Yatırım Portföyü"}
            </h3>
            {hasLiveSnapshot ? (
              activeTabStale ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35">
                  <Clock className="w-2.5 h-2.5" />
                  {isEn ? "LAST DATA" : "SON VERİ"}
                </span>
              ) : (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.pillLive}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isEn ? "LIVE" : "CANLI"}
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-300 border border-slate-400/30">
                {isEn ? "WAITING" : "BEKLENİYOR"}
              </span>
            )}
          </div>
          <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${p.mutedText}`}>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-300/80" />
              {lastUpdated ? (isEn ? `Last updated: ${lastUpdated}` : `Son güncelleme: ${lastUpdated}`) : (isEn ? "Waiting for live rates" : "Canlı kur bekleniyor")}
            </span>
            {currentUserId && (
              <span className="text-emerald-300/90 font-medium">{isEn ? "Cloud backup active" : "Bulut yedekleme aktif"}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={anyRefreshing}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer shrink-0 ${p.btnSecondary}`}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${anyRefreshing ? "animate-spin" : ""}`} />
          <span>{anyRefreshing ? (isEn ? "Refreshing" : "Yenileniyor") : (isEn ? "Refresh" : "Yenile")}</span>
        </button>
      </div>

      {/* Prominent Legal Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-amber-100/95 font-medium">
          {disclaimerText}
        </p>
      </div>

      {/* Inline Feedback Notice */}
      {inlineNotice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium border ${
            inlineNotice.type === "error"
              ? "bg-rose-500/15 border-rose-400/40 text-rose-100"
              : inlineNotice.type === "success"
              ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-100"
              : "bg-amber-500/15 border-amber-400/35 text-amber-100"
          }`}
        >
          <span>{inlineNotice.text}</span>
          <button
            type="button"
            onClick={() => setInlineNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Portfolio KPI Summary */}
      {portfolioSummary.hasTrades && (
        <div className={`rounded-xl border p-3 space-y-2 ${p.panel}`}>
          <div className="flex items-center justify-between">
            <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${p.headingAccent}`}>
              <Wallet className="w-3.5 h-3.5" />
              <span>{isEn ? "Personal Investment Summary" : "Kişisel Yatırım Özeti"}</span>
            </div>
            <span className={`text-[10px] font-semibold ${p.mutedText}`}>
              {isEn ? `${portfolioSummary.openPositions} open assets` : `${portfolioSummary.openPositions} açık varlık`}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className={`rounded-lg border p-2 ${p.card} ${p.divider}`}>
              <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Total Invested" : "Toplam Yatırım"}</div>
              <div className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                {formatTry(portfolioSummary.totalInvested)}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${p.card} ${p.divider}`}>
              <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Current Value" : "Güncel Değer"}</div>
              <div className="text-xs sm:text-sm font-bold text-amber-200 mt-0.5 truncate">
                {formatTry(portfolioSummary.totalCurrentValue)}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${p.card} ${p.divider}`}>
              <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Net P/L" : "Net Kâr/Zarar"}</div>
              <div
                className={`text-xs sm:text-sm font-bold mt-0.5 truncate ${
                  portfolioSummary.netPnl > 0
                    ? "text-emerald-300"
                    : portfolioSummary.netPnl < 0
                    ? "text-rose-300"
                    : "text-slate-200"
                }`}
              >
                {portfolioSummary.netPnl >= 0 ? "+" : ""}
                {formatTry(portfolioSummary.netPnl)}
              </div>
              <div
                className={`text-[10px] font-bold ${
                  portfolioSummary.marginPct > 0
                    ? "text-emerald-400"
                    : portfolioSummary.marginPct < 0
                    ? "text-rose-400"
                    : "text-slate-400"
                }`}
              >
                {portfolioSummary.marginPct >= 0 ? "▲ " : "▼ "}
                {isEn
                  ? `${Math.abs(portfolioSummary.marginPct).toLocaleString(activeLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
                  : `%${Math.abs(portfolioSummary.marginPct).toLocaleString(activeLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </div>
            </div>
          </div>
          {Math.abs(portfolioSummary.totalRealizedPnl) > 0.01 && (
            <div className={`text-[10px] ${p.mutedText}`}>
              {isEn ? "Realized P/L: " : "Gerçekleşen satış kâr/zararı: "}
              <span
                className={`font-bold ${
                  portfolioSummary.totalRealizedPnl >= 0 ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {portfolioSummary.totalRealizedPnl >= 0 ? "+" : ""}
                {formatTry(portfolioSummary.totalRealizedPnl)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4-Market Tab Switcher */}
      <div className={`grid grid-cols-4 gap-1.5 rounded-xl border p-1 ${p.tabBar}`}>
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setShowAddAssetForm(false);
                setAddAssetError(null);
              }}
              className={`px-2 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer truncate border ${
                isActive ? p.activeTab : p.inactiveTab
              }`}
            >
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Custom Watchlist Adder (BIST & Crypto) */}
      {(activeTab === "bist" || activeTab === "crypto") && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-[11px] ${p.mutedText}`}>
              {activeTab === "bist"
                ? (isEn ? "Add BIST stock tickers to your watchlist." : "BIST hisse kodlarını takip listenize ekleyebilirsiniz.")
                : (isEn ? "Add crypto assets with a Binance USDT pair." : "Binance USDT çifti olan kripto varlıkları ekleyebilirsiniz.")}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowAddAssetForm((v) => !v);
                setAddAssetError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{activeTab === "bist" ? (isEn ? "Add Stock" : "Hisse Ekle") : (isEn ? "Add Crypto" : "Kripto Ekle")}</span>
            </button>
          </div>

          {activeTab === "bist" && bistFailed && !isBistLoading && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
              <span>{isEn ? "Could not reach BIST data right now. Check your connection and retry." : "BIST verilerine şu an ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin."}</span>
              <button
                type="button"
                onClick={() => refreshBist()}
                className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold shrink-0 cursor-pointer"
              >
                {isEn ? "Retry" : "Tekrar Dene"}
              </button>
            </div>
          )}

          {showAddAssetForm && (
            <form
              onSubmit={handleAddCustomAsset}
              className={`rounded-xl border p-3 space-y-2.5 ${p.panel}`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newAssetSymbol}
                  onChange={(e) => setNewAssetSymbol(e.target.value.toUpperCase())}
                  placeholder={activeTab === "bist" ? (isEn ? "Symbol (e.g. TCELL)" : "Sembol (örn. TCELL)") : (isEn ? "Symbol (e.g. LINK)" : "Sembol (örn. LINK)")}
                  maxLength={12}
                  className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${p.input}`}
                />
                <input
                  type="text"
                  value={newAssetName}
                  onChange={(e) => setNewAssetName(e.target.value)}
                  placeholder={isEn ? "Display name (optional)" : "Görünen ad (isteğe bağlı)"}
                  maxLength={32}
                  className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${p.input}`}
                />
              </div>
              {addAssetError && (
                <p className="text-[11px] text-rose-300 font-medium">{addAssetError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddAssetForm(false);
                    setAddAssetError(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${p.mutedText} hover:text-white`}
                >
                  {isEn ? "Cancel" : "Vazgeç"}
                </button>
                <button
                  type="submit"
                  disabled={isAddingAsset}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isAddingAsset ? (isEn ? "Checking..." : "Kontrol ediliyor...") : (isEn ? "Add to Watchlist" : "Listeye Ekle")}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Asset Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {visibleAssets.map((asset) => {
          const quote = getAssetQuote(asset);
          const pos = calculateAssetPosition(asset.id, transactions, quote.priceTry);
          const change = quote.changePct;
          const isUp = change !== null && change > 0;
          const isDown = change !== null && change < 0;
          const displayName = localizeAssetName(asset, isEn ? "en" : "tr");
          const displayUnit = localizeUnitLabel(asset.unitLabel, isEn ? "en" : "tr");

          return (
            <div
              key={asset.id}
              className={`rounded-xl border p-3 flex flex-col gap-2.5 transition-colors ${p.card} ${p.cardBorder}`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${p.iconBox}`}>
                    {asset.market === "gold" ? (
                      <Coins className="w-4 h-4 text-amber-300" />
                    ) : asset.market === "forex" ? (
                      <DollarSign className={`w-4 h-4 ${p.iconText}`} />
                    ) : isDown ? (
                      <TrendingDown className="w-4 h-4 text-rose-300" />
                    ) : (
                      <TrendingUp className="w-4 h-4 text-emerald-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white truncate">{displayName}</span>
                      {asset.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomAsset(asset)}
                          title={isEn ? "Remove from list" : "Listeden çıkar"}
                          className={`${p.subtleText} hover:text-rose-300 cursor-pointer shrink-0`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className={`text-[10px] font-medium ${p.subtleText}`}>
                      {asset.symbol} · {displayUnit}
                    </div>
                  </div>
                </div>

                {change !== null ? (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border ${
                      isUp
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                        : isDown
                        ? "bg-rose-500/15 text-rose-300 border-rose-400/30"
                        : "bg-slate-500/15 text-slate-300 border-slate-400/25"
                    }`}
                  >
                    {isUp ? "▲" : isDown ? "▼" : "•"}{" "}
                    {isEn
                      ? `${Math.abs(change).toLocaleString(activeLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
                      : `%${Math.abs(change).toLocaleString(activeLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </span>
                ) : (
                  <span className={`text-[10px] shrink-0 ${p.subtleText}`}>—</span>
                )}
              </div>

              {/* Price & Timestamp */}
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  {quote.priceTry > 0 ? (
                    <>
                      <div className="text-base font-extrabold text-amber-200 tracking-tight">
                        {asset.id === "GOLD_ONS" && quote.priceUsd
                          ? formatUsd(quote.priceUsd)
                          : formatTry(quote.priceTry, asset.market === "forex" ? 4 : 2)}
                      </div>
                      {asset.id === "GOLD_ONS" && quote.priceTry > 0 && (
                        <div className={`text-[10px] ${p.mutedText}`}>≈ {formatTry(quote.priceTry, 2)}</div>
                      )}
                      {asset.market === "crypto" && quote.priceUsd && (
                        <div className={`text-[10px] ${p.mutedText}`}>{formatUsd(quote.priceUsd)}</div>
                      )}
                      {(asset.market === "forex" || asset.market === "gold") &&
                        asset.id !== "GOLD_ONS" &&
                        quote.buyingTry &&
                        quote.sellingTry && (
                          <div className={`text-[10px] mt-0.5 ${p.subtleText}`}>
                            {isEn ? "Buy" : "Alış"} {formatTry(quote.buyingTry, asset.market === "forex" ? 4 : 2)} · {isEn ? "Sell" : "Satış"}{" "}
                            {formatTry(quote.sellingTry, asset.market === "forex" ? 4 : 2)}
                          </div>
                        )}
                    </>
                  ) : (
                    <div className={`text-xs font-semibold ${p.subtleText}`}>
                      {(asset.market === "bist" && isBistLoading) ||
                      (asset.market === "crypto" && isCryptoLoading)
                        ? (isEn ? "Loading..." : "Yükleniyor...")
                        : (isEn ? "Waiting for data" : "Veri bekleniyor")}
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className={`text-[10px] inline-flex items-center gap-1 ${p.subtleText}`}>
                    <Clock className="w-2.5 h-2.5" />
                    <span>{formatShortTime(quote.updatedAt)}</span>
                  </div>
                  {quote.stale && (
                    <div className="text-[9px] text-amber-300/85 font-semibold">{isEn ? "Last valid" : "Son geçerli"}</div>
                  )}
                </div>
              </div>

              {/* Position P/L Strip */}
              {pos.transactionCount > 0 && (
                <div className={`rounded-lg border px-2.5 py-2 space-y-1 text-[10px] ${p.panel}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={p.mutedText}>{isEn ? "Held:" : "Elde:"}</span>
                    <span className="font-bold text-white">{formatQty(pos.quantityHeld)}</span>
                  </div>
                  {pos.quantityHeld > 0 && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className={p.mutedText}>{isEn ? "Avg. Cost:" : "Ort. Maliyet:"}</span>
                        <span className="font-semibold text-white">
                          {formatTry(pos.averageCost, pos.averageCost < 10 ? 4 : 2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={p.mutedText}>{isEn ? "Total / Current:" : "Toplam / Güncel:"}</span>
                        <span className="font-semibold text-amber-200">
                          {formatTry(pos.totalInvested)} / {pos.hasLivePrice ? formatTry(pos.currentValue) : "—"}
                        </span>
                      </div>
                    </>
                  )}
                  <div className={`flex items-center justify-between gap-2 pt-0.5 border-t ${p.divider}`}>
                    <span className={`font-semibold ${p.mutedText}`}>{isEn ? "Net P/L:" : "Net Kâr/Zarar:"}</span>
                    <span
                      className={`font-extrabold ${
                        pos.netPnl > 0 ? "text-emerald-300" : pos.netPnl < 0 ? "text-rose-300" : "text-slate-200"
                      }`}
                    >
                      {pos.netPnl >= 0 ? "+" : ""}
                      {formatTry(pos.netPnl)} ({pos.marginPct >= 0 ? "+" : ""}
                      {pos.marginPct.toLocaleString(activeLocale, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                      %)
                    </span>
                  </div>
                </div>
              )}

              {/* Card Action Row */}
              <div className="flex items-center gap-2 pt-0.5 mt-auto">
                <button
                  type="button"
                  onClick={() => openTradeModal(asset)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${p.btnPrimary}`}
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isEn ? "Add Buy / Sell" : "Alım / Satım Ekle"}</span>
                </button>
                {onAskAI && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const priceText =
                        quote.priceTry > 0
                          ? formatTry(quote.priceTry, asset.market === "forex" ? 4 : 2)
                          : (isEn ? "not yet loaded" : "henüz yüklenemedi");
                      const changeText =
                        quote.changePct !== null
                          ? (isEn ? ` (daily change: ${quote.changePct.toFixed(2)}%)` : ` (günlük değişim: %${quote.changePct.toFixed(2)})`)
                          : "";
                      onAskAI(
                        isEn
                          ? `The current price of ${displayName} (${asset.symbol}) is ${priceText}${changeText}. From a personal budgeting perspective, can you share risk, tracking, and balancing tips for this asset?`
                          : `${asset.name} (${asset.symbol}) güncel fiyatı ${priceText}${changeText}. Kişisel bütçe yönetimi açısından bu varlıkla ilgili risk, takip ve dengeleme ipuçları verir misin?`
                      );
                    }}
                    title={isEn ? "Ask Bütçem Pro Assistant" : "Bütçem Pro Asistan'a sor"}
                    aria-label={isEn ? `Ask Bütçem Pro Assistant about ${displayName}` : `${asset.name} hakkında Bütçem Pro Asistan'a sor`}
                    className="p-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/30 active:scale-95 border border-amber-400/40 text-amber-300 transition-all cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Finance News & Practical Tips Section */}
      <div className={`rounded-xl border p-3 space-y-2.5 ${p.panel}`}>
        <div className="flex items-center justify-between gap-2">
          <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${p.headingAccent}`}>
            {infoTab === "news" ? (
              <Newspaper className="w-3.5 h-3.5" />
            ) : (
              <Lightbulb className="w-3.5 h-3.5" />
            )}
            <span>{isEn ? "Latest Finance News & Tips" : "Güncel Finans Haberleri & İpuçları"}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {infoTab === "news" && (
              <button
                type="button"
                onClick={() => refreshNews()}
                disabled={isNewsLoading}
                title={isEn ? "Refresh news" : "Haberleri yenile"}
                aria-label={isEn ? "Refresh news" : "Haberleri yenile"}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${p.btnSecondary}`}
              >
                <RefreshCw className={`w-3 h-3 ${isNewsLoading ? "animate-spin" : ""}`} />
              </button>
            )}
            <div className={`inline-flex items-center gap-1 rounded-lg border p-0.5 ${p.tabBar}`}>
              <button
                type="button"
                onClick={() => setInfoTab("news")}
                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                  infoTab === "news" ? p.activeTab : p.inactiveTab
                }`}
              >
                {isEn ? "News" : "Haberler"}
              </button>
              <button
                type="button"
                onClick={() => setInfoTab("tips")}
                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                  infoTab === "tips" ? p.activeTab : p.inactiveTab
                }`}
              >
                {isEn ? "Tips" : "İpuçları"}
              </button>
            </div>
          </div>
        </div>

        {infoTab === "news" ? (
          <div className="space-y-1.5">
            {isNewsLoading && newsItems.length === 0 ? (
              <p className={`text-[11px] py-2 ${p.subtleText}`}>{isEn ? "Loading latest finance news..." : "Güncel ekonomi haberleri yükleniyor..."}</p>
            ) : newsItems.length === 0 ? (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <p className={`text-[11px] ${p.subtleText}`}>
                  {isEn ? "News feed is currently unavailable." : "Haber akışına şu an ulaşılamadı."}
                </p>
                <button
                  type="button"
                  onClick={() => refreshNews()}
                  disabled={isNewsLoading}
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer disabled:opacity-60 ${p.btnSecondary}`}
                >
                  {isEn ? "Refresh" : "Yenile"}
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {newsItems.slice(0, 8).map((item, idx) => (
                    <a
                      key={`${item.link}_${idx}`}
                      href={/^https?:\/\//i.test(item.link) ? item.link : "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${p.card} ${p.cardBorder}`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-white/95 leading-snug group-hover:text-amber-200 transition-colors">
                          {item.title}
                        </p>
                        <div className={`mt-1 flex items-center gap-2 text-[9.5px] ${p.subtleText}`}>
                          <span className="font-bold text-amber-300/85">{item.source}</span>
                          {item.publishedAt && <span>{item.publishedAt}</span>}
                        </div>
                      </div>
                      <ExternalLink className={`w-3 h-3 shrink-0 mt-0.5 ${p.subtleText} group-hover:text-amber-300`} />
                    </a>
                  ))}
                </div>
                {isNewsStale && (
                  <p className="text-[10px] text-amber-300/80">{isEn ? "Showing last loaded headlines." : "Son yüklenen haberler gösteriliyor."}</p>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {marketTips.map((tip) => (
              <div
                key={tip.id}
                className={`rounded-lg border p-2.5 space-y-1 ${p.card} ${p.divider}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-white">{tip.title}</span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
                    {tip.tag}
                  </span>
                </div>
                <p className={`text-[10.5px] leading-relaxed ${p.mutedText}`}>{tip.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compact Currency Converter */}
      {showConverter && (
        <div className={`rounded-xl border p-3 space-y-2.5 ${p.panel}`}>
          <div className={`flex items-center gap-1.5 text-xs font-bold ${p.headingAccent}`}>
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>{isEn ? "Quick Currency Converter" : "Hızlı Kur Çevirici"}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-center">
            <div className="flex gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                className={`w-full min-w-0 rounded-lg border px-2.5 py-2 text-xs font-bold focus:outline-none ${p.input}`}
              />
              <select
                value={fromCurr}
                onChange={(e) => setFromCurr(e.target.value)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold focus:outline-none ${p.input}`}
              >
                {converterOptions.map((o) => (
                  <option key={o.id} value={o.id} className="bg-slate-900 text-white">
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setFromCurr(toCurr);
                setToCurr(fromCurr);
              }}
              className={`mx-auto p-1.5 rounded-lg border text-amber-300 cursor-pointer ${p.btnSecondary}`}
              title={isEn ? "Swap currencies" : "Para birimlerini değiştir"}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex gap-1.5 items-center">
              <div className={`flex-1 min-w-0 rounded-lg border border-amber-400/25 px-2.5 py-2 text-xs font-extrabold text-amber-200 truncate ${p.card}`}>
                {convertedAmount !== null
                  ? convertedAmount.toLocaleString(activeLocale, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: convertedAmount < 1 ? 4 : 2
                    })
                  : "—"}
              </div>
              <select
                value={toCurr}
                onChange={(e) => setToCurr(e.target.value)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold focus:outline-none ${p.input}`}
              >
                {converterOptions.map((o) => (
                  <option key={o.id} value={o.id} className="bg-slate-900 text-white">
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Buy / Sell & P/L Modal (Portaled above app chrome, theme-aware) */}
      {selectedAsset &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[110000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={closeTradeModal}
          >
            <div
              className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border p-4 shadow-2xl space-y-3.5 text-white ${p.modalBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-white">
                    {localizeAssetName(selectedAsset, isEn ? "en" : "tr")} ({selectedAsset.symbol})
                  </h4>
                  <p className={`text-[11px] mt-0.5 ${p.mutedText}`}>
                    {localizeUnitLabel(selectedAsset.unitLabel, isEn ? "en" : "tr")} · {isEn ? "Current:" : "Güncel:"}{" "}
                    <span className="font-bold text-amber-300">
                      {selectedAssetQuote && selectedAssetQuote.priceTry > 0
                        ? formatTry(selectedAssetQuote.priceTry, selectedAsset.market === "forex" ? 4 : 2)
                        : (isEn ? "Waiting for data" : "Veri bekleniyor")}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeTradeModal}
                  className={`p-1.5 rounded-lg border cursor-pointer ${p.btnSecondary}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mandatory Legal Disclaimer Inside Modal */}
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-[10.5px] leading-relaxed text-amber-100/95 font-medium">
                  {disclaimerText}
                </p>
              </div>

              {selectedAssetPosition && selectedAssetPosition.transactionCount > 0 && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className={`rounded-lg border p-2 ${p.panel}`}>
                    <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Average Cost" : "Ortalama Maliyet"}</div>
                    <div className="font-bold text-white mt-0.5">
                      {selectedAssetPosition.quantityHeld > 0
                        ? formatTry(selectedAssetPosition.averageCost, selectedAssetPosition.averageCost < 10 ? 4 : 2)
                        : "—"}
                    </div>
                  </div>
                  <div className={`rounded-lg border p-2 ${p.panel}`}>
                    <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Total Invested" : "Toplam Yatırım"}</div>
                    <div className="font-bold text-white mt-0.5">
                      {formatTry(selectedAssetPosition.totalInvested)}
                    </div>
                  </div>
                  <div className={`rounded-lg border p-2 ${p.panel}`}>
                    <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Current Market Value" : "Güncel Piyasa Değeri"}</div>
                    <div className="font-bold text-amber-200 mt-0.5">
                      {selectedAssetPosition.hasLivePrice ? formatTry(selectedAssetPosition.currentValue) : "—"}
                    </div>
                  </div>
                  <div className={`rounded-lg border p-2 ${p.panel}`}>
                    <div className={`text-[10px] ${p.subtleText}`}>{isEn ? "Net P/L & Margin" : "Net Kâr/Zarar & Marj"}</div>
                    <div
                      className={`font-extrabold mt-0.5 ${
                        selectedAssetPosition.netPnl > 0
                          ? "text-emerald-300"
                          : selectedAssetPosition.netPnl < 0
                          ? "text-rose-300"
                          : "text-slate-200"
                      }`}
                    >
                      {selectedAssetPosition.netPnl >= 0 ? "+" : ""}
                      {formatTry(selectedAssetPosition.netPnl)} ({selectedAssetPosition.marginPct >= 0 ? "+" : ""}
                      {selectedAssetPosition.marginPct.toLocaleString(activeLocale, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                      %)
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveTrade} className="space-y-3">
                <div className={`grid grid-cols-2 gap-1.5 rounded-xl p-1 border ${p.tabBar}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setTradeSide("buy");
                      setTradeError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                      tradeSide === "buy" ? "bg-emerald-600 text-white shadow" : p.inactiveTab
                    }`}
                  >
                    {isEn ? "Buy" : "Alış"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTradeSide("sell");
                      setTradeError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                      tradeSide === "sell" ? "bg-rose-600 text-white shadow" : p.inactiveTab
                    }`}
                  >
                    {isEn ? "Sell" : "Satış"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[10.5px] font-semibold mb-1 ${p.mutedText}`}>
                      {isEn ? `Quantity (${localizeUnitLabel(selectedAsset.unitLabel, "en")})` : `Miktar (${selectedAsset.unitLabel})`}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tradeQty}
                      onChange={(e) => setTradeQty(e.target.value)}
                      placeholder={isEn ? "e.g. 10" : "Örn. 10"}
                      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold focus:outline-none ${p.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10.5px] font-semibold mb-1 ${p.mutedText}`}>
                      {isEn ? "Unit Price (₺)" : "Birim Fiyat (₺)"}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tradeUnitPrice}
                      onChange={(e) => setTradeUnitPrice(e.target.value)}
                      placeholder={isEn ? "e.g. 51.45" : "Örn. 51,45"}
                      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold focus:outline-none ${p.input}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[10.5px] font-semibold mb-1 ${p.mutedText}`}>
                      {isEn ? "Transaction Date" : "İşlem Tarihi"}
                    </label>
                    <input
                      type="date"
                      value={tradeDate}
                      onChange={(e) => setTradeDate(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs font-semibold focus:outline-none ${p.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10.5px] font-semibold mb-1 ${p.mutedText}`}>
                      {isEn ? "Note (optional)" : "Not (isteğe bağlı)"}
                    </label>
                    <input
                      type="text"
                      value={tradeNote}
                      onChange={(e) => setTradeNote(e.target.value)}
                      placeholder={isEn ? "e.g. Staged buy" : "Örn. Kademeli alım"}
                      maxLength={60}
                      className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${p.input}`}
                    />
                  </div>
                </div>

                {tradePreviewTotal !== null && (
                  <div className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${p.panel}`}>
                    <span className={p.mutedText}>{isEn ? "Total Transaction Amount:" : "Toplam İşlem Tutarı:"}</span>
                    <span className="font-extrabold text-amber-300">{formatTry(tradePreviewTotal)}</span>
                  </div>
                )}

                {tradeError && (
                  <div className="rounded-lg bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-[11px] font-semibold text-rose-200">
                    {tradeError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSavingTrade}
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                    tradeSide === "buy"
                      ? p.btnAccent
                      : "bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white"
                  }`}
                >
                  {isSavingTrade
                    ? (isEn ? "Saving..." : "Kaydediliyor...")
                    : tradeSide === "buy"
                    ? (isEn ? "Save Buy Record" : "Alış Kaydını Kaydet")
                    : (isEn ? "Save Sell Record" : "Satış Kaydını Kaydet")}
                </button>
              </form>

              <div className={`space-y-2 pt-2 border-t ${p.divider}`}>
                <h5 className={`text-xs font-bold ${p.mutedText}`}>
                  {isEn ? `Transaction History (${selectedAssetHistory.length})` : `İşlem Geçmişi (${selectedAssetHistory.length})`}
                </h5>
                {selectedAssetHistory.length === 0 ? (
                  <p className={`text-[11px] ${p.subtleText}`}>
                    {isEn ? "No buy/sell transactions recorded for this asset yet." : "Bu varlık için henüz kayıtlı alım/satım işlemi yok."}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {selectedAssetHistory.map((tx) => (
                      <div
                        key={tx.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${p.panel}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                tx.side === "buy"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-rose-500/20 text-rose-300"
                              }`}
                            >
                              {tx.side === "buy" ? (isEn ? "BUY" : "ALIŞ") : (isEn ? "SELL" : "SATIŞ")}
                            </span>
                            <span className="font-bold text-white truncate">
                              {formatQty(tx.quantity)} × {formatTry(tx.unitPrice, tx.unitPrice < 10 ? 4 : 2)}
                            </span>
                          </div>
                          <div className={`text-[10px] mt-0.5 truncate ${p.subtleText}`}>
                            {tx.date}
                            {tx.note ? ` · ${tx.note}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrade(tx.id)}
                          title={isEn ? "Delete record" : "Kaydı sil"}
                          className={`p-1 rounded-md hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer shrink-0 ${p.subtleText}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
