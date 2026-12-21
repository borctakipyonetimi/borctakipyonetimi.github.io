import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { getApiUrl } from "./api";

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

  // Fetch consistent live FX, gold & core crypto quotes.
  // Never overwrite existing valid prices with fabricated fallback numbers.
  const updateRatesFromAPI = useCallback(
    async (force = false): Promise<boolean> => {
      if (isUpdatingRef.current) return false;
      isUpdatingRef.current = true;
      setIsFetching(true);

      const now = Date.now();
      let success = false;

      // --- PHASE 1: Server-Side Proxy (/api/rates) ---
      try {
        const serverRes = await fetch(
          getApiUrl(`/api/rates?t=${now}${force ? "&force=true" : ""}`),
          { headers: { "Cache-Control": "no-cache" } }
        );
        if (serverRes.ok) {
          const serverData = await serverRes.json();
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
            const stamp = typeof serverData.lastUpdated === "string" && serverData.lastUpdated.trim()
              ? serverData.lastUpdated.trim()
              : formatTrTimestamp(new Date(now));
            const source = typeof serverData.source === "string" && serverData.source.trim()
              ? serverData.source.trim()
              : "Truncgil Finans (Canlı TR)";

            persistValidSnapshot(incomingRates, incomingDetails, stamp, source, now);
            const staleFlag = Boolean(serverData.stale);
            setIsLive(!staleFlag);
            setIsStale(staleFlag);
            success = !staleFlag;

            setIsFetching(false);
            isUpdatingRef.current = false;
            return success;
          }
        }
      } catch {
        // Proceed to direct client fetch (e.g., standalone APK / offline proxy)
      }

      // --- PHASE 2: Direct Authoritative Browser Fetch (Truncgil + Gold-API + Binance) ---
      try {
        const truncRes = await fetch("https://finans.truncgil.com/v4/today.json", {
          cache: "no-store",
          headers: { Accept: "application/json" }
        }).catch(() => null);

        if (truncRes && truncRes.ok) {
          const tData: any = await truncRes.json().catch(() => null);
          if (tData && typeof tData === "object") {
            const nextRates: Record<string, number> = { ...ratesRef.current, TRY: 1 };
            const nextDetails: Record<string, RateDetail> = { ...detailsRef.current };

            const spec: Array<{ srcKey: string; outKey: string; decimals: number }> = [
              { srcKey: "USD", outKey: "USD", decimals: 4 },
              { srcKey: "EUR", outKey: "EUR", decimals: 4 },
              { srcKey: "GBP", outKey: "GBP", decimals: 4 },
              { srcKey: "CHF", outKey: "CHF", decimals: 4 },
              { srcKey: "CAD", outKey: "CAD", decimals: 4 },
              { srcKey: "AUD", outKey: "AUD", decimals: 4 },
              { srcKey: "GRA", outKey: "GOLD_GRAM", decimals: 2 },
              { srcKey: "HAS", outKey: "GOLD_HAS", decimals: 2 },
              { srcKey: "CEYREKALTIN", outKey: "GOLD_CEYREK", decimals: 2 },
              { srcKey: "YARIMALTIN", outKey: "GOLD_YARIM", decimals: 2 },
              { srcKey: "TAMALTIN", outKey: "GOLD_TAM", decimals: 2 },
              { srcKey: "CUMHURIYETALTINI", outKey: "GOLD_CUMHURIYET", decimals: 2 },
              { srcKey: "GUMUS", outKey: "SILVER_GRAM", decimals: 2 }
            ];

            for (const item of spec) {
              const parsed = extractTruncgilDetail(tData[item.srcKey]);
              if (parsed) {
                nextDetails[item.outKey] = parsed;
                nextRates[item.outKey] = Number(parsed.selling.toFixed(item.decimals));
              }
            }

            if (nextRates.USD > 0 && nextRates.GOLD_GRAM > 0) {
              const usdRate = nextRates.USD;
              const expectedOns = (nextRates.GOLD_GRAM * TROY_OZ_TO_GRAM) / usdRate;

              // Cross-check XAU/USD spot price against Turkish gram gold parity
              let ons = expectedOns;
              try {
                const goldRes = await fetch("https://api.gold-api.com/price/XAU", {
                  cache: "no-store",
                  headers: { Accept: "application/json" }
                }).catch(() => null);
                if (goldRes && goldRes.ok) {
                  const gData = await goldRes.json().catch(() => null);
                  const spot = parseMarketNumber(gData?.price);
                  if (spot && spot > 0) {
                    const drift = Math.abs(spot - expectedOns) / expectedOns;
                    if (drift <= 0.25) {
                      ons = spot;
                    }
                  }
                }
              } catch {
                // keep parity-derived ons from live goldGram & usdRate
              }

              nextRates.GOLD_ONS = Number(ons.toFixed(2));
              nextDetails.GOLD_ONS = {
                buying: Number(ons.toFixed(2)),
                selling: Number(ons.toFixed(2)),
                change: nextDetails.GOLD_GRAM?.change ?? 0
              };

              // Live crypto quotes from Binance (strictly live, no invented defaults)
              const coreCryptos = ["BTC", "ETH", "SOL", "BNB", "XRP", "AVAX", "DOGE", "ADA"];
              try {
                const symbolsParam = JSON.stringify(coreCryptos.map((s) => `${s}USDT`));
                const cryptoRes = await fetch(
                  `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
                  { cache: "no-store" }
                ).catch(() => null);
                if (cryptoRes && cryptoRes.ok) {
                  const bList = await cryptoRes.json().catch(() => null);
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
                  }
                }
              } catch {
                // Keep previously valid crypto prices; update TRY value from live USD if present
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

              const stamp = formatTruncgilDate(tData.Update_Date);
              persistValidSnapshot(nextRates, nextDetails, stamp, "Truncgil Finans (Doğrudan)", now);
              setIsLive(true);
              setIsStale(false);
              success = true;
            }
          }
        }
      } catch {
        // Keep last valid snapshot untouched
      }

      if (!success) {
        setIsLive(false);
        setIsStale(true);
      }

      setIsFetching(false);
      isUpdatingRef.current = false;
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

      let locale = "tr-TR";
      if (activeCurrency === "USD") locale = "en-US";
      if (activeCurrency === "EUR") locale = "de-DE";
      if (activeCurrency === "GBP") locale = "en-GB";

      const isTry = activeCurrency === "TRY";
      return `${currencySymbol}${converted.toLocaleString(locale, {
        minimumFractionDigits: isTry ? 0 : 2,
        maximumFractionDigits: 2
      })}`;
    },
    [convert, activeCurrency, currencySymbol]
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
