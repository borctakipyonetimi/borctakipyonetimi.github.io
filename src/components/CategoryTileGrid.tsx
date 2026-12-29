/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useLanguageOptional } from "../context/LanguageContext";

const INCOME_PRESET_EN: Record<string, { label: string; defaultName: string }> = {
  inc_salary: { label: "Salary", defaultName: "Monthly Salary" },
  inc_side: { label: "Side Income", defaultName: "Side Income" },
  inc_bonus: { label: "Bonus", defaultName: "Bonus / Reward" },
  inc_freelance: { label: "Freelance", defaultName: "Freelance Project" },
  inc_rent: { label: "Rental", defaultName: "Rental Income" },
  inc_invest: { label: "Investment", defaultName: "Investment Return" },
  inc_collect: { label: "Collection", defaultName: "Debt Collection" },
  inc_sales: { label: "Sales", defaultName: "Sales Revenue" },
  inc_allowance: { label: "Allowance", defaultName: "Scholarship / Allowance" },
  inc_gift: { label: "Gift", defaultName: "Gift / Grant" },
  inc_cashback: { label: "Refund", defaultName: "Refund / Cashback" },
  inc_other: { label: "Other", defaultName: "Other Income" },
};

export function localizeIncomePreset(preset: IncomePresetCategory, language?: string): IncomePresetCategory {
  if (language !== "en") return preset;
  const en = INCOME_PRESET_EN[preset.id];
  return en ? { ...preset, label: en.label, defaultName: en.defaultName } : preset;
}

const EXPENSE_NAME_EN_MAP: Array<[string, string]> = [
  ["market & mutfak", "Groceries"],
  ["kira & aidat", "Rent & Dues"],
  ["ulaşım & yakıt", "Transport & Fuel"],
  ["yemek & kafe", "Dining & Cafe"],
  ["eğlence & sosyal", "Entertainment"],
  ["kişisel bakım", "Personal Care"],
  ["borç ödemesi", "Debt Payment"],
  ["yapay zeka", "AI Tools"],
  ["faturalar", "Bills"],
  ["abonelikler", "Subscriptions"],
  ["market", "Groceries"],
  ["kira", "Rent"],
  ["ulaşım", "Transport"],
  ["yeme içme", "Dining"],
  ["sağlık", "Health"],
  ["giyim", "Clothing"],
  ["eğitim", "Education"],
  ["eğlence", "Entertainment"],
  ["bağış", "Charity"],
  ["birikim", "Savings"],
  ["teknoloji", "Technology"],
  ["diğer", "Other"],
  ["spor", "Sports"],
];

export function localizeExpenseCategoryName(name: string, language?: string): string {
  if (language !== "en" || !name) return name;
  const lower = name.trim().toLowerCase();
  for (const [key, val] of EXPENSE_NAME_EN_MAP) {
    if (lower === key) return val;
  }
  return name;
}
import {
  Banknote,
  TrendingUp,
  Award,
  Laptop,
  Building2,
  LineChart,
  RotateCcw,
  Store,
  GraduationCap,
  Gift,
  BadgePercent,
  MoreHorizontal,
  Plus,
  ShoppingCart,
  Home,
  ReceiptText,
  Fuel,
  Repeat,
  Bus,
  Utensils,
  Popcorn,
  HeartPulse,
  Shirt,
  HeartHandshake,
  PiggyBank,
  Coffee,
  CreditCard,
  Sparkles,
  Wifi,
  Smartphone,
  Scissors,
  Package,
  Baby,
  PawPrint,
  Zap,
  Droplets,
  Flame,
  Wallet
} from "lucide-react";

export interface CategoryTileOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  emoji?: string;
  tintBg: string; // e.g. bg-emerald-500/15
  tintText: string; // e.g. text-emerald-600 dark:text-emerald-400
  activeBg: string; // e.g. bg-emerald-500
  activeRing: string; // e.g. border-emerald-500 ring-emerald-500/25
  customColor?: string;
}

export interface IncomePresetCategory extends CategoryTileOption {
  defaultName: string;
  suggestedRecurring?: boolean;
}

const CUSTOM_INCOME_CATS_KEY = "butcem_custom_income_categories_v1";

export interface StoredCustomIncomeCat {
  id: string;
  label: string;
}

export function loadCustomIncomeCategories(): StoredCustomIncomeCat[] {
  try {
    const raw = localStorage.getItem(CUSTOM_INCOME_CATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x?.id === "string" && typeof x?.label === "string" && x.label.trim())
      : [];
  } catch {
    return [];
  }
}

export function saveCustomIncomeCategory(label: string): StoredCustomIncomeCat[] {
  const clean = label.trim();
  if (!clean) return loadCustomIncomeCategories();
  const current = loadCustomIncomeCategories();
  if (current.some((c) => c.label.toLowerCase() === clean.toLowerCase())) {
    return current;
  }
  const next = [...current, { id: `custom_inc_${Date.now()}`, label: clean }];
  try {
    localStorage.setItem(CUSTOM_INCOME_CATS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

// Bütçem Pro bespoke Gelir category grid (inspired, distinct palette & naming)
export const INCOME_CATEGORY_PRESETS: IncomePresetCategory[] = [
  {
    id: "inc_salary",
    label: "Maaş",
    defaultName: "Aylık Maaş",
    suggestedRecurring: true,
    icon: Banknote,
    tintBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
    tintText: "text-emerald-600 dark:text-emerald-400",
    activeBg: "bg-emerald-600",
    activeRing: "border-emerald-500/70 ring-2 ring-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/40"
  },
  {
    id: "inc_side",
    label: "Ek Kazanç",
    defaultName: "Ek Kazanç",
    icon: TrendingUp,
    tintBg: "bg-teal-500/15 dark:bg-teal-500/20",
    tintText: "text-teal-600 dark:text-teal-400",
    activeBg: "bg-teal-600",
    activeRing: "border-teal-500/70 ring-2 ring-teal-500/25 bg-teal-50/70 dark:bg-teal-950/40"
  },
  {
    id: "inc_bonus",
    label: "Prim / Bonus",
    defaultName: "Prim / Bonus",
    icon: Award,
    tintBg: "bg-amber-500/15 dark:bg-amber-500/20",
    tintText: "text-amber-600 dark:text-amber-400",
    activeBg: "bg-amber-500",
    activeRing: "border-amber-500/70 ring-2 ring-amber-500/25 bg-amber-50/70 dark:bg-amber-950/40"
  },
  {
    id: "inc_freelance",
    label: "Freelance",
    defaultName: "Freelance Proje",
    icon: Laptop,
    tintBg: "bg-sky-500/15 dark:bg-sky-500/20",
    tintText: "text-sky-600 dark:text-sky-400",
    activeBg: "bg-sky-600",
    activeRing: "border-sky-500/70 ring-2 ring-sky-500/25 bg-sky-50/70 dark:bg-sky-950/40"
  },
  {
    id: "inc_rent",
    label: "Kira Geliri",
    defaultName: "Kira Geliri",
    suggestedRecurring: true,
    icon: Building2,
    tintBg: "bg-indigo-500/15 dark:bg-indigo-500/20",
    tintText: "text-indigo-600 dark:text-indigo-400",
    activeBg: "bg-indigo-600",
    activeRing: "border-indigo-500/70 ring-2 ring-indigo-500/25 bg-indigo-50/70 dark:bg-indigo-950/40"
  },
  {
    id: "inc_invest",
    label: "Yatırım",
    defaultName: "Yatırım Getirisi",
    icon: LineChart,
    tintBg: "bg-violet-500/15 dark:bg-violet-500/20",
    tintText: "text-violet-600 dark:text-violet-400",
    activeBg: "bg-violet-600",
    activeRing: "border-violet-500/70 ring-2 ring-violet-500/25 bg-violet-50/70 dark:bg-violet-950/40"
  },
  {
    id: "inc_collect",
    label: "Tahsilat",
    defaultName: "Alacak Tahsilatı",
    icon: RotateCcw,
    tintBg: "bg-cyan-500/15 dark:bg-cyan-500/20",
    tintText: "text-cyan-600 dark:text-cyan-400",
    activeBg: "bg-cyan-600",
    activeRing: "border-cyan-500/70 ring-2 ring-cyan-500/25 bg-cyan-50/70 dark:bg-cyan-950/40"
  },
  {
    id: "inc_sales",
    label: "Satış",
    defaultName: "Satış Geliri",
    icon: Store,
    tintBg: "bg-orange-500/15 dark:bg-orange-500/20",
    tintText: "text-orange-600 dark:text-orange-400",
    activeBg: "bg-orange-500",
    activeRing: "border-orange-500/70 ring-2 ring-orange-500/25 bg-orange-50/70 dark:bg-orange-950/40"
  },
  {
    id: "inc_allowance",
    label: "Burs/Harçlık",
    defaultName: "Burs / Harçlık",
    suggestedRecurring: true,
    icon: GraduationCap,
    tintBg: "bg-blue-500/15 dark:bg-blue-500/20",
    tintText: "text-blue-600 dark:text-blue-400",
    activeBg: "bg-blue-600",
    activeRing: "border-blue-500/70 ring-2 ring-blue-500/25 bg-blue-50/70 dark:bg-blue-950/40"
  },
  {
    id: "inc_gift",
    label: "İkramiye",
    defaultName: "İkramiye / Hediye",
    icon: Gift,
    tintBg: "bg-fuchsia-500/15 dark:bg-fuchsia-500/20",
    tintText: "text-fuchsia-600 dark:text-fuchsia-400",
    activeBg: "bg-fuchsia-600",
    activeRing: "border-fuchsia-500/70 ring-2 ring-fuchsia-500/25 bg-fuchsia-50/70 dark:bg-fuchsia-950/40"
  },
  {
    id: "inc_cashback",
    label: "İade",
    defaultName: "İade / Cashback",
    icon: BadgePercent,
    tintBg: "bg-lime-500/15 dark:bg-lime-500/20",
    tintText: "text-lime-600 dark:text-lime-400",
    activeBg: "bg-lime-600",
    activeRing: "border-lime-500/70 ring-2 ring-lime-500/25 bg-lime-50/70 dark:bg-lime-950/40"
  },
  {
    id: "inc_other",
    label: "Diğer",
    defaultName: "Diğer Gelir",
    icon: MoreHorizontal,
    tintBg: "bg-slate-500/15 dark:bg-slate-500/25",
    tintText: "text-slate-600 dark:text-slate-300",
    activeBg: "bg-slate-600",
    activeRing: "border-slate-500/70 ring-2 ring-slate-500/25 bg-slate-100/80 dark:bg-slate-800"
  }
];

export function buildCustomIncomeTile(cat: StoredCustomIncomeCat): IncomePresetCategory {
  return {
    id: cat.id,
    label: cat.label,
    defaultName: cat.label,
    icon: Wallet,
    tintBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
    tintText: "text-emerald-600 dark:text-emerald-400",
    activeBg: "bg-emerald-600",
    activeRing: "border-emerald-500/70 ring-2 ring-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/40"
  };
}

// Match any Bütçem Pro expense category name to a crisp themed Lucide icon & color accent
export function getExpenseTileVisual(
  name: string,
  fallbackColor?: string
): Pick<CategoryTileOption, "icon" | "tintBg" | "tintText" | "activeBg" | "activeRing"> {
  const n = (name || "").toLowerCase();

  if (n.includes("market") || n.includes("mutfak") || n.includes("alışveriş") || n.includes("gıda")) {
    return {
      icon: ShoppingCart,
      tintBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
      tintText: "text-emerald-600 dark:text-emerald-400",
      activeBg: "bg-emerald-600",
      activeRing: "border-emerald-500/70 ring-2 ring-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/40"
    };
  }
  if (n.includes("kira") || n.includes("aidat") || n.includes("konut") || n.includes("ev")) {
    return {
      icon: Home,
      tintBg: "bg-blue-500/15 dark:bg-blue-500/20",
      tintText: "text-blue-600 dark:text-blue-400",
      activeBg: "bg-blue-600",
      activeRing: "border-blue-500/70 ring-2 ring-blue-500/25 bg-blue-50/70 dark:bg-blue-950/40"
    };
  }
  if (n.includes("elektrik")) {
    return {
      icon: Zap,
      tintBg: "bg-amber-500/15 dark:bg-amber-500/20",
      tintText: "text-amber-600 dark:text-amber-400",
      activeBg: "bg-amber-500",
      activeRing: "border-amber-500/70 ring-2 ring-amber-500/25 bg-amber-50/70 dark:bg-amber-950/40"
    };
  }
  if (n.includes("su")) {
    return {
      icon: Droplets,
      tintBg: "bg-cyan-500/15 dark:bg-cyan-500/20",
      tintText: "text-cyan-600 dark:text-cyan-400",
      activeBg: "bg-cyan-600",
      activeRing: "border-cyan-500/70 ring-2 ring-cyan-500/25 bg-cyan-50/70 dark:bg-cyan-950/40"
    };
  }
  if (n.includes("doğalgaz") || n.includes("gaz") || n.includes("ısınma")) {
    return {
      icon: Flame,
      tintBg: "bg-orange-500/15 dark:bg-orange-500/20",
      tintText: "text-orange-600 dark:text-orange-400",
      activeBg: "bg-orange-500",
      activeRing: "border-orange-500/70 ring-2 ring-orange-500/25 bg-orange-50/70 dark:bg-orange-950/40"
    };
  }
  if (n.includes("internet") || n.includes("wifi")) {
    return {
      icon: Wifi,
      tintBg: "bg-sky-500/15 dark:bg-sky-500/20",
      tintText: "text-sky-600 dark:text-sky-400",
      activeBg: "bg-sky-600",
      activeRing: "border-sky-500/70 ring-2 ring-sky-500/25 bg-sky-50/70 dark:bg-sky-950/40"
    };
  }
  if (n.includes("telefon") || n.includes("iletişim") || n.includes("gsm") || n.includes("hat")) {
    return {
      icon: Smartphone,
      tintBg: "bg-indigo-500/15 dark:bg-indigo-500/20",
      tintText: "text-indigo-600 dark:text-indigo-400",
      activeBg: "bg-indigo-600",
      activeRing: "border-indigo-500/70 ring-2 ring-indigo-500/25 bg-indigo-50/70 dark:bg-indigo-950/40"
    };
  }
  if (n.includes("fatura")) {
    return {
      icon: ReceiptText,
      tintBg: "bg-amber-500/15 dark:bg-amber-500/20",
      tintText: "text-amber-600 dark:text-amber-400",
      activeBg: "bg-amber-500",
      activeRing: "border-amber-500/70 ring-2 ring-amber-500/25 bg-amber-50/70 dark:bg-amber-950/40"
    };
  }
  if (n.includes("yakıt") || n.includes("akaryakıt") || n.includes("benzin") || n.includes("motorin")) {
    return {
      icon: Fuel,
      tintBg: "bg-rose-500/15 dark:bg-rose-500/20",
      tintText: "text-rose-600 dark:text-rose-400",
      activeBg: "bg-rose-600",
      activeRing: "border-rose-500/70 ring-2 ring-rose-500/25 bg-rose-50/70 dark:bg-rose-950/40"
    };
  }
  if (n.includes("yapay zeka") || n.includes("ai") || n.includes("chatgpt") || n.includes("gemini") || n.includes("claude")) {
    return {
      icon: Sparkles,
      tintBg: "bg-violet-500/15 dark:bg-violet-500/20",
      tintText: "text-violet-600 dark:text-violet-400",
      activeBg: "bg-violet-600",
      activeRing: "border-violet-500/70 ring-2 ring-violet-500/25 bg-violet-50/70 dark:bg-violet-950/40"
    };
  }
  if (n.includes("abonelik") || n.includes("üyelik") || n.includes("dijital") || n.includes("yayın")) {
    return {
      icon: Repeat,
      tintBg: "bg-purple-500/15 dark:bg-purple-500/20",
      tintText: "text-purple-600 dark:text-purple-400",
      activeBg: "bg-purple-600",
      activeRing: "border-purple-500/70 ring-2 ring-purple-500/25 bg-purple-50/70 dark:bg-purple-950/40"
    };
  }
  if (n.includes("ulaşım") || n.includes("araç") || n.includes("taksi") || n.includes("otobüs") || n.includes("metro")) {
    return {
      icon: Bus,
      tintBg: "bg-cyan-500/15 dark:bg-cyan-500/20",
      tintText: "text-cyan-600 dark:text-cyan-400",
      activeBg: "bg-cyan-600",
      activeRing: "border-cyan-500/70 ring-2 ring-cyan-500/25 bg-cyan-50/70 dark:bg-cyan-950/40"
    };
  }
  if (n.includes("yemek") || n.includes("restoran") || n.includes("lokanta")) {
    return {
      icon: Utensils,
      tintBg: "bg-orange-500/15 dark:bg-orange-500/20",
      tintText: "text-orange-600 dark:text-orange-400",
      activeBg: "bg-orange-500",
      activeRing: "border-orange-500/70 ring-2 ring-orange-500/25 bg-orange-50/70 dark:bg-orange-950/40"
    };
  }
  if (n.includes("kahve") || n.includes("kafe") || n.includes("alışkanlık") || n.includes("keyif")) {
    return {
      icon: Coffee,
      tintBg: "bg-amber-700/15 dark:bg-amber-500/20",
      tintText: "text-amber-700 dark:text-amber-300",
      activeBg: "bg-amber-600",
      activeRing: "border-amber-600/70 ring-2 ring-amber-500/25 bg-amber-50/70 dark:bg-amber-950/40"
    };
  }
  if (n.includes("eğlence") || n.includes("sinema") || n.includes("sosyal") || n.includes("hobi") || n.includes("tatil")) {
    return {
      icon: Popcorn,
      tintBg: "bg-pink-500/15 dark:bg-pink-500/20",
      tintText: "text-pink-600 dark:text-pink-400",
      activeBg: "bg-pink-600",
      activeRing: "border-pink-500/70 ring-2 ring-pink-500/25 bg-pink-50/70 dark:bg-pink-950/40"
    };
  }
  if (n.includes("sağlık") || n.includes("eczane") || n.includes("hastane") || n.includes("doktor")) {
    return {
      icon: HeartPulse,
      tintBg: "bg-red-500/15 dark:bg-red-500/20",
      tintText: "text-red-600 dark:text-red-400",
      activeBg: "bg-red-600",
      activeRing: "border-red-500/70 ring-2 ring-red-500/25 bg-red-50/70 dark:bg-red-950/40"
    };
  }
  if (n.includes("giyim") || n.includes("ayakkabı") || n.includes("moda")) {
    return {
      icon: Shirt,
      tintBg: "bg-fuchsia-500/15 dark:bg-fuchsia-500/20",
      tintText: "text-fuchsia-600 dark:text-fuchsia-400",
      activeBg: "bg-fuchsia-600",
      activeRing: "border-fuchsia-500/70 ring-2 ring-fuchsia-500/25 bg-fuchsia-50/70 dark:bg-fuchsia-950/40"
    };
  }
  if (n.includes("eğitim") || n.includes("kurs") || n.includes("kitap") || n.includes("okul")) {
    return {
      icon: GraduationCap,
      tintBg: "bg-indigo-500/15 dark:bg-indigo-500/20",
      tintText: "text-indigo-600 dark:text-indigo-400",
      activeBg: "bg-indigo-600",
      activeRing: "border-indigo-500/70 ring-2 ring-indigo-500/25 bg-indigo-50/70 dark:bg-indigo-950/40"
    };
  }
  if (n.includes("bakım") || n.includes("kuaför") || n.includes("kozmetik")) {
    return {
      icon: Scissors,
      tintBg: "bg-pink-500/15 dark:bg-pink-500/20",
      tintText: "text-pink-600 dark:text-pink-400",
      activeBg: "bg-pink-600",
      activeRing: "border-pink-500/70 ring-2 ring-pink-500/25 bg-pink-50/70 dark:bg-pink-950/40"
    };
  }
  if (n.includes("bağış") || n.includes("yardım") || n.includes("zekat") || n.includes("sadaka")) {
    return {
      icon: HeartHandshake,
      tintBg: "bg-rose-500/15 dark:bg-rose-500/20",
      tintText: "text-rose-600 dark:text-rose-400",
      activeBg: "bg-rose-500",
      activeRing: "border-rose-500/70 ring-2 ring-rose-500/25 bg-rose-50/70 dark:bg-rose-950/40"
    };
  }
  if (n.includes("kumbara") || n.includes("birikim") || n.includes("yatırım") || n.includes("tasarruf")) {
    return {
      icon: PiggyBank,
      tintBg: "bg-teal-500/15 dark:bg-teal-500/20",
      tintText: "text-teal-600 dark:text-teal-400",
      activeBg: "bg-teal-600",
      activeRing: "border-teal-500/70 ring-2 ring-teal-500/25 bg-teal-50/70 dark:bg-teal-950/40"
    };
  }
  if (n.includes("borç") || n.includes("kredi") || n.includes("kart") || n.includes("taksit") || n.includes("fuzul") || n.includes("emin")) {
    return {
      icon: CreditCard,
      tintBg: "bg-slate-500/15 dark:bg-slate-500/25",
      tintText: "text-slate-700 dark:text-slate-200",
      activeBg: "bg-indigo-600",
      activeRing: "border-indigo-500/70 ring-2 ring-indigo-500/25 bg-indigo-50/70 dark:bg-indigo-950/40"
    };
  }
  if (n.includes("teknoloji") || n.includes("bilgisayar") || n.includes("elektronik")) {
    return {
      icon: Laptop,
      tintBg: "bg-blue-500/15 dark:bg-blue-500/20",
      tintText: "text-blue-600 dark:text-blue-400",
      activeBg: "bg-blue-600",
      activeRing: "border-blue-500/70 ring-2 ring-blue-500/25 bg-blue-50/70 dark:bg-blue-950/40"
    };
  }
  if (n.includes("e-ticaret") || n.includes("kargo") || n.includes("sipariş")) {
    return {
      icon: Package,
      tintBg: "bg-amber-500/15 dark:bg-amber-500/20",
      tintText: "text-amber-600 dark:text-amber-400",
      activeBg: "bg-amber-500",
      activeRing: "border-amber-500/70 ring-2 ring-amber-500/25 bg-amber-50/70 dark:bg-amber-950/40"
    };
  }
  if (n.includes("çocuk") || n.includes("bebek")) {
    return {
      icon: Baby,
      tintBg: "bg-sky-500/15 dark:bg-sky-500/20",
      tintText: "text-sky-600 dark:text-sky-400",
      activeBg: "bg-sky-600",
      activeRing: "border-sky-500/70 ring-2 ring-sky-500/25 bg-sky-50/70 dark:bg-sky-950/40"
    };
  }
  if (n.includes("evcil") || n.includes("kedi") || n.includes("köpek")) {
    return {
      icon: PawPrint,
      tintBg: "bg-lime-500/15 dark:bg-lime-500/20",
      tintText: "text-lime-600 dark:text-lime-400",
      activeBg: "bg-lime-600",
      activeRing: "border-lime-500/70 ring-2 ring-lime-500/25 bg-lime-50/70 dark:bg-lime-950/40"
    };
  }

  return {
    icon: fallbackColor ? Wallet : MoreHorizontal,
    tintBg: "bg-slate-500/15 dark:bg-slate-500/25",
    tintText: "text-slate-600 dark:text-slate-300",
    activeBg: "bg-rose-600",
    activeRing: "border-rose-500/70 ring-2 ring-rose-500/25 bg-rose-50/70 dark:bg-rose-950/40"
  };
}

interface CategoryTileGridProps {
  items: CategoryTileOption[];
  selectedId: string | number | null;
  onSelect: (id: string) => void;
  onAddCustom?: () => void;
  addLabel?: string;
}

export const CategoryTileGrid: React.FC<CategoryTileGridProps> = ({
  items,
  selectedId,
  onSelect,
  onAddCustom,
  addLabel
}) => {
  const langCtx = useLanguageOptional();
  const effectiveAddLabel = addLabel ?? (langCtx?.language === "en" ? "Add" : "Ekle");
  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map((item) => {
        const isSelected = selectedId !== null && String(selectedId) === String(item.id);
        const IconComp = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`group flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border transition-all duration-150 cursor-pointer active:scale-95 ${
              isSelected
                ? item.activeRing
                : "border-slate-200/80 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-900/75 hover:bg-slate-100 dark:hover:bg-slate-800/80"
            }`}
          >
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                isSelected
                  ? `${item.activeBg} text-white shadow-sm`
                  : `${item.tintBg} ${item.tintText} group-hover:scale-105`
              }`}
            >
              <IconComp className="w-[18px] h-[18px]" />
            </span>
            <span
              className={`text-[10px] font-bold leading-tight text-center truncate w-full px-0.5 ${
                isSelected
                  ? "text-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}

      {onAddCustom && (
        <button
          type="button"
          onClick={onAddCustom}
          className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all cursor-pointer active:scale-95"
        >
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            <Plus className="w-[18px] h-[18px]" />
          </span>
          <span className="text-[10px] font-bold leading-tight text-slate-500 dark:text-slate-400">
            {effectiveAddLabel}
          </span>
        </button>
      )}
    </div>
  );
};

interface QuickAmountChipsProps {
  currentAmount: string;
  onChangeAmount: (next: string) => void;
  accent?: "emerald" | "rose" | "indigo";
  amounts?: number[];
}

export const QuickAmountChips: React.FC<QuickAmountChipsProps> = ({
  currentAmount,
  onChangeAmount,
  accent = "emerald",
  amounts = [50, 100, 250, 500, 1000]
}) => {
  const hoverClass =
    accent === "rose"
      ? "hover:border-rose-400/70 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
      : accent === "indigo"
        ? "hover:border-indigo-400/70 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
        : "hover:border-emerald-400/70 hover:text-emerald-600 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30";

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
      {amounts.map((step) => (
        <button
          key={step}
          type="button"
          onClick={() => {
            const parsed = parseFloat(String(currentAmount || "0").replace(",", "."));
            const base = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
            onChangeAmount(String(Math.round((base + step) * 100) / 100));
          }}
          className={`flex-1 min-w-[50px] py-1.5 px-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10.5px] font-extrabold text-slate-600 dark:text-slate-300 transition active:scale-95 cursor-pointer whitespace-nowrap ${hoverClass}`}
        >
          +{step}
        </button>
      ))}
    </div>
  );
};
