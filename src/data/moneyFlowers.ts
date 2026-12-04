/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MoneyFlowerProgress, MoneyFlowersState } from "../types";

export interface MoneyFlowerDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  petalPrimary: string;
  petalSecondary: string;
  centerColor: string;
  glowColor: string;
  shape: "tulip" | "sunflower" | "lotus" | "rose" | "orchid" | "lavender" | "daisy" | "clover";
  waterCostPerDay: number;
  completionPoints: number;
}

export const FLOWER_STAGE_LABELS = [
  "Tohum",
  "Filiz",
  "Yapraklanma",
  "Tomurcuk",
  "Tam Çiçek",
] as const;

export const MAX_FLOWER_STAGE = 4;
export const DEFAULT_BLOOM_POINTS = 100;

export const MONEY_FLOWERS_CATALOG: MoneyFlowerDefinition[] = [
  {
    id: "orkidem",
    name: "Orkidem",
    subtitle: "Özel Koleksiyon",
    description: "Asil eflatun taç yapraklarıyla bahçenin göz bebeği orkidem.",
    petalPrimary: "#C026D3",
    petalSecondary: "#F0ABFC",
    centerColor: "#FDE047",
    glowColor: "rgba(192, 38, 211, 0.34)",
    shape: "orchid",
    waterCostPerDay: 1,
    completionPoints: 120,
  },
  {
    id: "bereket_lalesi",
    name: "Bereket Lalesi",
    subtitle: "Gelir & Refah Simgesi",
    description: "Düzenli nakit akışıyla açan zarif yakut lale.",
    petalPrimary: "#F43F5E",
    petalSecondary: "#FDA4AF",
    centerColor: "#FDE047",
    glowColor: "rgba(244, 63, 94, 0.32)",
    shape: "tulip",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "altin_aycicegi",
    name: "Altın Ayçiçeği",
    subtitle: "Yatırım Güneşi",
    description: "Her finansal adımda güneşe dönen altın yapraklı çiçek.",
    petalPrimary: "#F59E0B",
    petalSecondary: "#FDE047",
    centerColor: "#78350F",
    glowColor: "rgba(245, 158, 11, 0.35)",
    shape: "sunflower",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "zumrut_orkide",
    name: "Zümrüt Orkide",
    subtitle: "Sabır & Denge",
    description: "Borç planını disiplinde tutan asil zümrüt orkide.",
    petalPrimary: "#10B981",
    petalSecondary: "#6EE7B7",
    centerColor: "#FEF08A",
    glowColor: "rgba(16, 185, 129, 0.34)",
    shape: "orchid",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "nakit_nilufer",
    name: "Nakit Nilüferi",
    subtitle: "Sakin Tasarruf",
    description: "Durgun sularda büyüyen berrak pembe-beyaz nilüfer.",
    petalPrimary: "#EC4899",
    petalSecondary: "#FBCFE8",
    centerColor: "#FACC15",
    glowColor: "rgba(236, 72, 153, 0.32)",
    shape: "lotus",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "huzur_lavantasi",
    name: "Huzur Lavantası",
    subtitle: "Bütçe Dinginliği",
    description: "Mor başaklarıyla finansal stresi azaltan lavanta.",
    petalPrimary: "#8B5CF6",
    petalSecondary: "#DDD6FE",
    centerColor: "#FDE68A",
    glowColor: "rgba(139, 92, 246, 0.35)",
    shape: "lavender",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "sans_yoncasi",
    name: "Şans Yoncası",
    subtitle: "Dört Yapraklı Kısmet",
    description: "Ek gelir ve sürpriz birikimlerin uğurlu simgesi.",
    petalPrimary: "#22C55E",
    petalSecondary: "#86EFAC",
    centerColor: "#FEF9C3",
    glowColor: "rgba(34, 197, 94, 0.32)",
    shape: "clover",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "gulus_finansi",
    name: "Kadife Gül",
    subtitle: "Klasik Birikim",
    description: "Katmerli taç yapraklarıyla kalıcı servetin temsilcisi.",
    petalPrimary: "#E11D48",
    petalSecondary: "#FB7185",
    centerColor: "#FEF08A",
    glowColor: "rgba(225, 29, 72, 0.32)",
    shape: "rose",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "safir_sumbul",
    name: "Safir Sümbül",
    subtitle: "Berrak Planlama",
    description: "Derin mavi tonlarıyla uzun vadeli hedef çiçeği.",
    petalPrimary: "#0EA5E9",
    petalSecondary: "#7DD3FC",
    centerColor: "#FEF08A",
    glowColor: "rgba(14, 165, 233, 0.32)",
    shape: "lavender",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "gumus_papatya",
    name: "İnci Papatya",
    subtitle: "Temiz Başlangıç",
    description: "Sade ve düzenli harcama alışkanlığının sembolü.",
    petalPrimary: "#E2E8F0",
    petalSecondary: "#F8FAFC",
    centerColor: "#F59E0B",
    glowColor: "rgba(148, 163, 184, 0.32)",
    shape: "daisy",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "mercan_sakayik",
    name: "Mercan Şakayık",
    subtitle: "Bolluk & İhtişam",
    description: "Dolgun katmanlarıyla büyük hedeflerin şakayığı.",
    petalPrimary: "#FB7185",
    petalSecondary: "#FECDD3",
    centerColor: "#FDE047",
    glowColor: "rgba(251, 113, 133, 0.34)",
    shape: "rose",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "turkuaz_kardelen",
    name: "Turkuaz Nilüfer",
    subtitle: "Ferah Gelecek",
    description: "Kriz anlarında bile filizlenen dayanıklı nilüfer.",
    petalPrimary: "#06B6D4",
    petalSecondary: "#A5F3FC",
    centerColor: "#FDE047",
    glowColor: "rgba(6, 182, 212, 0.34)",
    shape: "lotus",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "indigo_menekse",
    name: "İndigo Menekşe",
    subtitle: "Akıllı Tercih",
    description: "Bütçem Pro renginden ilham alan zarif menekşe.",
    petalPrimary: "#6366F1",
    petalSecondary: "#A5B4FC",
    centerColor: "#FDE047",
    glowColor: "rgba(99, 102, 241, 0.35)",
    shape: "orchid",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "safran_krizantem",
    name: "Safran Yıldızı",
    subtitle: "Altın Oran",
    description: "Taksitleri zamanında kapatmanın parlayan ödülü.",
    petalPrimary: "#EA580C",
    petalSecondary: "#FDBA74",
    centerColor: "#FEF08A",
    glowColor: "rgba(234, 88, 12, 0.34)",
    shape: "sunflower",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
  {
    id: "akca_yasemin",
    name: "Akça Yasemin",
    subtitle: "Hafiflik & Özgürlük",
    description: "Borçsuz yarınların mis kokulu beyaz yasemini.",
    petalPrimary: "#14B8A6",
    petalSecondary: "#CCFBF1",
    centerColor: "#FACC15",
    glowColor: "rgba(20, 184, 166, 0.34)",
    shape: "daisy",
    waterCostPerDay: 1,
    completionPoints: 100,
  },
];

export const getLocalDateKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const getLocalMonthKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
};

export const getPreviousLocalDateKey = (date: Date = new Date()): string => {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
};

export const createEmptyFlowerProgress = (): MoneyFlowerProgress => ({
  stage: 0,
  wateringsInStage: 0,
  totalWaterUsed: 0,
  lastWateredDate: null,
  bloomCount: 0,
});

export const createDefaultMoneyFlowersState = (): MoneyFlowersState => ({
  waterDrops: 3, // Başlangıç için 3 damla hediye su
  seedCount: 1, // Başlangıç için 1 hediye çiçek tohumu
  points: 0,
  selectedFlowerId: MONEY_FLOWERS_CATALOG[0].id,
  lastBloomedFlowerId: null,
  currentMonthKey: getLocalMonthKey(),
  monthlyResetNoticeMonth: null,
  flowers: {},
  totalWaterEarned: 3,
  totalSeedsEarned: 1,
  totalWaterings: 0,
  streakDays: 0,
  lastStreakDate: null,
  updatedAt: 0,
});

/**
 * Aylık çiçek yenilenmesi:
 * Yeni aya geçildiğinde önceki ayda büyütülen tüm çiçekler yeniden tohuma (stage: 0) döner;
 * kazanılan puanlar, su damlaları, hediye tohumlar ve geçmiş toplam açma sayıları korunur.
 */
export const applyMonthlyFlowerRollover = (
  state: MoneyFlowersState,
  activeMonthKey: string = getLocalMonthKey()
): { state: MoneyFlowersState; didReset: boolean } => {
  if (!state.currentMonthKey) {
    return {
      state: { ...state, currentMonthKey: activeMonthKey },
      didReset: false,
    };
  }

  if (state.currentMonthKey === activeMonthKey) {
    return { state, didReset: false };
  }

  let hadGrownFlowers = false;
  const resetFlowers: Record<string, MoneyFlowerProgress> = {};
  for (const [fId, prog] of Object.entries(state.flowers || {})) {
    if (prog && (prog.stage > 0 || prog.lastWateredDate !== null)) {
      hadGrownFlowers = true;
    }
    resetFlowers[fId] = {
      ...prog,
      stage: 0,
      wateringsInStage: 0,
      lastWateredDate: null,
    };
  }

  return {
    state: {
      ...state,
      currentMonthKey: activeMonthKey,
      monthlyResetNoticeMonth: hadGrownFlowers ? activeMonthKey : state.monthlyResetNoticeMonth || null,
      lastBloomedFlowerId: null,
      flowers: resetFlowers,
      updatedAt: Math.max(Date.now(), (state.updatedAt || 0) + 1),
    },
    didReset: hadGrownFlowers,
  };
};

export const normalizeMoneyFlowersState = (raw: any): MoneyFlowersState => {
  const def = createDefaultMoneyFlowersState();
  if (!raw || typeof raw !== "object") return def;

  const validIds = new Set(MONEY_FLOWERS_CATALOG.map((f) => f.id));
  const selectedId =
    typeof raw.selectedFlowerId === "string" && validIds.has(raw.selectedFlowerId)
      ? raw.selectedFlowerId
      : def.selectedFlowerId;

  const lastBloomedId =
    typeof raw.lastBloomedFlowerId === "string" && validIds.has(raw.lastBloomedFlowerId)
      ? raw.lastBloomedFlowerId
      : null;

  const normalizedFlowers: Record<string, MoneyFlowerProgress> = {};
  if (raw.flowers && typeof raw.flowers === "object") {
    for (const [fId, prog] of Object.entries(raw.flowers as Record<string, any>)) {
      if (!validIds.has(fId) || !prog || typeof prog !== "object") continue;
      normalizedFlowers[fId] = {
        stage: Math.max(0, Math.min(MAX_FLOWER_STAGE, Number(prog.stage) || 0)),
        wateringsInStage: Math.max(0, Number(prog.wateringsInStage) || 0),
        totalWaterUsed: Math.max(0, Number(prog.totalWaterUsed) || 0),
        lastWateredDate: typeof prog.lastWateredDate === "string" ? prog.lastWateredDate : null,
        bloomCount: Math.max(0, Number(prog.bloomCount) || 0),
      };
    }
  }

  const baseState: MoneyFlowersState = {
    waterDrops:
      typeof raw.waterDrops === "number" && !Number.isNaN(raw.waterDrops)
        ? Math.max(0, Math.floor(raw.waterDrops))
        : def.waterDrops,
    seedCount:
      typeof raw.seedCount === "number" && !Number.isNaN(raw.seedCount)
        ? Math.max(0, Math.floor(raw.seedCount))
        : def.seedCount,
    points:
      typeof raw.points === "number" && !Number.isNaN(raw.points)
        ? Math.max(0, Math.floor(raw.points))
        : 0,
    selectedFlowerId: selectedId,
    lastBloomedFlowerId: lastBloomedId,
    currentMonthKey:
      typeof raw.currentMonthKey === "string" && /^\d{4}-\d{2}$/.test(raw.currentMonthKey)
        ? raw.currentMonthKey
        : def.currentMonthKey,
    monthlyResetNoticeMonth:
      typeof raw.monthlyResetNoticeMonth === "string" ? raw.monthlyResetNoticeMonth : null,
    flowers: normalizedFlowers,
    totalWaterEarned: Math.max(0, Number(raw.totalWaterEarned) || 0),
    totalSeedsEarned: Math.max(0, Number(raw.totalSeedsEarned) || 0),
    totalWaterings: Math.max(0, Number(raw.totalWaterings) || 0),
    streakDays: Math.max(0, Number(raw.streakDays) || 0),
    lastStreakDate: typeof raw.lastStreakDate === "string" ? raw.lastStreakDate : null,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
  };

  return applyMonthlyFlowerRollover(baseState).state;
};

export const mergeMoneyFlowersStates = (
  localRaw: any,
  remoteRaw: any
): MoneyFlowersState => {
  const local = normalizeMoneyFlowersState(localRaw);
  const remote = normalizeMoneyFlowersState(remoteRaw);

  if (remote.updatedAt > local.updatedAt) {
    return remote;
  }
  if (local.updatedAt > remote.updatedAt) {
    return local;
  }
  return remote.totalWaterings + remote.points >= local.totalWaterings + local.points
    ? remote
    : local;
};
