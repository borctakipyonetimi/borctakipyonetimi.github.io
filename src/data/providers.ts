/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DebtProvider {
  id: string;
  name: string;
  category: "bank" | "telecom" | "utility" | "subscription" | "shopping" | "ai" | "housing_finance" | "generic";
  color: string;
  textColor?: string;
  shortCode: string;
  badgeLabel?: string;
  description?: string;
}

export const DEBT_PROVIDERS: DebtProvider[] = [
  // --- BANKALAR ---
  { id: "ziraat", name: "Ziraat Bankası", category: "bank", color: "#E30613", textColor: "#FFFFFF", shortCode: "ZRB", badgeLabel: "Ziraat" },
  { id: "isbank", name: "İş Bankası", category: "bank", color: "#003B70", textColor: "#FFFFFF", shortCode: "İŞB", badgeLabel: "İş Bankası" },
  { id: "garanti", name: "Garanti BBVA", category: "bank", color: "#008539", textColor: "#FFFFFF", shortCode: "GBN", badgeLabel: "Garanti" },
  { id: "yapikredi", name: "Yapı Kredi", category: "bank", color: "#002B49", textColor: "#FFFFFF", shortCode: "YKB", badgeLabel: "Yapı Kredi" },
  { id: "akbank", name: "Akbank", category: "bank", color: "#E30613", textColor: "#FFFFFF", shortCode: "AKB", badgeLabel: "Akbank" },
  { id: "vakifbank", name: "VakıfBank", category: "bank", color: "#E5A812", textColor: "#1E293B", shortCode: "VAK", badgeLabel: "VakıfBank" },
  { id: "halkbank", name: "Halkbank", category: "bank", color: "#00549A", textColor: "#FFFFFF", shortCode: "HLK", badgeLabel: "Halkbank" },
  { id: "qnb", name: "QNB Finansbank", category: "bank", color: "#6A1B9A", textColor: "#FFFFFF", shortCode: "QNB", badgeLabel: "QNB" },
  { id: "enpara", name: "Enpara.com", category: "bank", color: "#FF6600", textColor: "#FFFFFF", shortCode: "ENP", badgeLabel: "Enpara" },
  { id: "denizbank", name: "DenizBank", category: "bank", color: "#005BAA", textColor: "#FFFFFF", shortCode: "DNZ", badgeLabel: "DenizBank" },
  { id: "teb", name: "TEB (Türk Ekonomi Bnk)", category: "bank", color: "#00A859", textColor: "#FFFFFF", shortCode: "TEB", badgeLabel: "TEB" },
  { id: "kuveytturk", name: "Kuveyt Türk", category: "bank", color: "#006738", textColor: "#FFFFFF", shortCode: "KVT", badgeLabel: "Kuveyt Türk" },
  { id: "turkiyefinans", name: "Türkiye Finans", category: "bank", color: "#007A3D", textColor: "#FFFFFF", shortCode: "TFC", badgeLabel: "Tr Finans" },
  { id: "papara", name: "Papara", category: "bank", color: "#18181B", textColor: "#FFFFFF", shortCode: "PAP", badgeLabel: "Papara" },
  { id: "ininal", name: "Ininal", category: "bank", color: "#E30613", textColor: "#FFFFFF", shortCode: "INI", badgeLabel: "Ininal" },
  { id: "hsbc", name: "HSBC", category: "bank", color: "#DB0011", textColor: "#FFFFFF", shortCode: "HSBC", badgeLabel: "HSBC" },
  { id: "ing", name: "ING Bank", category: "bank", color: "#FF6200", textColor: "#FFFFFF", shortCode: "ING", badgeLabel: "ING" },
  { id: "odeabank", name: "Odeabank", category: "bank", color: "#002D62", textColor: "#FFFFFF", shortCode: "ODE", badgeLabel: "Odeabank" },
  { id: "fibabanka", name: "Fibabanka", category: "bank", color: "#0F2D69", textColor: "#FFFFFF", shortCode: "FIBA", badgeLabel: "Fibabanka" },
  { id: "sekerbank", name: "Şekerbank", category: "bank", color: "#007A3D", textColor: "#FFFFFF", shortCode: "ŞEK", badgeLabel: "Şekerbank" },
  { id: "albaraka", name: "Albaraka Türk", category: "bank", color: "#8B0000", textColor: "#FFFFFF", shortCode: "ALB", badgeLabel: "Albaraka" },
  { id: "paycell", name: "Paycell", category: "bank", color: "#0B192C", textColor: "#FFC200", shortCode: "PAY", badgeLabel: "Paycell" },
  { id: "tosla", name: "Tosla", category: "bank", color: "#EE0979", textColor: "#FFFFFF", shortCode: "TOS", badgeLabel: "Tosla" },

  // --- TELEKOM & FATURALAR ---
  { id: "turkcell", name: "Turkcell", category: "telecom", color: "#002855", textColor: "#FFC200", shortCode: "TCELL", badgeLabel: "Turkcell" },
  { id: "vodafone", name: "Vodafone", category: "telecom", color: "#E60000", textColor: "#FFFFFF", shortCode: "VODA", badgeLabel: "Vodafone" },
  { id: "turktelekom", name: "Türk Telekom", category: "telecom", color: "#002D62", textColor: "#FFFFFF", shortCode: "TTEL", badgeLabel: "Türk Telekom" },
  { id: "netgsm", name: "Netgsm", category: "telecom", color: "#0088CC", textColor: "#FFFFFF", shortCode: "NETG", badgeLabel: "Netgsm" },
  { id: "bimcell", name: "Bimcell", category: "telecom", color: "#E2001A", textColor: "#FFFFFF", shortCode: "BIM", badgeLabel: "Bimcell" },

  // --- ELEKTRİK, SU, DOĞALGAZ, İNTERNET ---
  { id: "elektrik_faturasi", name: "Elektrik Faturası (Enerjisa vb.)", category: "utility", color: "#F59E0B", textColor: "#FFFFFF", shortCode: "ELEK", badgeLabel: "Elektrik" },
  { id: "su_faturasi", name: "Su Faturası (İSKİ / ASKİ vb.)", category: "utility", color: "#0284C7", textColor: "#FFFFFF", shortCode: "SU", badgeLabel: "Su Faturası" },
  { id: "dogalgaz_faturasi", name: "Doğalgaz Faturası (İGDAŞ vb.)", category: "utility", color: "#2563EB", textColor: "#FFFFFF", shortCode: "GAZ", badgeLabel: "Doğalgaz" },
  { id: "superonline", name: "Turkcell Superonline", category: "utility", color: "#FFB800", textColor: "#002855", shortCode: "SOL", badgeLabel: "Superonline" },
  { id: "turknet", name: "TürkNet", category: "utility", color: "#0052CC", textColor: "#FFFFFF", shortCode: "TNET", badgeLabel: "TürkNet" },
  { id: "kablonet", name: "Türksat Kablonet / TV", category: "utility", color: "#DC2626", textColor: "#FFFFFF", shortCode: "KABLO", badgeLabel: "Kablonet" },
  { id: "millenicom", name: "Millenicom", category: "utility", color: "#7C3AED", textColor: "#FFFFFF", shortCode: "MILLI", badgeLabel: "Millenicom" },

  // --- DİJİTAL SERVİSLER & ABONELİKLER (VİDEO / MÜZİK) ---
  { id: "netflix", name: "Netflix", category: "subscription", color: "#000000", textColor: "#E50914", shortCode: "NFLX", badgeLabel: "Netflix" },
  { id: "hbomax", name: "HBO Max", category: "subscription", color: "#0B0B0D", textColor: "#FFFFFF", shortCode: "HBO", badgeLabel: "HBO Max" },
  { id: "amazon_prime_video", name: "Amazon Prime Video", category: "subscription", color: "#00A8E1", textColor: "#FFFFFF", shortCode: "PV", badgeLabel: "Prime Video" },
  { id: "disney", name: "Disney+", category: "subscription", color: "#040714", textColor: "#FFFFFF", shortCode: "DISN", badgeLabel: "Disney+" },
  { id: "youtube", name: "YouTube Premium", category: "subscription", color: "#FF0000", textColor: "#FFFFFF", shortCode: "YTB", badgeLabel: "YouTube" },
  { id: "mubi", name: "MUBI", category: "subscription", color: "#111827", textColor: "#FFFFFF", shortCode: "MUBI", badgeLabel: "MUBI" },
  { id: "exxen", name: "Exxen", category: "subscription", color: "#111111", textColor: "#FACC15", shortCode: "EXXN", badgeLabel: "Exxen" },
  { id: "gain", name: "GAİN", category: "subscription", color: "#6D28D9", textColor: "#FFFFFF", shortCode: "GAIN", badgeLabel: "GAİN" },
  { id: "tabii", name: "tabii", category: "subscription", color: "#00C389", textColor: "#FFFFFF", shortCode: "TABI", badgeLabel: "tabii" },
  { id: "apple_tv", name: "Apple TV", category: "subscription", color: "#0A0A0A", textColor: "#FFFFFF", shortCode: "ATV", badgeLabel: "Apple TV" },
  { id: "digiturk", name: "Digiturk / Bein", category: "subscription", color: "#562873", textColor: "#FFFFFF", shortCode: "BEIN", badgeLabel: "Digiturk" },
  { id: "spotify", name: "Spotify", category: "subscription", color: "#1DB954", textColor: "#FFFFFF", shortCode: "SPOT", badgeLabel: "Spotify" },
  { id: "youtube_music", name: "YouTube Music", category: "subscription", color: "#FF0000", textColor: "#FFFFFF", shortCode: "YTM", badgeLabel: "YT Music" },
  { id: "apple_music", name: "Apple Music", category: "subscription", color: "#FA233B", textColor: "#FFFFFF", shortCode: "AMUS", badgeLabel: "Apple Music" },

  // --- ALIŞVERİŞ, E-TİCARET & ÜYELİK ---
  { id: "hepsiburada_premium", name: "Hepsiburada Premium", category: "shopping", color: "#FF6000", textColor: "#FFFFFF", shortCode: "HBP", badgeLabel: "HB Premium" },
  { id: "trendyol_pass", name: "Trendyol Pass", category: "shopping", color: "#F27A1A", textColor: "#FFFFFF", shortCode: "TYP", badgeLabel: "Trendyol Pass" },
  { id: "amazon_prime", name: "Amazon Prime", category: "shopping", color: "#00A8E1", textColor: "#FFFFFF", shortCode: "PRME", badgeLabel: "Amazon Prime" },
  { id: "amazon", name: "Amazon", category: "shopping", color: "#131921", textColor: "#FF9900", shortCode: "AMZN", badgeLabel: "Amazon" },
  { id: "trendyol", name: "Trendyol", category: "shopping", color: "#F27A1A", textColor: "#FFFFFF", shortCode: "TY", badgeLabel: "Trendyol" },
  { id: "hepsiburada", name: "Hepsiburada", category: "shopping", color: "#FF6000", textColor: "#FFFFFF", shortCode: "HB", badgeLabel: "Hepsiburada" },
  { id: "getir", name: "Getir", category: "shopping", color: "#5D3EBC", textColor: "#FFD300", shortCode: "GET", badgeLabel: "Getir" },
  { id: "yemeksepeti", name: "Yemeksepeti", category: "shopping", color: "#EA004B", textColor: "#FFFFFF", shortCode: "YS", badgeLabel: "Yemeksepeti" },

  // --- YAPAY ZEKA VE ASİSTANLAR ---
  { id: "chatgpt", name: "ChatGPT / OpenAI", category: "ai", color: "#74AA9C", textColor: "#FFFFFF", shortCode: "GPT", badgeLabel: "ChatGPT" },
  { id: "gemini", name: "Google Gemini", category: "ai", color: "#4285F4", textColor: "#FFFFFF", shortCode: "GMN", badgeLabel: "Gemini" },
  { id: "claude", name: "Claude / Anthropic", category: "ai", color: "#D97757", textColor: "#FFFFFF", shortCode: "CLD", badgeLabel: "Claude" },
  { id: "midjourney", name: "Midjourney", category: "ai", color: "#0F172A", textColor: "#FFFFFF", shortCode: "MJ", badgeLabel: "Midjourney" },
  { id: "cursor", name: "Cursor AI", category: "ai", color: "#111111", textColor: "#FFFFFF", shortCode: "CRS", badgeLabel: "Cursor" },
  { id: "perplexity", name: "Perplexity Pro", category: "ai", color: "#0F766E", textColor: "#FFFFFF", shortCode: "PPLX", badgeLabel: "Perplexity" },
  { id: "copilot", name: "GitHub Copilot", category: "ai", color: "#6366F1", textColor: "#FFFFFF", shortCode: "CPL", badgeLabel: "Copilot" },
  { id: "grok", name: "Grok / X Premium", category: "ai", color: "#09090B", textColor: "#FFFFFF", shortCode: "GRK", badgeLabel: "Grok / X" },

  // --- TASARRUF & EV FİNANSMANI ---
  { id: "fuzulev", name: "FuzulEv", category: "housing_finance", color: "#0B5F7A", textColor: "#FFFFFF", shortCode: "FZL", badgeLabel: "FuzulEv" },
  { id: "eminevim", name: "Eminevim", category: "housing_finance", color: "#003E7E", textColor: "#FFFFFF", shortCode: "EMN", badgeLabel: "Eminevim" },
  { id: "birevim", name: "Birevim", category: "housing_finance", color: "#C8102E", textColor: "#FFFFFF", shortCode: "BIR", badgeLabel: "Birevim" },
  { id: "katilimevim", name: "Katılımevim", category: "housing_finance", color: "#004B87", textColor: "#FFFFFF", shortCode: "KTL", badgeLabel: "Katılımevim" },
  { id: "sinpas", name: "Sinpaş Yapı Tasarruf", category: "housing_finance", color: "#9E1B32", textColor: "#FFFFFF", shortCode: "SNP", badgeLabel: "Sinpaş YTS" },
  { id: "imece", name: "İmece Tasarruf Finansman", category: "housing_finance", color: "#0F766E", textColor: "#FFFFFF", shortCode: "IMC", badgeLabel: "İmece" },

  // --- GENEL / DİĞER ---
  { id: "kredi_karti", name: "Genel Kredi Kartı", category: "generic", color: "#1E293B", textColor: "#FFFFFF", shortCode: "KART", badgeLabel: "Kredi Kartı" },
  { id: "kredi_konut", name: "Konut / Banka Kredisi", category: "generic", color: "#065F46", textColor: "#FFFFFF", shortCode: "KREDİ", badgeLabel: "Kredi" },
  { id: "genel_fatura", name: "Genel Kurum / Vergi Faturası", category: "generic", color: "#881337", textColor: "#FFFFFF", shortCode: "FAT", badgeLabel: "Fatura" },
];

export function getProviderById(id?: string): DebtProvider | undefined {
  if (!id) return undefined;
  return DEBT_PROVIDERS.find((p) => p.id === id);
}

/**
 * Auto-detect provider if name or category matches a known provider
 */
export function detectProviderFromName(name: string, category?: string): DebtProvider | undefined {
  if (!name) return undefined;
  const lower = name.toLowerCase();

  // Bank checks
  if (lower.includes("ziraat") || lower.includes("başak kart") || lower.includes("basak")) return getProviderById("ziraat");
  if (lower.includes("iş bank") || lower.includes("isbank") || lower.includes("is bankasi") || lower.includes("maximum") || lower.includes("maximiles")) return getProviderById("isbank");
  if (lower.includes("garanti") || lower.includes("bbva") || lower.includes("bonus") || lower.includes("miles & smiles") || lower.includes("miles&smiles")) return getProviderById("garanti");
  if (lower.includes("yapı kredi") || lower.includes("yapi kredi") || lower.includes("ykb") || lower.includes("world") || lower.includes("worldcard")) return getProviderById("yapikredi");
  if (lower.includes("akbank") || lower.includes("axess") || lower.includes("wings") || lower.includes("free kart")) return getProviderById("akbank");
  if (lower.includes("vakıf") || lower.includes("vakif") || lower.includes("vakifbank") || lower.includes("vakıfbank")) return getProviderById("vakifbank");
  if (lower.includes("halkbank") || lower.includes("halk bank") || lower.includes("paraf")) return getProviderById("halkbank");
  if (lower.includes("finansbank") || lower.includes("qnb") || lower.includes("cardfinans")) return getProviderById("qnb");
  if (lower.includes("enpara") || lower.includes("encard")) return getProviderById("enpara");
  if (lower.includes("denizbank") || lower.includes("deniz bank")) return getProviderById("denizbank");
  if (lower.includes("teb") || lower.includes("türk ekonomi")) return getProviderById("teb");
  if (lower.includes("kuveyt") || lower.includes("sağlam kart") || lower.includes("saglam kart")) return getProviderById("kuveytturk");
  if (lower.includes("turkiye finans") || lower.includes("türkiye finans") || lower.includes("happy kart")) return getProviderById("turkiyefinans");
  if (lower.includes("papara")) return getProviderById("papara");
  if (lower.includes("ininal")) return getProviderById("ininal");
  if (lower.includes("hsbc") || lower.includes("advantage")) return getProviderById("hsbc");
  if (lower.includes("ing") || lower.includes("ing bank") || lower.includes("pegasus bolbol")) return getProviderById("ing");
  if (lower.includes("odea") || lower.includes("odeabank")) return getProviderById("odeabank");
  if (lower.includes("fiba") || lower.includes("fibabanka")) return getProviderById("fibabanka");
  if (lower.includes("şeker") || lower.includes("seker") || lower.includes("sekerbank") || lower.includes("şekerbank")) return getProviderById("sekerbank");
  if (lower.includes("albaraka")) return getProviderById("albaraka");
  if (lower.includes("paycell")) return getProviderById("paycell");
  if (lower.includes("tosla")) return getProviderById("tosla");

  // Telecom & Bills
  if (lower.includes("turkcell") || lower.includes("turksel") || lower.includes("gnc")) return getProviderById("turkcell");
  if (lower.includes("vodafone") || lower.includes("vodafon") || lower.includes("red")) return getProviderById("vodafone");
  if (lower.includes("türk telekom") || lower.includes("turk telekom") || lower.includes("avea") || lower.includes("ttnet")) return getProviderById("turktelekom");
  if (lower.includes("netgsm")) return getProviderById("netgsm");
  if (lower.includes("bimcell") || lower.includes("bim cell")) return getProviderById("bimcell");

  // Utilities
  if (lower.includes("elektrik") || lower.includes("enerjisa") || lower.includes("ck boğaziçi") || lower.includes("gediz") || lower.includes("ayedaş") || lower.includes("toroslar") || lower.includes("bedaş")) return getProviderById("elektrik_faturasi");
  if (lower.includes("su fat") || lower.includes("su borcu") || lower.includes("iski") || lower.includes("aski") || lower.includes("buski") || lower.includes("izsu") || lower.includes("deski") || lower.includes("su faturası")) return getProviderById("su_faturasi");
  if (lower.includes("doğalgaz") || lower.includes("dogalgaz") || lower.includes("gaz fat") || lower.includes("igdaş") || lower.includes("igdas") || lower.includes("başkentgaz") || lower.includes("izmirgaz")) return getProviderById("dogalgaz_faturasi");
  if (lower.includes("superonline") || lower.includes("süperonline")) return getProviderById("superonline");
  if (lower.includes("türknet") || lower.includes("turknet") || lower.includes("giga")) return getProviderById("turknet");
  if (lower.includes("kablonet") || lower.includes("türksat") || lower.includes("turksat")) return getProviderById("kablonet");
  if (lower.includes("milleni") || lower.includes("millenicom")) return getProviderById("millenicom");

  // Subscriptions, AI, Housing Finance & Shopping
  if (lower.includes("netflix")) return getProviderById("netflix");
  if (lower.includes("hbo") || lower.includes("max ")) return getProviderById("hbomax");
  if (lower.includes("prime video")) return getProviderById("amazon_prime_video");
  if (lower.includes("amazon prime")) return getProviderById("amazon_prime");
  if (lower.includes("mubi")) return getProviderById("mubi");
  if (lower.includes("exxen")) return getProviderById("exxen");
  if (lower.includes("gain") || lower.includes("gaín") || lower.includes("gaın")) return getProviderById("gain");
  if (lower.includes("tabii")) return getProviderById("tabii");
  if (lower.includes("apple tv")) return getProviderById("apple_tv");
  if (lower.includes("youtube music") || lower.includes("yt music")) return getProviderById("youtube_music");
  if (lower.includes("apple music")) return getProviderById("apple_music");
  if (lower.includes("spotify")) return getProviderById("spotify");
  if (lower.includes("youtube") || lower.includes("yt premium")) return getProviderById("youtube");
  if (lower.includes("amazon") || lower.includes("prime")) return getProviderById("amazon");
  if (lower.includes("disney")) return getProviderById("disney");
  if (lower.includes("digiturk") || lower.includes("bein") || lower.includes("tod")) return getProviderById("digiturk");

  // AI & Assistants
  if (lower.includes("chatgpt") || lower.includes("openai") || lower.includes("gpt")) return getProviderById("chatgpt");
  if (lower.includes("gemini") || lower.includes("google ai") || lower.includes("google one ai")) return getProviderById("gemini");
  if (lower.includes("claude") || lower.includes("anthropic")) return getProviderById("claude");
  if (lower.includes("midjourney")) return getProviderById("midjourney");
  if (lower.includes("cursor")) return getProviderById("cursor");
  if (lower.includes("perplexity")) return getProviderById("perplexity");
  if (lower.includes("copilot")) return getProviderById("copilot");
  if (lower.includes("grok") || lower.includes("x premium") || lower.includes("twitter blue")) return getProviderById("grok");

  // Housing & Savings Finance
  if (lower.includes("fuzul") || lower.includes("fuzulev") || lower.includes("fuzul ev")) return getProviderById("fuzulev");
  if (lower.includes("eminevim") || lower.includes("emin evim")) return getProviderById("eminevim");
  if (lower.includes("birevim") || lower.includes("bir evim")) return getProviderById("birevim");
  if (lower.includes("katılımevim") || lower.includes("katilimevim") || lower.includes("katılım evim")) return getProviderById("katilimevim");
  if (lower.includes("sinpaş") || lower.includes("sinpas")) return getProviderById("sinpas");
  if (lower.includes("imece") || lower.includes("ımece")) return getProviderById("imece");

  // E-Commerce & Memberships
  if (lower.includes("hepsiburada premium") || lower.includes("hb premium")) return getProviderById("hepsiburada_premium");
  if (lower.includes("trendyol pass") || lower.includes("ty pass")) return getProviderById("trendyol_pass");
  if (lower.includes("trendyol")) return getProviderById("trendyol");
  if (lower.includes("hepsiburada") || lower.includes("hepsi burada")) return getProviderById("hepsiburada");
  if (lower.includes("getir")) return getProviderById("getir");
  if (lower.includes("yemeksepeti") || lower.includes("yemek sepeti")) return getProviderById("yemeksepeti");

  // Generic and category fallbacks
  if (lower.includes("vergi") || lower.includes("gib") || lower.includes("gelir idaresi") || lower.includes("harç") || lower.includes("ceza") || lower.includes("trafik cezası")) return getProviderById("genel_fatura");
  if (lower.includes("konut kredisi") || lower.includes("ev kredisi") || lower.includes("taşıt kredisi") || lower.includes("araba kredisi") || lower.includes("ihtiyaç kredisi")) return getProviderById("kredi_konut");
  if (lower.includes("kredi kart") || lower.includes("ekstre") || category === "Kredi Kartı") return getProviderById("kredi_karti");
  if (lower.includes("fatura") || category === "Fatura") return getProviderById("genel_fatura");

  return undefined;
}
