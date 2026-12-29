import { getApiUrl, isCapacitorOrStaticLocalOrigin } from "./api";
import { parseMarketNumber } from "./CurrencyContext";
import {
  auth,
  deepCleanForFirestore,
  doc,
  firestore,
  getDoc,
  handleFirestoreError,
  OperationType,
  setDoc
} from "./firebase";

export const MARKET_DISCLAIMER_TEXT =
  "Bu bölümde gerçek alım-satım işlemi yapılmaz. Gösterilen fiyatlar ve kâr/zarar hesaplamaları yalnızca kişisel takip ve bilgi amaçlıdır; yatırım tavsiyesi niteliği taşımaz.";

export const MARKET_DISCLAIMER_TEXT_EN =
  "No real trading takes place in this section. Displayed prices and profit/loss calculations are for personal tracking and informational purposes only and do not constitute investment advice.";

export function getLocalizedMarketDisclaimer(lang: "tr" | "en"): string {
  return lang === "en" ? MARKET_DISCLAIMER_TEXT_EN : MARKET_DISCLAIMER_TEXT;
}

export type MarketTabId = "forex" | "gold" | "bist" | "crypto";
export type InvestmentSide = "buy" | "sell";

export interface InvestmentTransaction {
  id: string;
  assetId: string; // e.g., "USD", "GOLD_GRAM", "BIST:THYAO", "CRYPTO:BTC"
  symbol: string;
  name: string;
  market: MarketTabId;
  side: InvestmentSide;
  quantity: number;
  unitPrice: number; // TRY per unit
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: number;
}

export interface CustomWatchlistAsset {
  id: string; // "BIST:TCELL" or "CRYPTO:LINK"
  symbol: string;
  name: string;
  market: "bist" | "crypto";
  unitLabel: string;
  addedAt: number;
}

export interface AssetDefinition {
  id: string;
  symbol: string;
  name: string;
  market: MarketTabId;
  unitLabel: string;
  isCustom?: boolean;
}

export interface AssetQuote {
  symbol: string;
  priceTry: number;
  priceUsd?: number;
  buyingTry?: number;
  sellingTry?: number;
  changePct: number | null;
  updatedAt: string | null;
  stale?: boolean;
}

export interface AssetPositionSummary {
  assetId: string;
  quantityHeld: number;
  averageCost: number;
  totalInvested: number; // Remaining cost basis of open position
  totalBoughtAmount: number;
  currentValue: number;
  unrealizedPnl: number;
  realizedPnl: number;
  netPnl: number;
  marginPct: number;
  hasLivePrice: boolean;
  transactionCount: number;
}

export interface PortfolioState {
  transactions: InvestmentTransaction[];
  customWatchlist: CustomWatchlistAsset[];
  updatedAt: string;
}

export const DEFAULT_FOREX_ASSETS: AssetDefinition[] = [
  { id: "USD", symbol: "USD", name: "Amerikan Doları", market: "forex", unitLabel: "1 USD" },
  { id: "EUR", symbol: "EUR", name: "Euro", market: "forex", unitLabel: "1 EUR" },
  { id: "GBP", symbol: "GBP", name: "İngiliz Sterlini", market: "forex", unitLabel: "1 GBP" },
  { id: "CHF", symbol: "CHF", name: "İsviçre Frangı", market: "forex", unitLabel: "1 CHF" },
  { id: "CAD", symbol: "CAD", name: "Kanada Doları", market: "forex", unitLabel: "1 CAD" },
  { id: "AUD", symbol: "AUD", name: "Avustralya Doları", market: "forex", unitLabel: "1 AUD" }
];

export const DEFAULT_GOLD_ASSETS: AssetDefinition[] = [
  { id: "GOLD_GRAM", symbol: "GRA", name: "Gram Altın (24K)", market: "gold", unitLabel: "1 Gram" },
  { id: "GOLD_HAS", symbol: "HAS", name: "Gram Has Altın", market: "gold", unitLabel: "1 Gram" },
  { id: "GOLD_CEYREK", symbol: "CEY", name: "Çeyrek Altın", market: "gold", unitLabel: "1 Adet" },
  { id: "GOLD_YARIM", symbol: "YRM", name: "Yarım Altın", market: "gold", unitLabel: "1 Adet" },
  { id: "GOLD_TAM", symbol: "TAM", name: "Tam Altın", market: "gold", unitLabel: "1 Adet" },
  { id: "GOLD_CUMHURIYET", symbol: "CMR", name: "Cumhuriyet Altını", market: "gold", unitLabel: "1 Adet" },
  { id: "GOLD_ONS", symbol: "XAU", name: "Ons Altın (Uluslararası)", market: "gold", unitLabel: "1 Ons" },
  { id: "SILVER_GRAM", symbol: "XAG", name: "Gram Gümüş", market: "gold", unitLabel: "1 Gram" }
];

export const DEFAULT_BIST_ASSETS: AssetDefinition[] = [
  { id: "BIST:THYAO", symbol: "THYAO", name: "Türk Hava Yolları", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:ASELS", symbol: "ASELS", name: "Aselsan", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:KCHOL", symbol: "KCHOL", name: "Koç Holding", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:TUPRS", symbol: "TUPRS", name: "Tüpraş", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:AKBNK", symbol: "AKBNK", name: "Akbank", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:BIMAS", symbol: "BIMAS", name: "BİM Mağazalar", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:EREGL", symbol: "EREGL", name: "Ereğli Demir Çelik", market: "bist", unitLabel: "1 Pay" },
  { id: "BIST:SASA", symbol: "SASA", name: "SASA Polyester", market: "bist", unitLabel: "1 Pay" }
];

export const DEFAULT_CRYPTO_ASSETS: AssetDefinition[] = [
  { id: "CRYPTO:BTC", symbol: "BTC", name: "Bitcoin", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:ETH", symbol: "ETH", name: "Ethereum", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:SOL", symbol: "SOL", name: "Solana", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:BNB", symbol: "BNB", name: "BNB", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:XRP", symbol: "XRP", name: "Ripple (XRP)", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:AVAX", symbol: "AVAX", name: "Avalanche", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:DOGE", symbol: "DOGE", name: "Dogecoin", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:ADA", symbol: "ADA", name: "Cardano", market: "crypto", unitLabel: "1 Adet" },
  { id: "CRYPTO:USDT", symbol: "USDT", name: "Tether (USDT)", market: "crypto", unitLabel: "1 Adet" }
];

const BIST_CACHE_KEY = "butcem_bist_quotes_cache_v1";
const CRYPTO_CACHE_KEY = "butcem_crypto_quotes_cache_v1";

function getPortfolioStorageKey(): string {
  const user = auth.currentUser;
  const scope = user?.uid || (user?.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, "_") : "guest");
  return `butcem_portfolio_state_v1_${scope}`;
}

export function loadLocalPortfolioState(): PortfolioState {
  try {
    const raw = localStorage.getItem(getPortfolioStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
        customWatchlist: Array.isArray(parsed?.customWatchlist) ? parsed.customWatchlist : [],
        updatedAt: typeof parsed?.updatedAt === "string" ? parsed.updatedAt : ""
      };
    }
  } catch {
    // ignore storage read error
  }
  return { transactions: [], customWatchlist: [], updatedAt: "" };
}

export function saveLocalPortfolioState(state: PortfolioState): void {
  try {
    localStorage.setItem(getPortfolioStorageKey(), JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

export async function loadPortfolioStateFromCloud(): Promise<PortfolioState> {
  const localState = loadLocalPortfolioState();
  const user = auth.currentUser;
  if (!user?.uid) {
    return localState;
  }

  const path = `users/${user.uid}/portfolio/state`;
  try {
    const snap = await getDoc(doc(firestore, "users", user.uid, "portfolio", "state"));
    if (snap.exists()) {
      const data = snap.data() as Partial<PortfolioState>;
      const cloudState: PortfolioState = {
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
        customWatchlist: Array.isArray(data.customWatchlist) ? data.customWatchlist : [],
        updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : ""
      };

      const cloudTime = cloudState.updatedAt ? Date.parse(cloudState.updatedAt) : 0;
      const localTime = localState.updatedAt ? Date.parse(localState.updatedAt) : 0;

      if (cloudTime >= localTime || localState.transactions.length === 0 && localState.customWatchlist.length === 0) {
        saveLocalPortfolioState(cloudState);
        return cloudState;
      }
    }
    return localState;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return localState;
  }
}

export async function savePortfolioState(state: PortfolioState): Promise<void> {
  const stamped: PortfolioState = {
    transactions: state.transactions,
    customWatchlist: state.customWatchlist,
    updatedAt: new Date().toISOString()
  };

  saveLocalPortfolioState(stamped);

  const user = auth.currentUser;
  if (!user?.uid) return;

  const path = `users/${user.uid}/portfolio/state`;
  try {
    const cleaned = deepCleanForFirestore(stamped);
    await setDoc(doc(firestore, "users", user.uid, "portfolio", "state"), cleaned, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function calculateAssetPosition(
  assetId: string,
  transactions: InvestmentTransaction[],
  currentPriceTry: number
): AssetPositionSummary {
  const assetTxs = transactions
    .filter((t) => t.assetId === assetId && t.quantity > 0 && t.unitPrice >= 0)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

  let heldQty = 0;
  let totalCostBasis = 0;
  let totalBoughtAmount = 0;
  let realizedPnl = 0;

  for (const tx of assetTxs) {
    if (tx.side === "buy") {
      heldQty += tx.quantity;
      totalCostBasis += tx.quantity * tx.unitPrice;
      totalBoughtAmount += tx.quantity * tx.unitPrice;
    } else {
      const avgBefore = heldQty > 0 ? totalCostBasis / heldQty : 0;
      const soldQty = Math.min(tx.quantity, heldQty);
      if (soldQty > 0) {
        realizedPnl += soldQty * (tx.unitPrice - avgBefore);
        totalCostBasis = Math.max(0, totalCostBasis - soldQty * avgBefore);
        heldQty = Math.max(0, heldQty - soldQty);
      }
    }
  }

  // Normalize tiny floating point residues
  if (heldQty < 1e-10) {
    heldQty = 0;
    totalCostBasis = 0;
  }

  const hasLivePrice = currentPriceTry > 0;
  const averageCost = heldQty > 0 ? totalCostBasis / heldQty : 0;
  const currentValue = hasLivePrice ? heldQty * currentPriceTry : 0;
  const unrealizedPnl = hasLivePrice && heldQty > 0 ? currentValue - totalCostBasis : 0;
  const netPnl = unrealizedPnl + realizedPnl;

  let marginPct = 0;
  if (totalCostBasis > 0 && hasLivePrice) {
    marginPct = (unrealizedPnl / totalCostBasis) * 100;
  } else if (totalBoughtAmount > 0 && Math.abs(realizedPnl) > 0) {
    marginPct = (realizedPnl / totalBoughtAmount) * 100;
  }

  return {
    assetId,
    quantityHeld: heldQty,
    averageCost,
    totalInvested: totalCostBasis,
    totalBoughtAmount,
    currentValue,
    unrealizedPnl,
    realizedPnl,
    netPnl,
    marginPct,
    hasLivePrice,
    transactionCount: assetTxs.length
  };
}

function loadQuoteCache(key: string): Record<string, AssetQuote> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveQuoteCache(key: string, cache: Record<string, AssetQuote>): void {
  try {
    localStorage.setItem(key, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function getCachedBistQuotes(): Record<string, AssetQuote> {
  return loadQuoteCache(BIST_CACHE_KEY);
}

export function getCachedCryptoQuotes(): Record<string, AssetQuote> {
  return loadQuoteCache(CRYPTO_CACHE_KEY);
}

function formatNowTr(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface MarketNewsItem {
  title: string;
  link: string;
  source: string;
  publishedAt: string;
}

export interface MarketTipItem {
  id: string;
  title: string;
  body: string;
  tag: string;
}

export const MARKET_TIPS: MarketTipItem[] = [
  {
    id: "spread",
    title: "Alış-Satış Makasına Dikkat Edin",
    body: "Döviz ve altın alımlarında sadece satış fiyatını değil, alış-satış farkını (makas) da takip etmek gerçek maliyetinizi daha net görmenizi sağlar.",
    tag: "Maliyet"
  },
  {
    id: "dca",
    title: "Kademeli Alım ve Ortalama Maliyet",
    body: "Alım kayıtlarınızı tarihleriyle girdiğinizde ortalama maliyetiniz otomatik hesaplanır; tek seferde yüksek fiyat riskini takip etmenize yardımcı olur.",
    tag: "Disiplin"
  },
  {
    id: "emergency",
    title: "Önce Acil Durum & Borç Dengesi",
    body: "Yüksek maliyetli borçlar aktifken birikim planını dengede tutmak ve temel giderler için ayrı bir rezerv ayırmak bütçe stresini azaltır.",
    tag: "Bütçe"
  },
  {
    id: "diversify",
    title: "Tek Varlığa Bağlı Kalmayın",
    body: "Döviz, altın, hisse ve kripto takibini aynı ekranda izleyerek toplam dağılımınızı ve ağırlığınızı düzenli aralıklarla gözden geçirebilirsiniz.",
    tag: "Risk"
  }
];

export const MARKET_TIPS_EN: MarketTipItem[] = [
  {
    id: "spread",
    title: "Watch the Buy-Sell Spread",
    body: "When buying forex or gold, tracking the bid-ask spread—not just the selling price—gives a clearer picture of your real cost.",
    tag: "Cost"
  },
  {
    id: "dca",
    title: "Staged Buying & Average Cost",
    body: "Recording purchases with dates automatically calculates your average cost, helping you manage the risk of buying all at once at a peak.",
    tag: "Discipline"
  },
  {
    id: "emergency",
    title: "Emergency Fund & Debt Balance First",
    body: "Keeping a separate reserve for essentials and balancing savings while paying off high-interest debt reduces financial stress.",
    tag: "Budget"
  },
  {
    id: "diversify",
    title: "Don't Rely on a Single Asset",
    body: "Monitoring forex, gold, stocks, and crypto on one screen helps you regularly review your overall allocation and exposure.",
    tag: "Risk"
  }
];

export function getLocalizedMarketTips(lang: "tr" | "en"): MarketTipItem[] {
  return lang === "en" ? MARKET_TIPS_EN : MARKET_TIPS;
}

const ASSET_NAME_EN_MAP: Record<string, string> = {
  USD: "US Dollar",
  EUR: "Euro",
  GBP: "British Pound",
  CHF: "Swiss Franc",
  CAD: "Canadian Dollar",
  AUD: "Australian Dollar",
  GOLD_GRAM: "Gram Gold (24K)",
  GOLD_HAS: "Pure Gram Gold",
  GOLD_CEYREK: "Quarter Gold Coin",
  GOLD_YARIM: "Half Gold Coin",
  GOLD_TAM: "Full Gold Coin",
  GOLD_CUMHURIYET: "Republic Gold Coin",
  GOLD_ONS: "Gold Ounce (Spot)",
  SILVER_GRAM: "Gram Silver",
  "BIST:THYAO": "Turkish Airlines",
  "BIST:BIMAS": "BIM Stores",
  "BIST:EREGL": "Eregli Iron & Steel"
};

const UNIT_LABEL_EN_MAP: Record<string, string> = {
  "1 Gram": "1 Gram",
  "1 Adet": "1 Unit",
  "1 Ons": "1 Oz",
  "1 Pay": "1 Share"
};

export function localizeAssetName(asset: { id: string; name: string }, lang: "tr" | "en"): string {
  if (lang !== "en") return asset.name;
  return ASSET_NAME_EN_MAP[asset.id] || asset.name;
}

export function localizeUnitLabel(unitLabel: string, lang: "tr" | "en"): string {
  if (lang !== "en") return unitLabel;
  return UNIT_LABEL_EN_MAP[unitLabel] || unitLabel;
}

const NEWS_CACHE_KEY = "butcem_market_news_cache_v1";

export function getCachedMarketNews(): MarketNewsItem[] {
  try {
    const raw = localStorage.getItem(NEWS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 6500): Promise<Response | null> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

const NEWS_DIRECT_FEEDS = [
  { name: "Bloomberg HT", url: "https://www.bloomberght.com/rss" },
  { name: "TRT Haber Ekonomi", url: "https://www.trthaber.com/ekonomi_articles.rss" },
  { name: "AA Ekonomi", url: "https://www.aa.com.tr/tr/rss/default?cat=ekonomi" }
];

function cleanNewsText(raw: string): string {
  return String(raw || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : "";
    })
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function formatNewsDate(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]} ${isoMatch[4]}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(parsed.getDate())}.${pad(parsed.getMonth() + 1)}.${parsed.getFullYear()} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  }
  return "";
}

function normalizeNewsItems(rawItems: any[]): MarketNewsItem[] {
  const results: MarketNewsItem[] = [];
  for (const it of rawItems) {
    const title = cleanNewsText(it?.title);
    const link = String(it?.link || "").trim();
    const source = cleanNewsText(it?.source) || "Ekonomi";
    const publishedAt = formatNewsDate(it?.publishedAt || it?.pubDate || "");
    if (!title || !/^https?:\/\//i.test(link)) continue;
    if (!results.some((r) => r.title === title)) {
      results.push({ title, link, source, publishedAt });
    }
    if (results.length >= 8) break;
  }
  return results;
}

export async function fetchMarketNews(): Promise<{ items: MarketNewsItem[]; stale: boolean }> {
  const existing = getCachedMarketNews();
  const url = getApiUrl(`/api/market/news?t=${Date.now()}`);
  const shouldTryProxy = url.startsWith("http") || !isCapacitorOrStaticLocalOrigin();

  // 1. Primary on web/server hosts: backend RSS proxy (/api/market/news)
  if (shouldTryProxy) {
    const res = await fetchWithTimeout(url, { cache: "no-store" }, 6500);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.items) && data.items.length > 0) {
        const cleaned = normalizeNewsItems(data.items);
        if (cleaned.length > 0) {
          try {
            localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify(cleaned));
          } catch {
            // ignore
          }
          return { items: cleaned, stale: Boolean(data.stale) };
        }
      }
    }
  }

  // 2. Direct CORS-simple fallback (works inside Capacitor APK & static builds without backend proxy)
  const collected: MarketNewsItem[] = [];
  for (const feed of NEWS_DIRECT_FEEDS) {
    const rss2JsonUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
    const res = await fetchWithTimeout(rss2JsonUrl, { cache: "no-store" }, 6500);
    if (!res || !res.ok) continue;
    const data = await res.json().catch(() => null);
    if (data?.status !== "ok" || !Array.isArray(data.items)) continue;
    for (const rawItem of data.items.slice(0, 5)) {
      const title = cleanNewsText(rawItem?.title);
      const link = String(rawItem?.link || "").trim();
      const publishedAt = formatNewsDate(rawItem?.pubDate || "");
      if (!title || !/^https?:\/\//i.test(link)) continue;
      if (!collected.some((c) => c.title === title)) {
        collected.push({ title, link, source: feed.name, publishedAt });
      }
      if (collected.length >= 8) break;
    }
    if (collected.length >= 8) break;
  }

  if (collected.length > 0) {
    const finalItems = collected.slice(0, 8);
    try {
      localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify(finalItems));
    } catch {
      // ignore
    }
    return { items: finalItems, stale: false };
  }

  return { items: existing, stale: existing.length > 0 };
}

export async function fetchBistQuotes(
  symbols: string[]
): Promise<{ quotes: Record<string, AssetQuote>; stale: boolean; failed?: boolean }> {
  const cleanSymbols = Array.from(
    new Set(
      symbols
        .map((s) => s.trim().toUpperCase().replace(/\.IS$/, ""))
        .filter((s) => /^[A-Z0-9]{2,10}$/.test(s))
    )
  );
  const existing = loadQuoteCache(BIST_CACHE_KEY);
  if (cleanSymbols.length === 0) {
    return { quotes: existing, stale: false };
  }

  const next: Record<string, AssetQuote> = { ...existing };
  let stale = false;
  let loadedCount = 0;

  // 1. Primary on web/server hosts: Backend proxy (/api/market/bist)
  const apiUrl = getApiUrl(`/api/market/bist?symbols=${encodeURIComponent(cleanSymbols.join(","))}&t=${Date.now()}`);
  const shouldTryProxy = apiUrl.startsWith("http") || !isCapacitorOrStaticLocalOrigin();

  if (shouldTryProxy) {
    const res = await fetchWithTimeout(apiUrl, { cache: "no-store" }, 7000);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.success && data.quotes && typeof data.quotes === "object") {
        for (const [sym, q] of Object.entries<any>(data.quotes)) {
          const priceTry = parseMarketNumber(q?.priceTry ?? q?.price);
          if (priceTry && priceTry > 0) {
            next[sym] = {
              symbol: sym,
              priceTry: Number(priceTry.toFixed(2)),
              changePct: q?.changePct !== null && q?.changePct !== undefined ? Number(q.changePct) : null,
              updatedAt: typeof q?.updatedAt === "string" ? q.updatedAt : formatNowTr(),
              stale: Boolean(q?.stale)
            };
            loadedCount++;
          }
        }
        if (loadedCount > 0) {
          stale = Boolean(data.stale);
          saveQuoteCache(BIST_CACHE_KEY, next);
          return { quotes: next, stale };
        }
      }
    }
  }

  // 2. Direct browser/APK fallback: TradingView Turkey Scanner
  // CRITICAL: Use text/plain to stay a CORS simple request (TradingView OPTIONS only allows Referer,Accept!)
  const tvRes = await fetchWithTimeout(
    "https://scanner.tradingview.com/turkey/scan",
    {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        Accept: "application/json"
      },
      body: JSON.stringify({
        symbols: {
          tickers: cleanSymbols.map((s) => `BIST:${s}`),
          query: { types: [] }
        },
        columns: ["close", "change"]
      })
    },
    7000
  );

  if (tvRes && tvRes.ok) {
    const tvData: any = await tvRes.json().catch(() => null);
    const rows = Array.isArray(tvData?.data) ? tvData.data : [];
    const stamp = formatNowTr();
    for (const row of rows) {
      const sym = String(row?.s || "").replace(/^BIST:/i, "").toUpperCase();
      const cols = Array.isArray(row?.d) ? row.d : [];
      const priceTry = parseMarketNumber(cols[0]);
      const changePct = parseMarketNumber(cols[1]);
      if (sym && priceTry && priceTry > 0) {
        next[sym] = {
          symbol: sym,
          priceTry: Number(priceTry.toFixed(2)),
          changePct: changePct !== null ? Number(changePct.toFixed(2)) : null,
          updatedAt: stamp,
          stale: false
        };
        loadedCount++;
      }
    }
    if (loadedCount > 0) {
      saveQuoteCache(BIST_CACHE_KEY, next);
      return { quotes: next, stale: false };
    }
  }

  stale = true;
  for (const sym of cleanSymbols) {
    if (next[sym]) {
      next[sym] = { ...next[sym], stale: true };
    }
  }
  return { quotes: next, stale, failed: loadedCount === 0 };
}

export async function fetchCryptoQuotes(
  symbols: string[],
  usdTry: number
): Promise<{ quotes: Record<string, AssetQuote>; stale: boolean }> {
  const cleanSymbols = Array.from(
    new Set(
      symbols
        .map((s) => s.trim().toUpperCase().replace(/USDT$/, ""))
        .filter((s) => /^[A-Z0-9]{2,12}$/.test(s))
    )
  );
  const existing = loadQuoteCache(CRYPTO_CACHE_KEY);
  if (cleanSymbols.length === 0) {
    return { quotes: existing, stale: false };
  }

  const next: Record<string, AssetQuote> = { ...existing };
  let stale = false;
  let loadedFromProxy = false;

  // 1. Try server proxy on web/server hosts
  const apiUrl = getApiUrl(`/api/market/crypto?symbols=${encodeURIComponent(cleanSymbols.join(","))}&t=${Date.now()}`);
  const shouldTryProxy = apiUrl.startsWith("http") || !isCapacitorOrStaticLocalOrigin();

  if (shouldTryProxy) {
    const res = await fetchWithTimeout(apiUrl, { cache: "no-store" }, 7000);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.success && data.quotes && typeof data.quotes === "object") {
        const effUsd = Number(data.usdTry) > 0 ? Number(data.usdTry) : usdTry;
        for (const [sym, q] of Object.entries<any>(data.quotes)) {
          const priceUsd = parseMarketNumber(q?.priceUsd ?? q?.price);
          const rawTry = parseMarketNumber(q?.priceTry);
          const priceTry = rawTry && rawTry > 0 ? rawTry : (priceUsd && effUsd > 0 ? priceUsd * effUsd : 0);
          if (priceUsd && priceUsd > 0) {
            next[sym] = {
              symbol: sym,
              priceUsd,
              priceTry: priceTry > 0 ? Number(priceTry.toFixed(2)) : (existing[sym]?.priceTry || 0),
              changePct: q?.changePct !== null && q?.changePct !== undefined ? Number(q.changePct) : null,
              updatedAt: typeof q?.updatedAt === "string" ? q.updatedAt : formatNowTr(),
              stale: Boolean(q?.stale)
            };
          }
        }
        stale = Boolean(data.stale);
        loadedFromProxy = true;
        saveQuoteCache(CRYPTO_CACHE_KEY, next);
        return { quotes: next, stale };
      }
    }
  }

  // 2. Direct Binance CORS-simple fallback for standalone Android APK / static hosting
  if (!loadedFromProxy) {
    const nonStable = cleanSymbols.filter((s) => s !== "USDT");
    if (cleanSymbols.includes("USDT") && usdTry > 0) {
      next.USDT = {
        symbol: "USDT",
        priceUsd: 1,
        priceTry: Number(usdTry.toFixed(2)),
        changePct: 0,
        updatedAt: formatNowTr(),
        stale: false
      };
    }
    if (nonStable.length > 0) {
      const param = JSON.stringify(nonStable.map((s) => `${s}USDT`));
      const bRes = await fetchWithTimeout(
        `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(param)}`,
        { cache: "no-store" },
        6500
      );
      let list: any[] = [];
      if (bRes && bRes.ok) {
        const parsed = await bRes.json().catch(() => null);
        if (Array.isArray(parsed)) list = parsed;
      }
      if (list.length === 0) {
        const singles = await Promise.all(
          nonStable.map(async (s) => {
            const r = await fetchWithTimeout(
              `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(`${s}USDT`)}`,
              { cache: "no-store" },
              5000
            );
            if (!r || !r.ok) return null;
            return await r.json().catch(() => null);
          })
        );
        list = singles.filter(Boolean);
      }
      if (list.length > 0) {
        const stamp = formatNowTr();
        for (const item of list) {
          const sym = String(item?.symbol || "").replace("USDT", "");
          const priceUsd = parseMarketNumber(item?.lastPrice);
          const chg = parseMarketNumber(item?.priceChangePercent);
          if (sym && priceUsd && priceUsd > 0) {
            const dec = priceUsd < 2 ? 4 : 2;
            next[sym] = {
              symbol: sym,
              priceUsd: Number(priceUsd.toFixed(dec)),
              priceTry: usdTry > 0 ? Number((priceUsd * usdTry).toFixed(2)) : (existing[sym]?.priceTry || 0),
              changePct: chg !== null ? Number(chg.toFixed(2)) : null,
              updatedAt: stamp,
              stale: false
            };
          }
        }
        saveQuoteCache(CRYPTO_CACHE_KEY, next);
        return { quotes: next, stale: false };
      }
    }
  }

  stale = true;
  for (const sym of cleanSymbols) {
    if (next[sym]) {
      next[sym] = { ...next[sym], stale: true };
    }
  }
  return { quotes: next, stale };
}
