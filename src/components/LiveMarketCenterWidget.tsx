import React, { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Clock,
  Coins,
  DollarSign,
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
  getCachedBistQuotes,
  getCachedCryptoQuotes,
  InvestmentSide,
  InvestmentTransaction,
  loadLocalPortfolioState,
  loadPortfolioStateFromCloud,
  MARKET_DISCLAIMER_TEXT,
  MarketTabId,
  savePortfolioState
} from "../utils/portfolioService";

interface LiveMarketCenterWidgetProps {
  onAskAI?: (prompt: string) => void;
  className?: string;
  showConverter?: boolean;
  triggerToast?: (msg: string) => void;
}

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

const TAB_ITEMS: Array<{ id: MarketTabId; label: string; shortLabel: string }> = [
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

  const [activeTab, setActiveTab] = useState<MarketTabId>("forex");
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

  // Auto-dismiss transient inline notice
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
      const nextUid = u?.uid || null;
      setCurrentUserId(nextUid);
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

  // Combined asset lists per tab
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

  // Refresh BIST & Crypto quotes
  const refreshBist = useCallback(async (extraSymbols: string[] = []) => {
    const syms = Array.from(new Set([...bistAssets.map((a) => a.symbol), ...extraSymbols]));
    setIsBistLoading(true);
    try {
      const { quotes, stale } = await fetchBistQuotes(syms);
      setBistQuotes(quotes);
      setIsBistStale(stale);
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

  // Fetch BIST/Crypto when visiting tabs or having open positions in them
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

  // Resolve current unified quote for any asset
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

      // Crypto
      const cq = cryptoQuotes[asset.symbol];
      if (cq && (cq.priceTry > 0 || (cq.priceUsd && cq.priceUsd > 0))) {
        const priceTry = cq.priceUsd && usdRate > 0 ? cq.priceUsd * usdRate : cq.priceTry;
        return { ...cq, priceTry };
      }
      // Fallback to core rates from CurrencyContext (also strictly live/last-valid)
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

  // Portfolio global summary across all assets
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
          // If live quote isn't loaded yet, keep cost basis to avoid showing misleading -100%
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
        activeTab === "crypto" || transactions.some((t) => t.market === "crypto") ? refreshCrypto() : Promise.resolve(null)
      ]);
      if (ratesOk) {
        showNotice("success", "Piyasa verileri güncellendi.");
      } else {
        showNotice("info", "Bağlantı hatası nedeniyle son geçerli fiyatlar korunuyor.");
      }
    } finally {
      setIsManualRefreshing(false);
    }
  };

  // Add custom BIST or Crypto symbol to watchlist
  const handleAddCustomAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddAssetError(null);

    if (activeTab !== "bist" && activeTab !== "crypto") return;

    const rawSym = newAssetSymbol.trim().toUpperCase().replace(/\.IS$|USDT$/i, "");
    if (!/^[A-Z0-9]{2,12}$/.test(rawSym)) {
      setAddAssetError("Geçerli bir sembol girin (örn. TCELL, LINK).");
      return;
    }

    const prefix = activeTab === "bist" ? "BIST" : "CRYPTO";
    const assetId = `${prefix}:${rawSym}`;
    const alreadyExists = allAssets.some((a) => a.id === assetId);
    if (alreadyExists) {
      setAddAssetError(`${rawSym} zaten takip listenizde bulunuyor.`);
      return;
    }

    setIsAddingAsset(true);
    try {
      if (activeTab === "bist") {
        const fetched = await fetchBistQuotes([rawSym]);
        setBistQuotes(fetched.quotes);
        if (!fetched.quotes[rawSym] || fetched.quotes[rawSym].priceTry <= 0) {
          setAddAssetError(`BIST:${rawSym} için canlı fiyat bulunamadı. Sembolü kontrol edin.`);
          return;
        }
      } else {
        const fetched = await fetchCryptoQuotes([rawSym], usdRate);
        setCryptoQuotes(fetched.quotes);
        if (!fetched.quotes[rawSym] || (!fetched.quotes[rawSym].priceUsd && fetched.quotes[rawSym].priceTry <= 0)) {
          setAddAssetError(`${rawSym}/USDT çifti bulunamadı. Sembolü kontrol edin.`);
          return;
        }
      }

      const newEntry: CustomWatchlistAsset = {
        id: assetId,
        symbol: rawSym,
        name: newAssetName.trim() || (activeTab === "bist" ? `${rawSym} Hisse` : `${rawSym} Kripto`),
        market: activeTab,
        unitLabel: activeTab === "bist" ? "1 Pay" : "1 Adet",
        addedAt: Date.now()
      };

      await persistPortfolio(transactions, [...customWatchlist, newEntry]);
      setNewAssetSymbol("");
      setNewAssetName("");
      setShowAddAssetForm(false);
      showNotice("success", `${rawSym} takip listesine eklendi.`);
    } finally {
      setIsAddingAsset(false);
    }
  };

  const handleRemoveCustomAsset = async (asset: AssetDefinition) => {
    const nextWatchlist = customWatchlist.filter((a) => a.id !== asset.id);
    await persistPortfolio(transactions, nextWatchlist);
    showNotice("info", `${asset.symbol} takip listesinden çıkarıldı.`);
  };

  // Open Buy/Sell modal for an asset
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
      setTradeError("Lütfen 0'dan büyük geçerli bir miktar girin.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setTradeError("Lütfen geçerli bir birim fiyat (₺) girin.");
      return;
    }
    if (!tradeDate) {
      setTradeError("Lütfen işlem tarihini seçin.");
      return;
    }

    if (tradeSide === "sell") {
      const held = selectedAssetPosition?.quantityHeld || 0;
      if (qty > held + 1e-9) {
        setTradeError(`Mevcut miktar (${formatQty(held)}) yetersiz. Daha düşük bir satış miktarı girin.`);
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
        `${selectedAsset.symbol} ${tradeSide === "buy" ? "alış" : "satış"} kaydı eklendi.`
      );
    } catch {
      setTradeError("Kayıt sırasında bir sorun oluştu. Lütfen tekrar deneyin.");
    } finally {
      setIsSavingTrade(false);
    }
  };

  const handleDeleteTrade = async (txId: string) => {
    const next = transactions.filter((t) => t.id !== txId);
    await persistPortfolio(next, customWatchlist);
    showNotice("info", "İşlem kaydı silindi.");
  };

  // Converter calculation (strictly using valid live/last-valid rates)
  const converterOptions = useMemo(
    () => [
      { id: "TRY", label: "TRY (₺)" },
      { id: "USD", label: "USD ($)" },
      { id: "EUR", label: "EUR (€)" },
      { id: "GBP", label: "GBP (£)" },
      { id: "CHF", label: "CHF" },
      { id: "GOLD_GRAM", label: "Gram Altın" },
      { id: "GOLD_CEYREK", label: "Çeyrek Altın" }
    ],
    []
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
    const p = parseDecimalInput(tradeUnitPrice);
    if (!Number.isFinite(q) || !Number.isFinite(p) || q <= 0 || p <= 0) return null;
    return q * p;
  }, [tradeQty, tradeUnitPrice]);

  return (
    <div
      className={`rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#062319] via-[#08291e] to-[#041711] p-3.5 sm:p-4 shadow-xl shadow-black/40 space-y-3.5 text-emerald-50 ${className}`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/25 to-amber-400/20 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-amber-300" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              Canlı Piyasa & Yatırım Portföyü
            </h3>
            {hasLiveSnapshot ? (
              activeTabStale ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35">
                  <Clock className="w-2.5 h-2.5" />
                  SON VERİ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  CANLI
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-300 border border-slate-400/30">
                BEKLENİYOR
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-200/75">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-300/80" />
              {lastUpdated ? `Son güncelleme: ${lastUpdated}` : "Canlı kur bekleniyor"}
            </span>
            {currentUserId && (
              <span className="text-emerald-300/80 font-medium">Bulut yedekleme aktif</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={anyRefreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-100 text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${anyRefreshing ? "animate-spin" : ""}`} />
          <span>{anyRefreshing ? "Yenileniyor" : "Yenile"}</span>
        </button>
      </div>

      {/* Prominent Legal Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-amber-100/95 font-medium">
          {MARKET_DISCLAIMER_TEXT}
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
        <div className="rounded-xl border border-amber-400/25 bg-[#041912]/80 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Wallet className="w-3.5 h-3.5" />
              <span>Kişisel Yatırım Özeti</span>
            </div>
            <span className="text-[10px] font-semibold text-emerald-200/70">
              {portfolioSummary.openPositions} açık varlık
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/20 p-2">
              <div className="text-[10px] text-emerald-200/65">Toplam Yatırım</div>
              <div className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                {formatTry(portfolioSummary.totalInvested)}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/20 p-2">
              <div className="text-[10px] text-emerald-200/65">Güncel Değer</div>
              <div className="text-xs sm:text-sm font-bold text-amber-200 mt-0.5 truncate">
                {formatTry(portfolioSummary.totalCurrentValue)}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/20 p-2">
              <div className="text-[10px] text-emerald-200/65">Net Kâr/Zarar</div>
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
                {portfolioSummary.marginPct >= 0 ? "▲ %" : "▼ %"}
                {Math.abs(portfolioSummary.marginPct).toLocaleString("tr-TR", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </div>
            </div>
          </div>
          {Math.abs(portfolioSummary.totalRealizedPnl) > 0.01 && (
            <div className="text-[10px] text-emerald-200/70">
              Gerçekleşen satış kâr/zararı:{" "}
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
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#041811] border border-emerald-500/20 p-1">
        {TAB_ITEMS.map((tab) => {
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
              className={`px-2 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer truncate ${
                isActive
                  ? "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-md shadow-emerald-950/60 border border-amber-400/40"
                  : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/10 border border-transparent"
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
            <p className="text-[11px] text-emerald-200/70">
              {activeTab === "bist"
                ? "BIST hisse kodlarını takip listenize ekleyebilirsiniz."
                : "Binance USDT çifti olan kripto varlıkları ekleyebilirsiniz."}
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
              <span>{activeTab === "bist" ? "Hisse Ekle" : "Kripto Ekle"}</span>
            </button>
          </div>

          {showAddAssetForm && (
            <form
              onSubmit={handleAddCustomAsset}
              className="rounded-xl border border-amber-400/30 bg-[#041912] p-3 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newAssetSymbol}
                  onChange={(e) => setNewAssetSymbol(e.target.value.toUpperCase())}
                  placeholder={activeTab === "bist" ? "Sembol (örn. TCELL)" : "Sembol (örn. LINK)"}
                  maxLength={12}
                  className="w-full rounded-lg bg-emerald-950/70 border border-emerald-500/30 px-3 py-2 text-xs text-white placeholder-emerald-200/40 focus:outline-none focus:border-amber-400"
                />
                <input
                  type="text"
                  value={newAssetName}
                  onChange={(e) => setNewAssetName(e.target.value)}
                  placeholder="Görünen ad (isteğe bağlı)"
                  maxLength={32}
                  className="w-full rounded-lg bg-emerald-950/70 border border-emerald-500/30 px-3 py-2 text-xs text-white placeholder-emerald-200/40 focus:outline-none focus:border-amber-400"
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
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-emerald-200/80 hover:bg-emerald-500/10 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isAddingAsset}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-emerald-950 text-[11px] font-extrabold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isAddingAsset ? "Kontrol ediliyor..." : "Listeye Ekle"}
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

          return (
            <div
              key={asset.id}
              className="rounded-xl border border-emerald-500/25 bg-gradient-to-br from-[#0a2f22]/90 to-[#061e16]/95 p-3 flex flex-col gap-2.5 hover:border-amber-400/40 transition-colors"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                    {asset.market === "gold" ? (
                      <Coins className="w-4 h-4 text-amber-300" />
                    ) : asset.market === "forex" ? (
                      <DollarSign className="w-4 h-4 text-emerald-300" />
                    ) : isDown ? (
                      <TrendingDown className="w-4 h-4 text-rose-300" />
                    ) : (
                      <TrendingUp className="w-4 h-4 text-emerald-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white truncate">{asset.name}</span>
                      {asset.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomAsset(asset)}
                          title="Listeden çıkar"
                          className="text-emerald-300/50 hover:text-rose-300 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="text-[10px] text-emerald-200/65 font-medium">
                      {asset.symbol} · {asset.unitLabel}
                    </div>
                  </div>
                </div>

                {/* Real Daily Change % Badge */}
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
                    {isUp ? "▲" : isDown ? "▼" : "•"} %
                    {Math.abs(change).toLocaleString("tr-TR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </span>
                ) : (
                  <span className="text-[10px] text-emerald-200/45 shrink-0">—</span>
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
                        <div className="text-[10px] text-emerald-200/70">≈ {formatTry(quote.priceTry, 2)}</div>
                      )}
                      {asset.market === "crypto" && quote.priceUsd && (
                        <div className="text-[10px] text-emerald-200/70">{formatUsd(quote.priceUsd)}</div>
                      )}
                      {(asset.market === "forex" || asset.market === "gold") &&
                        asset.id !== "GOLD_ONS" &&
                        quote.buyingTry &&
                        quote.sellingTry && (
                          <div className="text-[10px] text-emerald-200/60 mt-0.5">
                            Alış {formatTry(quote.buyingTry, asset.market === "forex" ? 4 : 2)} · Satış{" "}
                            {formatTry(quote.sellingTry, asset.market === "forex" ? 4 : 2)}
                          </div>
                        )}
                    </>
                  ) : (
                    <div className="text-xs font-semibold text-emerald-200/55">
                      {(asset.market === "bist" && isBistLoading) ||
                      (asset.market === "crypto" && isCryptoLoading)
                        ? "Yükleniyor..."
                        : "Veri bekleniyor"}
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] text-emerald-200/55 inline-flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    <span>{formatShortTime(quote.updatedAt)}</span>
                  </div>
                  {quote.stale && (
                    <div className="text-[9px] text-amber-300/85 font-semibold">Son geçerli</div>
                  )}
                </div>
              </div>

              {/* Position P/L Strip (when user has trades for this asset) */}
              {pos.transactionCount > 0 && (
                <div className="rounded-lg bg-[#041912]/90 border border-emerald-500/20 px-2.5 py-2 space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-emerald-200/70">Elde:</span>
                    <span className="font-bold text-white">{formatQty(pos.quantityHeld)}</span>
                  </div>
                  {pos.quantityHeld > 0 && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-emerald-200/70">Ort. Maliyet:</span>
                        <span className="font-semibold text-emerald-100">
                          {formatTry(pos.averageCost, pos.averageCost < 10 ? 4 : 2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-emerald-200/70">Toplam / Güncel:</span>
                        <span className="font-semibold text-amber-200">
                          {formatTry(pos.totalInvested)} / {pos.hasLivePrice ? formatTry(pos.currentValue) : "—"}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-emerald-500/15">
                    <span className="text-emerald-200/75 font-semibold">Net Kâr/Zarar:</span>
                    <span
                      className={`font-extrabold ${
                        pos.netPnl > 0 ? "text-emerald-300" : pos.netPnl < 0 ? "text-rose-300" : "text-slate-200"
                      }`}
                    >
                      {pos.netPnl >= 0 ? "+" : ""}
                      {formatTry(pos.netPnl)} ({pos.marginPct >= 0 ? "+" : ""}
                      {pos.marginPct.toLocaleString("tr-TR", {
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
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-50 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" />
                  <span>Alım / Satım Ekle</span>
                </button>
                {onAskAI && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAI(
                        `${asset.name} (${asset.symbol}) güncel fiyatı ${
                          quote.priceTry > 0 ? formatTry(quote.priceTry) : "bilinmiyor"
                        }. Kişisel bütçe yönetimi açısından bu varlıkla ilgili risk ve takip önerisi verir misin?`
                      )
                    }
                    title="Bütçem Asistan'a sor"
                    className="p-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 transition-colors cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Currency Converter */}
      {showConverter && (
        <div className="rounded-xl border border-emerald-500/25 bg-[#041912]/80 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Hızlı Kur Çevirici</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-center">
            <div className="flex gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                className="w-full min-w-0 rounded-lg bg-emerald-950/70 border border-emerald-500/30 px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
              />
              <select
                value={fromCurr}
                onChange={(e) => setFromCurr(e.target.value)}
                className="rounded-lg bg-emerald-950/90 border border-emerald-500/30 px-2 py-2 text-xs font-semibold text-emerald-100 focus:outline-none focus:border-amber-400"
              >
                {converterOptions.map((o) => (
                  <option key={o.id} value={o.id}>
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
              className="mx-auto p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-amber-300 cursor-pointer"
              title="Para birimlerini değiştir"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex gap-1.5 items-center">
              <div className="flex-1 min-w-0 rounded-lg bg-emerald-950/50 border border-amber-400/25 px-2.5 py-2 text-xs font-extrabold text-amber-200 truncate">
                {convertedAmount !== null
                  ? convertedAmount.toLocaleString("tr-TR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: convertedAmount < 1 ? 4 : 2
                    })
                  : "—"}
              </div>
              <select
                value={toCurr}
                onChange={(e) => setToCurr(e.target.value)}
                className="rounded-lg bg-emerald-950/90 border border-emerald-500/30 px-2 py-2 text-xs font-semibold text-emerald-100 focus:outline-none focus:border-amber-400"
              >
                {converterOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Buy / Sell & P/L Modal (Portaled above app chrome) */}
      {selectedAsset &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[110000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={closeTradeModal}
          >
            <div
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-[#07261c] via-[#062018] to-[#041510] p-4 shadow-2xl space-y-3.5 text-emerald-50"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-white">
                    {selectedAsset.name} ({selectedAsset.symbol})
                  </h4>
                  <p className="text-[11px] text-emerald-200/75 mt-0.5">
                    {selectedAsset.unitLabel} · Güncel:{" "}
                    <span className="font-bold text-amber-300">
                      {selectedAssetQuote && selectedAssetQuote.priceTry > 0
                        ? formatTry(selectedAssetQuote.priceTry, selectedAsset.market === "forex" ? 4 : 2)
                        : "Veri bekleniyor"}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeTradeModal}
                  className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mandatory Legal Disclaimer Inside Modal */}
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-[10.5px] leading-relaxed text-amber-100/95 font-medium">
                  {MARKET_DISCLAIMER_TEXT}
                </p>
              </div>

              {/* Asset Current Position Metrics */}
              {selectedAssetPosition && selectedAssetPosition.transactionCount > 0 && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[#041912] border border-emerald-500/20 p-2">
                    <div className="text-[10px] text-emerald-200/65">Ortalama Maliyet</div>
                    <div className="font-bold text-white mt-0.5">
                      {selectedAssetPosition.quantityHeld > 0
                        ? formatTry(selectedAssetPosition.averageCost, selectedAssetPosition.averageCost < 10 ? 4 : 2)
                        : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#041912] border border-emerald-500/20 p-2">
                    <div className="text-[10px] text-emerald-200/65">Toplam Yatırım</div>
                    <div className="font-bold text-white mt-0.5">
                      {formatTry(selectedAssetPosition.totalInvested)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#041912] border border-emerald-500/20 p-2">
                    <div className="text-[10px] text-emerald-200/65">Güncel Piyasa Değeri</div>
                    <div className="font-bold text-amber-200 mt-0.5">
                      {selectedAssetPosition.hasLivePrice ? formatTry(selectedAssetPosition.currentValue) : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#041912] border border-emerald-500/20 p-2">
                    <div className="text-[10px] text-emerald-200/65">Net Kâr/Zarar & Marj</div>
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
                      {selectedAssetPosition.marginPct.toLocaleString("tr-TR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                      %)
                    </div>
                  </div>
                </div>
              )}

              {/* Buy / Sell Form */}
              <form onSubmit={handleSaveTrade} className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#041811] p-1 border border-emerald-500/25">
                  <button
                    type="button"
                    onClick={() => {
                      setTradeSide("buy");
                      setTradeError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                      tradeSide === "buy"
                        ? "bg-emerald-600 text-white shadow"
                        : "text-emerald-200/70 hover:text-white"
                    }`}
                  >
                    Alış
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTradeSide("sell");
                      setTradeError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                      tradeSide === "sell"
                        ? "bg-rose-600 text-white shadow"
                        : "text-emerald-200/70 hover:text-white"
                    }`}
                  >
                    Satış
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-emerald-200/80 mb-1">
                      Miktar ({selectedAsset.unitLabel})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tradeQty}
                      onChange={(e) => setTradeQty(e.target.value)}
                      placeholder="Örn. 10"
                      className="w-full rounded-lg bg-emerald-950/75 border border-emerald-500/35 px-3 py-2 text-xs font-bold text-white placeholder-emerald-200/35 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-emerald-200/80 mb-1">
                      Birim Fiyat (₺)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tradeUnitPrice}
                      onChange={(e) => setTradeUnitPrice(e.target.value)}
                      placeholder="Örn. 51,45"
                      className="w-full rounded-lg bg-emerald-950/75 border border-emerald-500/35 px-3 py-2 text-xs font-bold text-white placeholder-emerald-200/35 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-emerald-200/80 mb-1">
                      İşlem Tarihi
                    </label>
                    <input
                      type="date"
                      value={tradeDate}
                      onChange={(e) => setTradeDate(e.target.value)}
                      className="w-full rounded-lg bg-emerald-950/75 border border-emerald-500/35 px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-emerald-200/80 mb-1">
                      Not (isteğe bağlı)
                    </label>
                    <input
                      type="text"
                      value={tradeNote}
                      onChange={(e) => setTradeNote(e.target.value)}
                      placeholder="Örn. Kademeli alım"
                      maxLength={60}
                      className="w-full rounded-lg bg-emerald-950/75 border border-emerald-500/35 px-3 py-2 text-xs text-white placeholder-emerald-200/35 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {tradePreviewTotal !== null && (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-3 py-2 text-xs">
                    <span className="text-emerald-200/80">Toplam İşlem Tutarı:</span>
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
                      ? "bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white"
                      : "bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white"
                  }`}
                >
                  {isSavingTrade
                    ? "Kaydediliyor..."
                    : tradeSide === "buy"
                    ? "Alış Kaydını Kaydet"
                    : "Satış Kaydını Kaydet"}
                </button>
              </form>

              {/* Transaction History for Selected Asset */}
              <div className="space-y-2 pt-2 border-t border-emerald-500/20">
                <h5 className="text-xs font-bold text-emerald-200">
                  İşlem Geçmişi ({selectedAssetHistory.length})
                </h5>
                {selectedAssetHistory.length === 0 ? (
                  <p className="text-[11px] text-emerald-200/55">
                    Bu varlık için henüz kayıtlı alım/satım işlemi yok.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {selectedAssetHistory.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#041912] border border-emerald-500/20 px-2.5 py-2 text-[11px]"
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
                              {tx.side === "buy" ? "ALIŞ" : "SATIŞ"}
                            </span>
                            <span className="font-bold text-white truncate">
                              {formatQty(tx.quantity)} × {formatTry(tx.unitPrice, tx.unitPrice < 10 ? 4 : 2)}
                            </span>
                          </div>
                          <div className="text-[10px] text-emerald-200/60 mt-0.5 truncate">
                            {tx.date}
                            {tx.note ? ` · ${tx.note}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrade(tx.id)}
                          title="Kaydı sil"
                          className="p-1 rounded-md text-emerald-200/50 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer shrink-0"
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
