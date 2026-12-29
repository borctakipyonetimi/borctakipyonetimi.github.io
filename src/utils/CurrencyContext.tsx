import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { getApiUrl, isCapacitorOrStaticLocalOrigin } from "./api";
import { useLanguageOptional } from "../context/LanguageContext";
import { getLanguageLocale } from "./i18nFormat";

export type CurrencyType = "TRY" | "USD" | "EUR" | "GBP";

export interface RateDetail {
  buying: number;
  selling: number;
  change: number;
}

interface CurrencyContextProps {
  activeCurrency: CurrencyType;
  setActiveCurrency: (currency: CurrencyType) => void;
  rates: Record<string, number>;
  rateDetails: Record<string, RateDetail>;
  rateChanges: Record<string, number>;
  setRates: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  convert: (amount: number) => number;
  format: (amount: number) => string;
  currencySymbol: string;
  isFetching: boolean;
  lastUpdated: string | null;
  updateRatesFromAPI: (force?: boolean) => Promise<boolean>;
  nextRefreshSec: number;
  isLive: boolean;
  isStale: boolean;
  hasLiveSnapshot: boolean;
  dataSource: string | null;
}

const CurrencyContext = createContext<CurrencyContextProps | undefined>(undefined);

const TROY_OZ_TO_GRAM = 31.1034768;
const RATES_KEY = "butcem_last_valid_rates_v2";
const DETAILS_KEY = "butcem_last_valid_details_v2";
const UPDATED_KEY = "butcem_last_valid_updated_v2";
const SOURCE_KEY = "butcem_last_valid_source_v2";
const TS_KEY = "butcem_last_valid_ts_v2";
const FRESH_TTL_MS = 60 * 1000;

export function parseMarketNumber(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== "string") return null;
  let cleaned = val.trim().replace(/[^\d.,\-+]/g, "");
  if (!cleaned) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(",", ".");
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatTrTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatTruncgilDate(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return formatTrTimestamp();
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (m) return `${m[3]}.${m[2]}.${m[1]} ${m[4]}`;
  return raw.trim();
}

function extractTruncgilDetail(entry: any): RateDetail | null {
  if (!entry || typeof entry !== "object") return null;
  const buying = parseMarketNumber(entry.Buying ?? entry["Alış"] ?? entry.alis);
  const selling = parseMarketNumber(entry.Selling ?? entry["Satış"] ?? entry.satis);
  const change = parseMarketNumber(entry.Change ?? entry["Değişim"] ?? entry.degisim) ?? 0;

  const validSell = selling && selling > 0 ? selling : (buying && buying > 0 ? buying : null);
  const validBuy = buying && buying > 0 ? buying : validSell;
  if (!validSell || !validBuy) return null;

  return {
    buying: Number(validBuy.toFixed(4)),
    selling: Number(validSell.toFixed(4)),
    change: Number(change.toFixed(2))
  };
}

function buildChangesMap(details: Record<string, RateDetail>): Record<string, number> {
  const changes: Record<string, number> = {};
  for (const k of Object.keys(details)) {
    changes[k] = details[k]?.change ?? 0;
  }
  return changes;
}

async function fetchJsonSimple(url: string, timeoutMs = 7000): Promise<any | null> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // Use no custom CORS-preflight headers so every browser & Android WebView allows the request
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

function loadSavedSnapshot(): {
  rates: Record<string, number>;
  details: Record<string, RateDetail>;
  lastUpdated: string | null;
  source: string | null;
  ts: number;
} {
  try {
    const rawRates = localStorage.getItem(RATES_KEY);
    const rawDetails = localStorage.getItem(DETAILS_KEY);
    const rawUpdated = localStorage.getItem(UPDATED_KEY);
    const rawSource = localStorage.getItem(SOURCE_KEY);
    const rawTs = Number(localStorage.getItem(TS_KEY) || "0");

    if (rawRates) {
      const parsedRates = JSON.parse(rawRates);
      if (parsedRates && typeof parsedRates === "object" && Number(parsedRates.USD) > 0) {
        let parsedDetails: Record<string, RateDetail> = {};
        if (rawDetails) {
          try {
            parsedDetails = JSON.parse(rawDetails) || {};
          } catch {
            parsedDetails = {};
          }
        }
        return {
          rates: { TRY: 1, ...parsedRates },
          details: parsedDetails,
          lastUpdated: rawUpdated || null,
          source: rawSource || null,
          ts: Number.isFinite(rawTs) ? rawTs : 0
        };
      }
    }
  } catch {
    // ignore storage parse error
  }
  return { rates: { TRY: 1 }, details: {}, lastUpdated: null, source: null, ts: 0 };
}

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSnapshot = useMemo(() => loadSavedSnapshot(), []);
  const langCtx = useLanguageOptional();
  const activeLocale = langCtx?.locale || getLanguageLocale("tr");

  const [activeCurrency, setActiveCurrencySetting] = useState<CurrencyType>(() => {
    return (localStorage.getItem("activeCurrency") as CurrencyType) || "TRY";
  });

  const [rates, setRates] = useState<Record<string, number>>(initialSnapshot.rates);
  const [rateDetails, setRateDetails] = useState<Record<string, RateDetail>>(initialSnapshot.details);
  const [rateChanges, setRateChanges] = useState<Record<string, number>>(() =>
    buildChangesMap(initialSnapshot.details)
  );
  const [lastUpdated, setLastUpdated] = useState<string | null>(initialSnapshot.lastUpdated);
  const [dataSource, setDataSource] = useState<string | null>(initialSnapshot.source);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isLive, setIsLive] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(Boolean(initialSnapshot.rates.USD));

  const isUpdatingRef = useRef<boolean>(false);
  const ratesRef = useRef<Record<string, number>>(initialSnapshot.rates);
  const detailsRef = useRef<Record<string, RateDetail>>(initialSnapshot.details);

  useEffect(() => {
    ratesRef.current = rates;
  }, [rates]);

  useEffect(() => {
    detailsRef.current = rateDetails;
  }, [rateDetails]);

  const persistValidSnapshot = useCallback(
    (
      nextRates: Record<string, number>,
      nextDetails: Record<string, RateDetail>,
      stamp: string,
      source: string,
      nowMs: number
    ) => {
      const normalizedRates: Record<string, number> = { ...nextRates, TRY: 1 };
      setRates(normalizedRates);
      setRateDetails(nextDetails);
      setRateChanges(buildChangesMap(nextDetails));
      setLastUpdated(stamp);
      setDataSource(source);
      ratesRef.current = normalizedRates;
      detailsRef.current = nextDetails;

      try {
        localStorage.setItem(RATES_KEY, JSON.stringify(normalizedRates));
        localStorage.setItem(DETAILS_KEY, JSON.stringify(nextDetails));
        localStorage.setItem(UPDATED_KEY, stamp);
        localStorage.setItem(SOURCE_KEY, source);
        localStorage.setItem(TS_KEY, String(nowMs));
      } catch {
        // ignore quota errors
      }
    },
    []
  );

  // Multi-tier CORS-safe live rate fetcher. Never deadlocks and never invents fake numbers.
  const updateRatesFromAPI = useCallback(
    async (force = false): Promise<boolean> => {
      if (isUpdatingRef.current) return false;
      isUpdatingRef.current = true;
      setIsFetching(true);

      const now = Date.now();
      let success = false;

      try {
        const isStaticOrApk = isCapacitorOrStaticLocalOrigin();
        const apiUrl = getApiUrl(`/api/rates?t=${now}${force ? "&force=true" : ""}`);
        const shouldTryProxy = apiUrl.startsWith("http") || !isStaticOrApk;

        // --- PHASE 1: Backend proxy (/api/rates) on web/server hosts ---
        if (shouldTryProxy) {
          const serverData = await fetchJsonSimple(apiUrl, 7000);
          if (
            serverData &&
            serverData.success &&
            serverData.rates &&
            Number(serverData.rates.USD) > 0 &&
            Number(serverData.rates.GOLD_GRAM) > 0
          ) {
            const incomingDetails: Record<string, RateDetail> = {
              ...detailsRef.current,
              ...(serverData.details || {})
            };
            const incomingRates: Record<string, number> = {
              ...ratesRef.current,
              ...serverData.rates,
              TRY: 1
            };
            const stamp =
              typeof serverData.lastUpdated === "string" && serverData.lastUpdated.trim()
                ? serverData.lastUpdated.trim()
                : formatTrTimestamp(new Date(now));
            const source =
              typeof serverData.source === "string" && serverData.source.trim()
                ? serverData.source.trim()
                : "Truncgil Finans (Canlı TR)";

            persistValidSnapshot(incomingRates, incomingDetails, stamp, source, now);
            const staleFlag = Boolean(serverData.stale);
            setIsLive(!staleFlag);
            setIsStale(staleFlag);
            success = !staleFlag;
            if (success) return true;
          }
        }

        // --- PHASE 2: Direct CORS-safe Truncgil v4 -> legacy today.json ---
        let nextRates: Record<string, number> = { ...ratesRef.current, TRY: 1 };
        let nextDetails: Record<string, RateDetail> = { ...detailsRef.current };
        let loadedStamp = "";
        let loadedSource = "";
        let hasCoreFxAndGold = false;

        let tData = await fetchJsonSimple(`https://finans.truncgil.com/v4/today.json?t=${now}`, 6500);
        if (!tData) {
          tData = await fetchJsonSimple(`https://finans.truncgil.com/today.json?t=${now}`, 6000);
        }

        if (tData && typeof tData === "object") {
          const spec: Array<{ srcKey: string[]; outKey: string; decimals: number }> = [
            { srcKey: ["USD"], outKey: "USD", decimals: 4 },
            { srcKey: ["EUR"], outKey: "EUR", decimals: 4 },
            { srcKey: ["GBP"], outKey: "GBP", decimals: 4 },
            { srcKey: ["CHF"], outKey: "CHF", decimals: 4 },
            { srcKey: ["CAD"], outKey: "CAD", decimals: 4 },
            { srcKey: ["AUD"], outKey: "AUD", decimals: 4 },
            { srcKey: ["GRA", "gram-altin"], outKey: "GOLD_GRAM", decimals: 2 },
            { srcKey: ["HAS", "gram-has-altin"], outKey: "GOLD_HAS", decimals: 2 },
            { srcKey: ["CEYREKALTIN", "ceyrek-altin"], outKey: "GOLD_CEYREK", decimals: 2 },
            { srcKey: ["YARIMALTIN", "yarim-altin"], outKey: "GOLD_YARIM", decimals: 2 },
            { srcKey: ["TAMALTIN", "tam-altin"], outKey: "GOLD_TAM", decimals: 2 },
            { srcKey: ["CUMHURIYETALTINI", "cumhuriyet-altini"], outKey: "GOLD_CUMHURIYET", decimals: 2 },
            { srcKey: ["GUMUS", "gumus"], outKey: "SILVER_GRAM", decimals: 2 }
          ];

          for (const item of spec) {
            for (const key of item.srcKey) {
              const parsed = extractTruncgilDetail(tData[key]);
              if (parsed) {
                nextDetails[item.outKey] = parsed;
                nextRates[item.outKey] = Number(parsed.selling.toFixed(item.decimals));
                break;
              }
            }
          }

          if (nextRates.USD > 0 && nextRates.GOLD_GRAM > 0) {
            hasCoreFxAndGold = true;
            loadedStamp = formatTruncgilDate(tData.Update_Date);
            loadedSource = "Truncgil Finans (Canlı)";
          }
        }

        // --- PHASE 3: Direct Live Open ER API + Gold-API XAU/XAG (no hardcoded fake prices) ---
        if (!hasCoreFxAndGold) {
          const [erData, xauData, xagData] = await Promise.all([
            fetchJsonSimple(`https://open.er-api.com/v6/latest/USD?t=${now}`, 6000),
            fetchJsonSimple("https://api.gold-api.com/price/XAU", 6000),
            fetchJsonSimple("https://api.gold-api.com/price/XAG", 5000)
          ]);
          const erTry = parseMarketNumber(erData?.rates?.TRY);
          const liveXau = parseMarketNumber(xauData?.price);
          if (erTry && erTry > 0) {
            const fxPairs: Array<[string, number]> = [
              ["USD", erTry],
              ["EUR", erData?.rates?.EUR ? erTry / Number(erData.rates.EUR) : 0],
              ["GBP", erData?.rates?.GBP ? erTry / Number(erData.rates.GBP) : 0],
              ["CHF", erData?.rates?.CHF ? erTry / Number(erData.rates.CHF) : 0],
              ["CAD", erData?.rates?.CAD ? erTry / Number(erData.rates.CAD) : 0],
              ["AUD", erData?.rates?.AUD ? erTry / Number(erData.rates.AUD) : 0]
            ];
            for (const [k, v] of fxPairs) {
              if (v > 0 && Number.isFinite(v)) {
                nextRates[k] = Number(v.toFixed(4));
                nextDetails[k] = {
                  buying: Number(v.toFixed(4)),
                  selling: Number(v.toFixed(4)),
                  change: detailsRef.current[k]?.change ?? 0
                };
              }
            }
            if (liveXau && liveXau > 0) {
              const derivedGram = (liveXau * erTry) / TROY_OZ_TO_GRAM;
              nextRates.GOLD_ONS = Number(liveXau.toFixed(2));
              nextDetails.GOLD_ONS = {
                buying: nextRates.GOLD_ONS,
                selling: nextRates.GOLD_ONS,
                change: detailsRef.current.GOLD_ONS?.change ?? 0
              };
              nextRates.GOLD_GRAM = Number(derivedGram.toFixed(2));
              nextDetails.GOLD_GRAM = {
                buying: nextRates.GOLD_GRAM,
                selling: nextRates.GOLD_GRAM,
                change: detailsRef.current.GOLD_GRAM?.change ?? 0
              };
              const liveXag = parseMarketNumber(xagData?.price);
              if (liveXag && liveXag > 0) {
                const silverGram = Number(((liveXag * erTry) / TROY_OZ_TO_GRAM).toFixed(2));
                nextRates.SILVER_GRAM = silverGram;
                nextDetails.SILVER_GRAM = {
                  buying: silverGram,
                  selling: silverGram,
                  change: detailsRef.current.SILVER_GRAM?.change ?? 0
                };
              }
            }
            hasCoreFxAndGold = nextRates.USD > 0;
            loadedStamp = formatTrTimestamp(new Date(now));
            loadedSource = "Open ER API + Gold-API";
          }
        }

        if (hasCoreFxAndGold && nextRates.USD > 0) {
          const usdRate = nextRates.USD;

          // Cross-check Ons Altın (XAU/USD) against Turkish Gram Altın parity
          if (nextRates.GOLD_GRAM > 0 && !nextRates.GOLD_ONS) {
            const expectedOns = (nextRates.GOLD_GRAM * TROY_OZ_TO_GRAM) / usdRate;
            let ons = expectedOns;
            const gData = await fetchJsonSimple("https://api.gold-api.com/price/XAU", 5000);
            const spot = parseMarketNumber(gData?.price);
            if (spot && spot > 0 && Math.abs(spot - expectedOns) / expectedOns <= 0.25) {
              ons = spot;
            }
            nextRates.GOLD_ONS = Number(ons.toFixed(2));
            nextDetails.GOLD_ONS = {
              buying: nextRates.GOLD_ONS,
              selling: nextRates.GOLD_ONS,
              change: nextDetails.GOLD_GRAM?.change ?? 0
            };
          }

          // Fetch live cryptos from Binance (no custom headers)
          const coreCryptos = ["BTC", "ETH", "SOL", "BNB", "XRP", "AVAX", "DOGE", "ADA"];
          const symbolsParam = JSON.stringify(coreCryptos.map((s) => `${s}USDT`));
          const bList = await fetchJsonSimple(
            `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
            6000
          );
          if (Array.isArray(bList)) {
            for (const item of bList) {
              const sym = String(item?.symbol || "").replace("USDT", "");
              const priceUsd = parseMarketNumber(item?.lastPrice);
              const chg = parseMarketNumber(item?.priceChangePercent) ?? 0;
              if (priceUsd && priceUsd > 0 && coreCryptos.includes(sym)) {
                const dec = priceUsd < 2 ? 4 : 2;
                nextRates[`${sym}_USD`] = Number(priceUsd.toFixed(dec));
                nextRates[`${sym}_TRY`] = Number((priceUsd * usdRate).toFixed(2));
                nextDetails[sym] = {
                  buying: Number(priceUsd.toFixed(dec)),
                  selling: Number(priceUsd.toFixed(dec)),
                  change: Number(chg.toFixed(2))
                };
              }
            }
          } else {
            for (const sym of coreCryptos) {
              const prevUsd = ratesRef.current[`${sym}_USD`];
              if (prevUsd && prevUsd > 0) {
                nextRates[`${sym}_TRY`] = Number((prevUsd * usdRate).toFixed(2));
              }
            }
          }

          nextRates.USDT_USD = 1;
          nextRates.USDT_TRY = Number(usdRate.toFixed(2));
          nextDetails.USDT = { buying: 1, selling: 1, change: nextDetails.USD?.change ?? 0 };

          persistValidSnapshot(nextRates, nextDetails, loadedStamp || formatTrTimestamp(new Date(now)), loadedSource, now);
          setIsLive(true);
          setIsStale(false);
          success = true;
        }
      } catch {
        // Leave last valid snapshot untouched
      } finally {
        if (!success) {
          setIsLive(false);
          setIsStale(true);
        }
        setIsFetching(false);
        isUpdatingRef.current = false;
      }

      return success;
    },
    [persistValidSnapshot]
  );

  // Initial fetch on mount if missing or older than 60 seconds
  useEffect(() => {
    const savedTs = Number(localStorage.getItem(TS_KEY) || "0");
    const isFresh = savedTs > 0 && Date.now() - savedTs < FRESH_TTL_MS && Number(ratesRef.current.USD) > 0;
    if (!isFresh) {
      updateRatesFromAPI(false).catch(() => {});
    } else {
      setIsLive(true);
      setIsStale(false);
    }
  }, [updateRatesFromAPI]);

  // Automatic periodic refresh ticker (60s, paused while tab is hidden)
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startTicker = () => {
      if (intervalId) clearInterval(intervalId);
      intervalId = setInterval(() => {
        if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
        updateRatesFromAPI(false).catch(() => {});
      }, 60000);
    };

    startTicker();

    const handleFocusOrVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        updateRatesFromAPI(false).catch(() => {});
        startTicker();
      } else if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    window.addEventListener("focus", handleFocusOrVisibility);
    document.addEventListener("visibilitychange", handleFocusOrVisibility);

    return () => {
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("focus", handleFocusOrVisibility);
      document.removeEventListener("visibilitychange", handleFocusOrVisibility);
    };
  }, [updateRatesFromAPI]);

  const setActiveCurrency = useCallback((cur: CurrencyType) => {
    setActiveCurrencySetting(cur);
    localStorage.setItem("activeCurrency", cur);
  }, []);

  const convert = useCallback(
    (amount: number): number => {
      if (activeCurrency === "TRY") return amount;
      const rate = rates[activeCurrency];
      if (!rate || rate <= 0) return amount;
      return amount / rate;
    },
    [activeCurrency, rates]
  );

  const currencySymbol = useMemo(() => {
    return activeCurrency === "TRY"
      ? "₺"
      : activeCurrency === "USD"
      ? "$"
      : activeCurrency === "EUR"
      ? "€"
      : "£";
  }, [activeCurrency]);

  const format = useCallback(
    (amount: number): string => {
      const converted = convert(amount);
      const isTry = activeCurrency === "TRY";
      const safeVal = Number.isFinite(converted) ? converted : 0;
      return `${currencySymbol}${safeVal.toLocaleString(activeLocale, {
        minimumFractionDigits: isTry ? 0 : 2,
        maximumFractionDigits: 2
      })}`;
    },
    [convert, activeCurrency, currencySymbol, activeLocale]
  );

  const hasLiveSnapshot = Boolean(rates.USD && rates.USD > 0);

  const contextValue = useMemo(
    () => ({
      activeCurrency,
      setActiveCurrency,
      rates,
      rateDetails,
      rateChanges,
      setRates,
      convert,
      format,
      currencySymbol,
      isFetching,
      lastUpdated,
      updateRatesFromAPI,
      nextRefreshSec: 60,
      isLive,
      isStale,
      hasLiveSnapshot,
      dataSource
    }),
    [
      activeCurrency,
      setActiveCurrency,
      rates,
      rateDetails,
      rateChanges,
      convert,
      format,
      currencySymbol,
      isFetching,
      lastUpdated,
      updateRatesFromAPI,
      isLive,
      isStale,
      hasLiveSnapshot,
      dataSource
    ]
  );

  return <CurrencyContext.Provider value={contextValue}>{children}</CurrencyContext.Provider>;
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
};
