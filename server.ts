import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import webpush from "web-push";
import crypto from "crypto";

dotenv.config();

// Top-level crash guards to ensure the server process never terminates unexpectedly
process.on("uncaughtException", (err) => {
  console.error("[Server Process Guard] Uncaught Exception caught:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("[Server Process Guard] Unhandled Rejection caught at:", promise, "reason:", reason);
});

const app = express();

function resolvePort(): number {
  const portIdx = process.argv.indexOf("--port");
  if (portIdx !== -1 && process.argv[portIdx + 1]) {
    const parsed = parseInt(process.argv[portIdx + 1], 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (process.env.NODE_ENV !== "production") {
    return 3000;
  }
  if (process.env.PORT) {
    const parsed = parseInt(process.env.PORT, 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return 3000;
}

const PORT = resolvePort();

// In-app custom SMTP storage configuration
interface CustomSmtpConfig {
  host?: string;
  port?: number;
  user?: string;
  pass?: string;
  secure?: boolean;
  fromName?: string;
  fromEmail?: string;
  updatedAt?: number;
}

const SMTP_CONFIG_FILE = path.join(process.cwd(), "custom_smtp_config.json");
let currentCustomSmtp: CustomSmtpConfig = {};

// Load custom SMTP configuration from disk if exists
if (fs.existsSync(SMTP_CONFIG_FILE)) {
  try {
    const raw = fs.readFileSync(SMTP_CONFIG_FILE, "utf-8").trim();
    if (raw) {
      currentCustomSmtp = JSON.parse(raw);
      console.log(`[SMTP Engine] Loaded custom SMTP config for user: ${currentCustomSmtp.user || "none"}`);
    }
  } catch (err) {
    console.warn("[SMTP Engine] Error loading custom_smtp_config.json:", err);
  }
}

function saveCustomSmtpToFile() {
  try {
    fs.writeFileSync(SMTP_CONFIG_FILE, JSON.stringify(currentCustomSmtp, null, 2), "utf-8");
  } catch (err) {
    console.error("[SMTP Engine] Error saving custom_smtp_config.json:", err);
  }
}

// Custom CORS middleware to handle requests from any origin (Crucial for hybrid mobile APKs using file:// or capacitor origins to talk to this API backend)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
    return;
  }
  next();
});

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "butcem-pro-backend",
    time: new Date().toISOString(),
    smtpConfigured: !!(currentCustomSmtp?.user && currentCustomSmtp?.pass),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// Explicit route for application logo to guarantee immediate update and zero-cache delivery
app.get("/logo.png", (req, res) => {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.sendFile(path.join(process.cwd(), "public", "logo.png"));
});

// Memory cache for temporary backups (lasts 30 minutes for sharing via WhatsApp / Drive)
const tempWebviewBackups = new Map<string, { content: string, filename: string, expires: number }>();

// Periodic memory cleanup to prevent memory accumulation
setInterval(() => {
  try {
    const now = Date.now();
    for (const [key, val] of tempWebviewBackups.entries()) {
      if (now > val.expires) {
        tempWebviewBackups.delete(key);
      }
    }
  } catch (e) {
    console.error("Backup cache cleanup error:", e);
  }
}, 5 * 60 * 1000);

app.post("/api/temp-backup", (req, res) => {
  const { content, filename } = req.body;
  if (!content) {
    return res.status(400).json({ error: "İçerik boş olamaz" });
  }
  
  let cleanName = (typeof filename === "string" && filename.trim()) ? filename.trim() : "butcem_pro_yedek";
  cleanName = cleanName.replace(/[\/\\?%*:|"<>]/g, "_");
  
  // Preserve extension if provided, otherwise default to .json
  let finalFilename = cleanName;
  if (!/\.[a-zA-Z0-9]+$/.test(finalFilename)) {
    finalFilename = `${cleanName}.json`;
  }

  const key = Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  const expires = Date.now() + 30 * 60 * 1000; // 30 minutes
  tempWebviewBackups.set(key, { content, filename: finalFilename, expires });
  res.json({ success: true, key, filename: finalFilename });
});

app.get(["/api/download-temp", "/api/download-temp/:filename"], (req, res) => {
  const { key, filename: queryFilename } = req.query;
  if (!key || typeof key !== "string") {
    return res.status(400).send("Geçersiz anahtar");
  }
  const item = tempWebviewBackups.get(key);
  if (!item || Date.now() > item.expires) {
    return res.status(404).send("Yedek linkinin süresi dolmuş veya bulunamadı");
  }
  
  const effectiveFilename = (typeof queryFilename === "string" && queryFilename.trim()) || req.params.filename || item.filename;

  // Determine appropriate content type
  let contentType = "application/json; charset=utf-8";
  if (effectiveFilename.toLowerCase().endsWith(".csv")) {
    contentType = "text/csv; charset=utf-8";
  } else if (effectiveFilename.toLowerCase().endsWith(".html")) {
    contentType = "text/html; charset=utf-8";
  } else if (effectiveFilename.toLowerCase().endsWith(".txt")) {
    contentType = "text/plain; charset=utf-8";
  }

  const safeFilename = effectiveFilename.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
  const encodedFilename = encodeURIComponent(effectiveFilename);
  
  res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`);
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.send(item.content);
});

// 7-day Free Trial IP Tracking Endpoints
const TRIALS_FILE = path.join(process.cwd(), "trials.json");

function readTrials(): Record<string, string> {
  try {
    if (fs.existsSync(TRIALS_FILE)) {
      const data = fs.readFileSync(TRIALS_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Error reading trials file:", e);
  }
  return {};
}

function writeTrials(trials: Record<string, string>) {
  try {
    fs.writeFileSync(TRIALS_FILE, JSON.stringify(trials, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing trials file:", e);
  }
}

app.get("/api/trial/status", (req, res) => {
  const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
  const userId = (req.query.userId as string) || "";
  const deviceId = (req.query.deviceId as string) || "";
  const email = ((req.query.email as string) || "").trim().toLowerCase();
  const trials = readTrials();

  const startDateStr = (email && trials[email]) || 
                       (userId && trials[userId]) || 
                       (deviceId && trials[deviceId]);

  if (!startDateStr) {
    return res.json({
      hasTrial: false,
      hasUsedTrial: false,
      isActive: false,
      isExpired: false,
      daysRemaining: 7,
      startDate: null,
      endDate: null,
    });
  }

  const startDate = new Date(startDateStr);
  const now = new Date();
  const diffTime = now.getTime() - startDate.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);
  const daysRemaining = Math.max(0, Math.ceil(7 - diffDays));
  const isExpired = diffDays >= 7;

  const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);

  res.json({
    hasTrial: true,
    hasUsedTrial: true,
    isActive: !isExpired,
    isExpired: isExpired,
    daysRemaining: daysRemaining,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
  });
});

app.post("/api/trial/activate", (req, res) => {
  const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
  const { userId, deviceId, email } = req.body || {};
  const trials = readTrials();
  const cleanEmail = (email && typeof email === "string") ? email.trim().toLowerCase() : "";
  const cleanUserId = (userId && typeof userId === "string") ? userId.trim() : "";
  const cleanDeviceId = (deviceId && typeof deviceId === "string") ? deviceId.trim() : "";
  // 1. Önce bu e-posta, kullanıcı veya cihaz daha önce deneme kullandı mı kesin kontrol et
  const existingStartDate = (cleanEmail && trials[cleanEmail]) ||
                            (cleanUserId && trials[cleanUserId]) ||
                            (cleanDeviceId && trials[cleanDeviceId]);

  if (existingStartDate) {
    // ⚠️ 1 E-posta / Cihaz = 1 Deneme Hakkı! Tekrar deneme başlatılmasına kesinlikle izin verilmez!
    const startDate = new Date(existingStartDate);
    const now = new Date();
    const diffTime = now.getTime() - startDate.getTime();
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    const daysRemaining = Math.max(0, Math.ceil(7 - diffDays));
    const isExpired = diffDays >= 7;
    const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);

    return res.status(403).json({
      success: false,
      error: "Bu e-posta veya cihaz için 7 günlük ücretsiz deneme hakkı daha önce kullanılmıştır. Lütfen bir Premium paket seçin.",
      hasTrial: true,
      hasUsedTrial: true,
      isActive: !isExpired,
      isExpired: isExpired,
      daysRemaining: daysRemaining,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
  }

  // İlk kez deneme başlatılıyor (7 Günlük Ücretsiz Deneme)
  const nowIso = new Date().toISOString();
  if (cleanEmail) trials[cleanEmail] = nowIso;
  if (cleanDeviceId) trials[cleanDeviceId] = nowIso;
  if (cleanUserId) trials[cleanUserId] = nowIso;
  writeTrials(trials);

  const endDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  res.json({
    success: true,
    hasTrial: true,
    hasUsedTrial: true,
    isActive: true,
    isExpired: false,
    daysRemaining: 7,
    startDate: nowIso,
    endDate: endDate.toISOString(),
  });
});

app.post("/api/trial/cancel", (req, res) => {
  const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
  const { userId, deviceId } = req.body || {};
  const trials = readTrials();
  const key = (userId && typeof userId === "string" && userId.trim()) || 
              (deviceId && typeof deviceId === "string" && deviceId.trim()) || 
              ip;

  // Deneme iptal edildiğinde geçmiş bir tarih atanarak sona erdirilir
  const expiredDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  trials[key] = expiredDate;
  if (deviceId) trials[deviceId] = expiredDate;
  if (userId) trials[userId] = expiredDate;
  trials[ip] = expiredDate;
  writeTrials(trials);

  res.json({
    hasTrial: true,
    isActive: false,
    isExpired: true,
    isCanceled: true,
    daysRemaining: 0,
    startDate: null,
    endDate: null,
  });
});

// Google Drive API Proxy endpoints
app.get("/api/drive/backups", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Unauthorized" });

  try {
    const listUrl = "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,size,createdTime)&orderBy=createdTime desc";
    const response = await fetch(listUrl, {
      headers: { Authorization: authHeader }
    });

    if (!response.ok) {
      const err = await response.json();
      return res.status(response.status).json(err);
    }
    
    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/drive/upload", async (req, res) => {
  const authHeader = req.headers.authorization;
  const { fileName, content } = req.body;
  if (!authHeader) return res.status(401).json({ error: "Unauthorized" });

  try {
    const metadata = {
      name: fileName,
      parents: ["appDataFolder"],
      mimeType: "application/json"
    };

    // Construct the multipart body strictly according to Google Drive API requirements
    const boundary = "ais_multipart_boundary_5228182";
    const delimiter = `--${boundary}`;
    const closeDelimiter = `--${boundary}--`;

    const parts = [
      Buffer.from(`${delimiter}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`),
      Buffer.from(JSON.stringify(metadata)),
      Buffer.from(`\r\n${delimiter}\r\nContent-Type: application/json\r\n\r\n`),
      Buffer.from(JSON.stringify(content)),
      Buffer.from(`\r\n${closeDelimiter}`)
    ];

    const multipartBody = Buffer.concat(parts);

    const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": multipartBody.length.toString()
      },
      body: multipartBody
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Gdrive Upload Failed - Raw Error:", JSON.stringify(err, null, 2));
      return res.status(response.status).json({
        error: err.error || err,
        message: err.error?.message || "Google Drive upload failed."
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    console.error("Gdrive Proxy Server Exception:", err);
    res.status(500).json({ error: { message: err.message } });
  }
});

app.delete("/api/drive/backups/:fileId", async (req, res) => {
  const authHeader = req.headers.authorization;
  const { fileId } = req.params;
  if (!authHeader) return res.status(401).json({ error: "Unauthorized" });

  try {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: authHeader }
    });

    if (!response.ok) {
       if (response.status === 404) return res.json({ success: true, message: "Already deleted" });
       const err = await response.json();
       return res.status(response.status).json(err);
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/drive/user", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Unauthorized" });

  try {
    const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: authHeader }
    });

    if (!response.ok) {
      const err = await response.json();
      return res.status(response.status).json(err);
    }

    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Initialize Gemini dynamically and lazily with proper User-Agent header and environment reloading support
let cachedApiKey: string | undefined = undefined;
let cachedAi: GoogleGenAI | null = null;
let defaultKeyHasFailed = false;

function getGeminiClient(userKey?: string): GoogleGenAI | null {
  const currentKey = userKey || process.env.GEMINI_API_KEY;
  if (!currentKey || currentKey.trim() === "") {
    return null;
  }

  const cleanKey = currentKey.trim();

  // If a user-provided temporary key is sent, spawn a dedicated client
  if (userKey) {
    try {
      return new GoogleGenAI({
        apiKey: cleanKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    } catch (err) {
      console.warn("[Gemini API Client] User key initialization error:", err);
      return null;
    }
  }

  if (cleanKey !== cachedApiKey || !cachedAi) {
    try {
      cachedAi = new GoogleGenAI({
        apiKey: cleanKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      cachedApiKey = cleanKey;
      console.log("[Gemini API Client] Successfully initialized with a valid key format.");
    } catch (err) {
      cachedAi = null;
      console.warn("Gemini API Client Initialization Error:", err);
      return null;
    }
  }
  return cachedAi;
}

function getSmartFallbackResponse(query: string, context: any, reason: string): string {
  const q = (query || "").toLowerCase();
  const stats = context?.stats || {
    totalIncome: 0,
    totalExpense: 0,
    netIncome: 0,
    totalDebt: 0,
    remaining: 0,
    thisMonthTotalBorc: 0,
    thisMonthKalanBorc: 0,
    thisMonthPaidBorc: 0,
  };
  const debts = context?.debts || [];
  const expenses = context?.expenses || [];
  const installmentDebts = context?.installmentDebts || [];
  const contactTxs = context?.contactTransactions || [];
  const contacts = context?.contacts || [];
  const expenseCategories = context?.expenseCategories || [];
  const selectedMonth = context?.selectedMonth;
  const selectedYear = context?.selectedYear;
  const categoriesList = expenseCategories.length > 0 ? expenseCategories : [
    { id: 1, name: "Kira", color: "#3b82f6", icon: "🏠" },
    { id: 2, name: "Market", color: "#10b981", icon: "🛒" },
    { id: 3, name: "Ulaşım", color: "#f59e0b", icon: "🚗" },
    { id: 4, name: "Yeme İçme", color: "#ec4899", icon: "🍔" },
    { id: 5, name: "Faturalar", color: "#ef4444", icon: "⚡" }
  ];

  const TURKISH_MONTHS = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
  ];

  const mNum = selectedMonth !== null && selectedMonth !== undefined ? selectedMonth : new Date().getMonth();
  const yNum = selectedYear !== null && selectedYear !== undefined ? selectedYear : new Date().getFullYear();
  const monthName = TURKISH_MONTHS[mNum] || "Mevcut Ay";

  const dRatio = stats.totalIncome > 0 ? (stats.remaining / stats.totalIncome) : 0;
  const dRatioPerc = dRatio * 100;
  const expensePercentage = stats.totalIncome > 0 ? (stats.totalExpense / stats.totalIncome) * 100 : 0;
  const savingsRate = stats.totalIncome > 0 ? ((stats.netIncome / stats.totalIncome) * 100) : 0;

  // Let's perform semantic category analysis
  const categoryKeywords: Record<string, string[]> = {
    "Kira": ["kira", "ev", "konut", "depo", "otel", "apart", "rezidans"],
    "Market": ["market", "gıda", "gida", "yemek", "manav", "kasap", "mutfak", "bim", "migros", "carrefoursa", "şok", "sok", "alışveriş", "alisveris", "groseri", "tekel"],
    "Ulaşım": ["ulaşım", "ulasim", "yol", "akaryakıt", "akaryakit", "benzin", "otobüs", "otobus", "metro", "taksi", "bilet", "yakıt", "yakit", "otoyol", "köprü", "hgs", "egzoz", "sanayi", "araba"],
    "Faturalar": ["fatura", "elektrik", "su", "doğalgaz", "dogalgaz", "gaz", "internet", "telefon", "aidat", "asansör", "asansor", "tv", "abonelik"],
    "Eğlence": ["eğlence", "eglence", "sinema", "kafe", "oyun", "netflix", "konser", "bira", "bar", "restoran", "lokanta", "pub", "ps5", "alkol", "hediye", "hobi", "tatil", "gezi"],
    "Sağlık": ["sağlık", "saglik", "hastane", "ilaç", "ilac", "eczane", "doktor", "muayene", "diş", "dis", "optik", "gözlük", "reçete", "recete"]
  };

  let matchedCategory: string | null = null;
  for (const [catName, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => q.includes(k))) {
      matchedCategory = catName;
      break;
    }
  }

  let advice = `✨ **Bütçem Pro Gelişmiş Finansal Analiz Raporu**\n\n`;

  // 1. BORÇ BİTİŞ SÜRESİ VE PROJEKSİYON HESAPLAMA (Örn: "Borcum kaç senede biter?", "Ne zaman biter?", "Kaç ayda biter?")
  if (
    q.includes("kaç senede") || q.includes("kac senede") ||
    q.includes("kaç yılda") || q.includes("kac yilda") ||
    q.includes("kaç ayda") || q.includes("kac ayda") ||
    q.includes("kaç günde") || q.includes("kac gunde") ||
    q.includes("ne zaman biter") || q.includes("ne kadar sürede") || q.includes("ne kadar surede") ||
    q.includes("ne zaman sıfırlanır") || q.includes("ne zaman sifirlanir") ||
    q.includes("borcum ne zaman") || q.includes("borclarim ne zaman") || q.includes("borçlarım ne zaman") ||
    q.includes("borç ne zaman") || q.includes("borc ne zaman") ||
    q.includes("kaç yıl sürer") || q.includes("kac yil surer") ||
    q.includes("kaç ay sürer") || q.includes("kac ay surer") ||
    q.includes("bitiş süresi") || q.includes("bitis suresi") ||
    q.includes("kapatma süresi") || q.includes("kapatma suresi") ||
    q.includes("ne zaman biterim") || q.includes("ne zaman kurtulurum")
  ) {
    const tIncome = stats.totalIncome || 0;
    const tExpense = stats.totalExpense || 0;
    const overallDebt = stats.remaining || 0;
    const thisMonthDebtDue = stats.thisMonthKalanBorc || 0;
    
    // Net Bütçe = Gelir - Sabit Giderler (Aylık borç ödemeye ayrılabilecek potansiyel net bütçe)
    const netBudget = Math.max(0, tIncome - tExpense);
    const netCashWithThisMonth = Math.max(0, tIncome - tExpense - thisMonthDebtDue);

    if (overallDebt <= 0) {
      return `🎉 **Tebrikler!** Sisteminizde kayıtlı aktif hiçbir borç bulunmamaktadır. Borçlarınız zaten **tamamen sıfırlanmış** durumdadır! Mevcut net birikimlerinizi yatırıma veya acil durum fonuna yönlendirebilirsiniz.`;
    }

    if (netBudget <= 0) {
      return `⚠️ **Borç Bitiş Süresi Analizi:**\n\nMevcut aylık geliriniz (₺${Math.round(tIncome).toLocaleString("tr-TR")}) ile aylık yaşamsal giderleriniz (₺${Math.round(tExpense).toLocaleString("tr-TR")}) karşılaştırıldığında, aylık borç ödemeye ayrılabilecek pozitif bir net bütçeniz bulunmamaktadır.\n\n` +
             `• **Toplam Kalan Borç**: ₺${Math.round(overallDebt).toLocaleString("tr-TR")}\n` +
             `• **Aylık Net Bütçe Açığı**: ₺${Math.round(Math.abs(tIncome - tExpense)).toLocaleString("tr-TR")}\n\n` +
             `💡 **Çözüm ve Eylem Planı:**\n` +
             `1. Borçlarınızı planlı bir sürede bitirebilmek için öncelikle yaşamsal giderlerinizi asgari %15-20 kısarak aylık pozitif tasarruf marjı oluşturmalısınız.\n` +
             `2. Örneğin aylık **₺2.500** tasarruf yaratabilirseniz, borcunuz yaklaşık **${Math.ceil(overallDebt / 2500)} ay (${(overallDebt / 2500 / 12).toFixed(1)} yıl)** içinde kapanabilir.`;
    }

    // Projeksiyon Hesaplamaları
    const monthsNeeded = Math.ceil(overallDebt / netBudget);
    const yearsNeeded = (monthsNeeded / 12).toFixed(1);
    const yearsFull = Math.floor(monthsNeeded / 12);
    const remainingMonths = monthsNeeded % 12;
    const durationText = yearsFull > 0 
      ? `${monthsNeeded} ay (${yearsFull} yıl ${remainingMonths > 0 ? `${remainingMonths} ay` : ""})`
      : `${monthsNeeded} ay`;

    // %15 Tasarruflu Hızlandırılmış Senaryo
    const optimizedBudget = netBudget * 1.20; // %20 ek tasarruf gücü
    const optimizedMonths = Math.ceil(overallDebt / optimizedBudget);
    const optimizedYears = (optimizedMonths / 12).toFixed(1);

    // Hedef Bitiş Tarihi
    const targetDate = new Date();
    targetDate.setMonth(targetDate.getMonth() + monthsNeeded);
    const targetMonthName = TURKISH_MONTHS[targetDate.getMonth()] || "";
    const targetYearNum = targetDate.getFullYear();

    let reply = `🎯 **Borç Bitiş Süresi ve Kapanma Projeksiyonu**\n\n`;
    reply += `Aylık **₺${Math.round(netBudget).toLocaleString("tr-TR")}** net bakiyenizin (Gelir: ₺${Math.round(tIncome).toLocaleString("tr-TR")} - Gider: ₺${Math.round(tExpense).toLocaleString("tr-TR")}) tamamını borç kapatmaya ayırırsanız, **₺${Math.round(overallDebt).toLocaleString("tr-TR")}** toplam borcunuz yaklaşık **${durationText}** içerisinde (**${targetMonthName} ${targetYearNum}** civarında) tamamen biter. Taksitli borçlarınız bittikçe bu süre daha da kısalacaktır.\n\n`;

    reply += `### 📊 Matematiksel Hesaplama Detayları:\n`;
    reply += `• **Genel Toplam Kalan Borç**: ₺${Math.round(overallDebt).toLocaleString("tr-TR")}\n`;
    reply += `• **Aylık Borca Ayrılabilecek Net Bütçe**: ₺${Math.round(netBudget).toLocaleString("tr-TR")}\n`;
    reply += `• **Standart Kapanma Süresi**: **${monthsNeeded} Ay (${yearsNeeded} Yıl)**\n`;
    reply += `• **Tahmini Borçsuzluk Tarihi**: **${targetMonthName} ${targetYearNum}**\n\n`;

    reply += `### ⚡ Süreyi Kısaltma ve Erken Kapatma Senaryoları:\n`;
    reply += `1. **Giderleri %15 Optimize Ederseniz**: Aylık borç bütçenizi ₺${Math.round(optimizedBudget).toLocaleString("tr-TR")} seviyesine çıkararak borç kapatma sürenizi **${monthsNeeded} aydan ${optimizedMonths} aya (${optimizedYears} yıla)** düşürebilir ve **${monthsNeeded - optimizedMonths} ay erken** borçsuzluğa ulaşabilirsiniz!\n`;
    reply += `2. **Kartopu Etkisi (Taksitler Bittikçe Hızlanma)**: Kısa vadeli taksitleriniz ödendikçe her ay boşa çıkan taksit tutarını doğrudan büyük borçlara ekleyin. Bu sayede borçlarınız katlanarak daha erken sıfırlanacaktır.\n`;
    reply += `3. **Ek Gelir & Prim Enjeksiyonu**: Beklenmedik ikramiye veya ek gelirlerin en az %70'ini doğrudan 1. öncelikli borca yatırın.\n\n`;

    reply += `---\n`;
    reply += `💡 *İpucu: Hangi borcu ilk sırada ödemeniz gerektiğini görmek için "Hangi borcu önce ödemeliyim?" sorusunu sorabilirsiniz.*`;
    return reply;
  }

  if (q.includes("aylık analiz raporu") || q.includes("aylik analiz raporu") || q.includes("analiz raporu")) {
    const tIncome = stats.totalIncome;
    const tExpense = stats.totalExpense;
    const nIncome = stats.netIncome;
    const thisMonthDebtDue = stats.thisMonthKalanBorc || 0;
    const thisMonthDebtPaid = stats.thisMonthPaidBorc || 0;
    const thisMonthDebtTotal = stats.thisMonthTotalBorc || (thisMonthDebtDue + thisMonthDebtPaid);
    const overallTotalLiabilities = stats.remaining || 0;

    const catTotals: { [key: number]: number } = {};
    expenses.forEach((e: any) => {
      catTotals[e.categoryId] = (catTotals[e.categoryId] || 0) + (Number(e.amount) || 0);
    });

    advice += `📊 **${monthName.toUpperCase()} ${yNum} - DETAYLI AYLIK ANALİZ RAPORU** 📊\n\n`;
    advice += `Sistemimizdeki bütçe ve gider kayıtlarınızı bizzat tarayarak **${monthName} ${yNum}** dönemi gelir/gider ve borç tablonuzu çıkardım:\n\n`;

    const totalDebtsRem = debts.reduce((sum: number, d: any) => sum + Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0)), 0);
    const totalInstsRem = installmentDebts.reduce((sum: number, inst: any) => {
      const totalAmt = Number(inst.totalAmount) || 0;
      const count = Number(inst.installmentCount) || 1;
      const paidCount = Number(inst.paidInstallmentCount) || 0;
      const perInst = totalAmt / count;
      const remCount = Math.max(0, count - paidCount);
      return sum + (remCount * perInst);
    }, 0);
    let contactPayablesRem = 0;
    let contactReceivablesRem = 0;
    contactTxs.forEach((tx: any) => {
      if (!tx.isPaid) {
        if (tx.type === "payable") contactPayablesRem += Number(tx.amount) || 0;
        else if (tx.type === "receivable") contactReceivablesRem += Number(tx.amount) || 0;
      }
    });

    advice += `### 💵 Aylık Mali Durum Özeti (${monthName} ${yNum})\n`;
    advice += `• **Toplam Aylık Gelir**: ₺${tIncome.toLocaleString("tr-TR")}\n`;
    advice += `• **Toplam Aylık Gider**: ₺${tExpense.toLocaleString("tr-TR")}\n`;
    advice += `• **Kalan Net Bakiye**: ₺${nIncome.toLocaleString("tr-TR")} (${nIncome >= 0 ? "🟢 Bütçe Fazla Veriyor" : "🔴 Bütçe Açık Veriyor"})\n\n`;

    advice += `### 💸 Bu Ayki Borç ve Yükümlülük Durumu\n`;
    advice += `• **Bu Ay Vadesi Gelen Kalan Borç**: ₺${Math.round(thisMonthDebtDue).toLocaleString("tr-TR")}\n`;
    advice += `• **Bu Ay Ödenen Borç Tutarı**: ₺${Math.round(thisMonthDebtPaid).toLocaleString("tr-TR")}\n`;
    advice += `• **Bu Ayki Toplam Borç Yükü**: ₺${Math.round(thisMonthDebtTotal).toLocaleString("tr-TR")}\n`;
    advice += `• **Genel Toplam Kalan Borç Portföyü (Tüm Vadeler)**: ₺${Math.round(overallTotalLiabilities).toLocaleString("tr-TR")}\n\n`;

    advice += `### 📋 Borç Dağılımı Detayları\n`;
    advice += `• **Nakit Borçlar (Kalan Toplam)**: ₺${Math.round(totalDebtsRem).toLocaleString("tr-TR")}\n`;
    advice += `• **Taksitli Borçlar (Kalan Toplam)**: ₺${Math.round(totalInstsRem).toLocaleString("tr-TR")}\n`;
    advice += `• **Kişi Borçları (Verecek - Kalan)**: ₺${Math.round(contactPayablesRem).toLocaleString("tr-TR")}\n`;
    advice += `• **Kişi Alacakları (Alacak - Kalan)**: ₺${Math.round(contactReceivablesRem).toLocaleString("tr-TR")}\n\n`;

    // Group and deduplicate active debts (never list same debt 2-3 times)
    const activeDebtsMap = new Map<string, { name: string; category: string; remaining: number }>();
    let paidDebtsCount = 0;
    debts.forEach((d: any) => {
      const rem = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
      if (rem <= 0) {
        paidDebtsCount++;
        return;
      }
      const key = (d.name || "").trim().toLowerCase();
      if (!activeDebtsMap.has(key)) {
        activeDebtsMap.set(key, { name: (d.name || "").trim(), category: d.category || "Genel", remaining: rem });
      } else {
        activeDebtsMap.get(key)!.remaining += rem;
      }
    });
    const sortedActiveDebts = Array.from(activeDebtsMap.values()).sort((a, b) => b.remaining - a.remaining);

    advice += `### 💳 Aktif Kalan Standart Borçlar (Tüm Liste)\n`;
    if (sortedActiveDebts.length > 0) {
      sortedActiveDebts.forEach((d, idx) => {
        advice += `• **${idx + 1}. ${d.name}** (${d.category}): Kalan ₺${Math.round(d.remaining).toLocaleString("tr-TR")}\n`;
      });
    } else {
      advice += `• Tebrikler! Kayıtlı açık standart borcunuz bulunmamaktadır.\n`;
    }
    if (paidDebtsCount > 0) {
      advice += `• 🟢 **Kapatılan Borçlar**: ${paidDebtsCount} adet borç tamamen ödendi.\n`;
    }
    advice += `\n`;

    advice += `### 🗓️ Aktif Taksitli Borçlar ve Aylık Ödeme Planı\n`;
    const instList: any[] = [];
    let completedInstCount = 0;
    installmentDebts.forEach((inst: any) => {
      const totalAmt = Number(inst.totalAmount) || 0;
      const count = Number(inst.installmentCount) || 1;
      const paidCount = Number(inst.paidInstallmentCount) || 0;
      const perInst = totalAmt / count;
      const remCount = Math.max(0, count - paidCount);
      const remAmt = Math.max(0, totalAmt - (paidCount * perInst));
      if (remCount <= 0 || remAmt <= 0) {
        completedInstCount++;
      } else {
        instList.push({
          name: inst.name || "Taksitli Borç",
          perInst,
          remCount,
          totalCount: count,
          remAmt
        });
      }
    });
    instList.sort((a, b) => b.remAmt - a.remAmt);
    if (instList.length > 0) {
      instList.forEach((inst, idx) => {
        advice += `• **${idx + 1}. ${inst.name}**: Aylık ₺${Math.round(inst.perInst).toLocaleString("tr-TR")} | Kalan: ${inst.remCount}/${inst.totalCount} Taksit | Kalan Borç: ₺${Math.round(inst.remAmt).toLocaleString("tr-TR")}\n`;
      });
    } else {
      advice += `• Kayıtlı aktif taksitli borcunuz bulunmamaktadır.\n`;
    }
    if (completedInstCount > 0) {
      advice += `• 🟢 **Tamamlanan Taksitler**: ${completedInstCount} adet taksitli borç tamamen ödendi.\n`;
    }
    advice += `\n`;

    if (expenses.length === 0) {
      advice += `ℹ️ **Harcama Bilgisi**: Bu ay için henüz harcama kaydı girilmemiş. Giderlerinizi girdikçe kategori bazlı optimizasyon önerileriniz detaylanacaktır.\n\n`;
    } else {
      advice += `### 📉 Kategori Karşılaştırma Analizi\n`;
      advice += `Aşağıdaki tabloda bu ayın harcama kategorileri, tutarları ve toplam aylık gider içindeki yüzdesel ağırlıkları gösterilmiştir:\n\n`;

      advice += `| Gider Kategorisi | Harcanan Tutar | Gider Oranı (%) | Öneri Seviyesi |\n`;
      advice += `| :--- | :--- | :---: | :---: |\n`;

      const sortedCats = categoriesList
        .map((c: any) => {
          const val = catTotals[c.id] || 0;
          return {
            name: c.name,
            value: val,
            pct: tExpense > 0 ? (val / tExpense) * 100 : 0
          };
        })
        .filter((c: any) => c.value > 0)
        .sort((a: any, b: any) => b.value - a.value);

      sortedCats.forEach((c: any) => {
        let recStatus = "🟢 Stabil";
        if (c.pct > 30) recStatus = "🚨 Çok Yüksek";
        else if (c.pct > 15) recStatus = "⚠️ Yüksek";

        advice += `| **${c.name}** | ₺${c.value.toLocaleString("tr-TR")} | %${c.pct.toFixed(1)} | ${recStatus} |\n`;
      });

      advice += `\n`;

      if (sortedCats.length > 0) {
        const topCat = sortedCats[0];
        advice += `💡 **En Kritik Harcama Kalemi**: Bu ay bütçenizi en çok zorlayan kategori **%${topCat.pct.toFixed(1)}** pay oranıyla **"${topCat.name}"** olmuştur (Tutar: ₺${topCat.value.toLocaleString("tr-TR")}).\n\n`;
      }

      advice += `### 🎯 Bütçe Disiplini Değerlendirmesi (50/30/20 Kuralı)\n`;
      const essentialPct = tIncome > 0 ? (tExpense / tIncome) * 100 : 0;
      advice += `• **Zorunlu ve Kişisel Gider Oranı**: Gelirinizin **%${essentialPct.toFixed(1)}** kadarı harcanmış durumda.\n`;
      if (essentialPct > 80) {
        advice += `• ⚠️ **Durum Analizi**: Harcama oranınız bütçe sınırlarını çok aşıyor. Gelirin %80'inden fazlasını harcamak, borç kapatmayı ve birikim yapmayı neredeyse imkansız kılar. Acilen lüks taksitleri durdurmalı ve abonelikleri iptal etmelisiniz.\n`;
      } else if (essentialPct > 50) {
        advice += `• ⚖️ **Durum Analizi**: İdeal sınırlandırmaya yakınsınız ancak hala bir miktar bütçe sızıntısı var. Gider kalemlerinde yapacağınız %10'luk bir kısıntı tasarruf hızınızı ikiye katlayabilir.\n`;
      } else {
        advice += `• 🟢 **Durum Analizi**: Tebrikler! Tasarruf limitleriniz oldukça güvenli bölgede. Finansal bağımsızlığınıza çok daha hızlı ulaşacaksınız.\n`;
      }

      advice += `\n### 💡 Tasarruf ve Optimizasyon Önerileri\n`;
      sortedCats.slice(0, 3).forEach((c: any, idx: number) => {
        const possibleSaving = c.value * 0.15;
        advice += `${idx + 1}️⃣ **${c.name} Tasarrufu**: %15 tasarruf ile bu kalemde yapacağınız küçük fedakarlıklar size ayda **₺${possibleSaving.toFixed(0)}** ek bakiye kazandıracaktır. `;
        if (c.name.toLowerCase().includes("market")) {
          advice += "Haftalık alışveriş listesi yapın ve aç karnına asla alışverişe çıkmayın. Markaların kendi etiketli ekonomik ürünlerini tercih edin.";
        } else if (c.name.toLowerCase().includes("fatura")) {
          advice += "Kullanılmayan cihazları prizden çekin, akıllı termostat kullanın ve abonelik planlarınızı daha uygun tarifelere düşürün.";
        } else if (c.name.toLowerCase().includes("yemek") || c.name.toLowerCase().includes("yeme")) {
          advice += "Dışarıdan sipariş verme oranını azaltarak evde pratik yemekler hazırlayın. İş yerine kendi hazırladığınız sefertasını götürün.";
        } else if (c.name.toLowerCase().includes("ulaşım") || c.name.toLowerCase().includes("ulasim")) {
          advice += "Kısa mesafelerde yürümeyi veya bisiklet kullanmayı tercih edin, toplu taşımayı önceliklendirin ve ortak araç kullanımını değerlendirin.";
        } else {
          advice += "Fayda-maliyet analizini iyi yapın, satın almadan önce 48 saat bekleyin ve nakit ödemeleri tercih edin.";
        }
        advice += `\n`;
      });
    }

  } else if (matchedCategory) {
    // CATEGORY SPECIFIC HARCAMA DETAYLI ANALİZİ
    let totalCatSpent = 0;
    const catObj = categoriesList.find((c: any) => c.name.toLowerCase() === matchedCategory!.toLowerCase());
    const catId = catObj ? catObj.id : null;

    const matchedExpenses = expenses.filter((e: any) => {
      const desc = (e.description || "").toLowerCase();
      const inDesc = desc.includes(matchedCategory!.toLowerCase()) || categoryKeywords[matchedCategory!].some(k => desc.includes(k));
      const inCatId = catId ? e.categoryId === catId : false;
      return inDesc || inCatId;
    });

    totalCatSpent = matchedExpenses.reduce((sum: number, curr: any) => sum + curr.amount, 0);
    const catRatioOfExpense = stats.totalExpense > 0 ? (totalCatSpent / stats.totalExpense) * 100 : 0;
    const catRatioOfIncome = stats.totalIncome > 0 ? (totalCatSpent / stats.totalIncome) * 100 : 0;

    advice += `🔍 **Harcama Kalemi Derinlemesine İncelemesi: ${matchedCategory}**\n\n`;
    advice += `Bütçe kayıtlarınızda **${matchedCategory}** kategorisi veya açıklamasına yönelik harcamalarınızı bizzat taradım:\n\n`;
    advice += `• **Kayıtlı Harcama Sayısı**: ${matchedExpenses.length} adet işlem \n`;
    advice += `• **Sektörel Toplam Gider**: ₺${totalCatSpent.toLocaleString("tr-TR")}\n`;
    advice += `• **Harcama Yükü (Gider Oranı)**: Toplam giderlerinizin **%${catRatioOfExpense.toFixed(1)}** kadarını oluşturuyor.\n`;
    advice += `• **Gelir Tüketim Oranı**: Aylık toplam gelirinizin **%${catRatioOfIncome.toFixed(1)}** kadarını sömürüyor.\n\n`;

    if (matchedExpenses.length > 0) {
      advice += `📊 **Son Harcama Detayları**:\n`;
      matchedExpenses.slice(0, 5).forEach((e: any) => {
        advice += `- ₺${e.amount.toLocaleString("tr-TR")} ➔ *"${e.description || "Açıklama Belirtilmemiş"}"* (${e.date ? e.date.split("T")[0] : "Tarih yok"})\n`;
      });
      advice += `\n`;
    }

    advice += `💡 **Asistan Tasarruf Önerisi**:\n`;
    if (totalCatSpent > stats.totalIncome * 0.15) {
      advice += `⚠️ **${matchedCategory}** harcamalarınız aylık gelirinizin %15 sınırını aşmış durumda. Bu kalemde her ay ekstra **%20 tasarruf** yaparak ayda **₺${(totalCatSpent * 0.2).toFixed(0)}** cebinizde tutabilir ve bu kaynağı borçlarınızı eritmek için kullanabilirsiniz! Harici abonelikleri veya lüks liyakat harcamalarını yeniden gözden geçirin.\n`;
    } else {
      advice += `🟢 Bu kategorideki harcamalarınız makul sınırda (%15 altında) seyrediyor. Mevcut tasarruflu bütçe disiplininizi tebrik ederim! Yeni lüks taksitler yaratmayarak bu istikrarı koruyun.\n`;
    }

  } else if (q.includes("risk") || q.includes("analiz") || q.includes("durum") || q.includes("bütçe") || q.includes("butce") || q.includes("genel") || q.includes("karne") || q.includes("sağlık") || q.includes("saglik") || q.includes("rapor")) {
    // GENEL FİNANSAL SAĞLIK VE KARNE ANALİZİ
    const tIncome = stats.totalIncome || 0;
    const tExpense = stats.totalExpense || 0;
    
    // Calculate monthly installment obligations
    let monthlyInstBurden = 0;
    (installmentDebts || []).forEach((inst: any) => {
      const total = Number(inst.totalAmount) || 0;
      const count = Math.max(1, Number(inst.installmentCount) || 1);
      const paidCount = Math.max(0, Number(inst.paidInstallmentCount) || 0);
      if (paidCount < count) {
        monthlyInstBurden += (total / count);
      }
    });

    const thisMonthDebtDue = stats.thisMonthKalanBorc > 0 ? stats.thisMonthKalanBorc : monthlyInstBurden;
    const netFreeCashflow = tIncome - tExpense - thisMonthDebtDue;
    const overallDebt = stats.remaining || 0;
    const dRatio = tIncome > 0 ? (overallDebt / tIncome) : 0;
    const freeRate = tIncome > 0 ? ((netFreeCashflow / tIncome) * 100) : 0;

    advice += `### 🔍 Bütçe Risk ve Genel Sağlık Değerlendirmesi\n\n`;
    advice += `Aylık gelir, gider ve tüm borç portföyünüz taranarak hazırlanan finansal sağlık tablosu:\n\n`;
    advice += `• **Aylık Toplam Gelir**: ₺${Math.round(tIncome).toLocaleString("tr-TR")}\n`;
    advice += `• **Aylık Yaşamsal Gider**: ₺${Math.round(tExpense).toLocaleString("tr-TR")}\n`;
    advice += `• **Bu Ayki Borç ve Taksit Ödemeleri**: ₺${Math.round(thisMonthDebtDue).toLocaleString("tr-TR")}\n`;
    advice += `• **Net Kullanılabilir Bakiye**: ₺${Math.round(netFreeCashflow).toLocaleString("tr-TR")} (Gelirin %${freeRate.toFixed(0)} kadarı tasarruf marjı)\n`;
    advice += `• **Genel Toplam Kalan Borç**: ₺${Math.round(overallDebt).toLocaleString("tr-TR")}\n\n`;

    // 1. Dimension: Monthly Cashflow Health
    advice += `### 📊 1. Aylık Nakit Akışı Değerlendirmesi\n`;
    if (netFreeCashflow < 0) {
      advice += `🔴 **Yüksek Nakit Akışı Riski**: Aylık giderleriniz ve bu ayki borç ödemeleriniz gelirinizi aşıyor. Her ay **₺${Math.abs(Math.round(netFreeCashflow)).toLocaleString("tr-TR")}** açık veriyorsunuz. Acilen isteğe bağlı harcamaları dondurmalı ve bütçeyi dengelemelisiniz.\n\n`;
    } else if (netFreeCashflow < tIncome * 0.15) {
      advice += `⚖️ **Orta Seviye Nakit Akışı (Dar Tasarruf Marjı)**: Bütçeniz pozitif bakiye veriyor fakat tasarruf marjınız (%${freeRate.toFixed(0)}) dar. Beklenmedik masraflara karşı acil durum fonu oluşturmalısınız.\n\n`;
    } else {
      advice += `🟢 **Güçlü Aylık Nakit Akışı**: Aylık giderler ve cari borç ödemeleri çıktıktan sonra gelirinizin **%${freeRate.toFixed(0)}** kadarı (₺${Math.round(netFreeCashflow).toLocaleString("tr-TR")}) elinizde kalıyor.\n\n`;
    }

    // 2. Dimension: Overall Total Debt Burden (DTI)
    advice += `### 🚨 2. Genel Borç Yükü ve Kapatma Süresi\n`;
    if (dRatio > 10) {
      const monthsNeeded = netFreeCashflow > 0 ? (overallDebt / netFreeCashflow) : Infinity;
      const yearsNeeded = (monthsNeeded / 12).toFixed(1);
      advice += `⚠️ **Kritik Genel Borç Yükü (Kırmızı Bölge)**:\n`;
      advice += `Genel toplam kalan borcunuz (₺${Math.round(overallDebt).toLocaleString("tr-TR")}), aylık gelirinizin **${dRatio.toFixed(1)} katı** seviyesindedir. Aylık nakit akışınız pozitif olsa dahi, genel borç portföyünüzün büyüklüğü nedeniyle borçların tamamen kapanması mevcut aylık tasarrufla yaklaşık **${yearsNeeded} yıl (${Math.round(monthsNeeded)} ay)** sürecektir. Yeni borçlanmadan kaçınmalı ve tasarruf fazlasını agresif borç kapatmaya yönlendirmelisiniz.\n\n`;
    } else if (dRatio > 3) {
      const monthsNeeded = netFreeCashflow > 0 ? (overallDebt / netFreeCashflow) : Infinity;
      advice += `⚖️ **Orta Seviye Borç Yükü (Sarı Bölge)**:\n`;
      advice += `Toplam borcunuz aylık gelirinizin **${dRatio.toFixed(1)} katı** düzeyinde. Mevcut net tasarrufunuzla borçlarınızı yaklaşık **${Math.round(monthsNeeded)} ayda** sıfırlayabilirsiniz.\n\n`;
    } else if (overallDebt > 0) {
      advice += `🟢 **Düşük ve Yönetilebilir Borç Yükü (Yeşil Bölge)**:\n`;
      advice += `Toplam borcunuz aylık gelirinizin **${dRatio.toFixed(1)} katı** seviyesinde ve oldukça güvenli sınırda.\n\n`;
    } else {
      advice += `🎉 **Tebrikler! Sıfır Borç**: Kayıtlı hiçbir açık borcunuz bulunmuyor. Birikimlerinizi yatırıma yönlendirebilirsiniz.\n\n`;
    }

    advice += `💡 **Finans Koçu Eylem Tavsiyesi**:\n`;
    advice += `• Aylık net ₺${Math.round(Math.max(0, netFreeCashflow)).toLocaleString("tr-TR")} tasarrufunuzu biriktirmek yerine, en küçük borcunuza ek ödeme olarak yatırarak borç kapatma sürenizi kısaltabilirsiniz.\n`;

  } else if (
    q.includes("öncelik") || 
    q.includes("oncelik") || 
    q.includes("ödemeliyim") || 
    q.includes("odemeliyim") || 
    q.includes("hangi borc") || 
    q.includes("hangi borcumu") || 
    q.includes("önce hangi") || 
    q.includes("borç") || 
    q.includes("borc") || 
    q.includes("kapat") || 
    q.includes("erit") || 
    q.includes("strateji") || 
    q.includes("kartopu") || 
    q.includes("avalanche") || 
    q.includes("çığ") || 
    q.includes("cig") || 
    q.includes("öde")
  ) {
    // BORÇ ÖNCELİĞİ VE AKILLI BORÇ KAPATMA SIRALAMASI
    const allDebtItems: Array<{
      name: string;
      remaining: number;
      category: string;
      type: "standard" | "installment" | "contact";
      dueDateStr?: string;
      monthlyPayment?: number;
      remCount?: number;
      totalCount?: number;
      isOverdue?: boolean;
      daysLate?: number;
    }> = [];

    const now = new Date();
    const todayTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // 1. Standard single debts
    (debts || []).forEach((d: any) => {
      const rem = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
      if (rem <= 0) return;
      const dName = d.name || "Standart Borç";
      const dCategory = d.category || "Genel";
      let isOverdue = false;
      let daysLate = 0;
      let dueDateStr = d.dueDate || d.date || "";

      if (dueDateStr) {
        const parsed = parseDateRobust(dueDateStr);
        if (parsed) {
          const dTime = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
          const diff = Math.round((todayTime - dTime) / (1000 * 60 * 60 * 24));
          if (diff > 0) {
            isOverdue = true;
            daysLate = diff;
          }
        }
      }

      allDebtItems.push({
        name: dName,
        remaining: rem,
        category: dCategory,
        type: "standard",
        dueDateStr: dueDateStr || "Tarih Belirtilmedi",
        isOverdue,
        daysLate,
      });
    });

    // 2. Installments
    (installmentDebts || []).forEach((inst: any) => {
      const total = Number(inst.totalAmount) || 0;
      const count = Math.max(1, Number(inst.installmentCount) || 1);
      const paidCount = Math.max(0, Number(inst.paidInstallmentCount) || 0);
      const perInst = total / count;
      const remCount = Math.max(0, count - paidCount);
      const remAmount = Math.max(0, total - (paidCount * perInst));

      if (remCount <= 0 || remAmount <= 0) return;

      allDebtItems.push({
        name: `${inst.name || "Taksitli Borç"} (Taksit)`,
        remaining: remAmount,
        category: inst.category || "Taksit",
        type: "installment",
        monthlyPayment: perInst,
        remCount,
        totalCount: count,
        dueDateStr: inst.firstDueDate || inst.dueDate || "Aylık Düzenli",
      });
    });

    // 3. Contact payables
    (contactTxs || []).forEach((tx: any) => {
      if (!tx.isPaid && tx.type === "payable") {
        const amt = Number(tx.amount) || 0;
        if (amt > 0) {
          allDebtItems.push({
            name: `${tx.personName || "Kişi"} Borcu (Elden/Rehber)`,
            remaining: amt,
            category: "Kişi Borcu",
            type: "contact",
            dueDateStr: tx.dueDate || tx.date || "Vadesiz",
          });
        }
      }
    });

    advice += `### ⚖️ Hangi Borcu Öncelikli Ödemelisiniz? (Akıllı Ödeme Planı)\n\n`;

    if (allDebtItems.length === 0) {
      advice += `🎉 **Tebrikler!** Sisteminizde kayıtlı aktif veya vadesi geçmiş hiçbir borç bulunmamaktadır. Tüm borçlarınız tamamen sıfırlanmış durumdadır.\n`;
    } else {
      // Check overdue debts first
      const overdueList = allDebtItems.filter((d) => d.isOverdue).sort((a, b) => (b.daysLate || 0) - (a.daysLate || 0));
      // Sort by Snowball (smallest remaining amount first)
      const snowballRanked = [...allDebtItems].sort((a, b) => a.remaining - b.remaining);
      // Sort by Avalanche (largest remaining amount first)
      const avalancheRanked = [...allDebtItems].sort((a, b) => b.remaining - a.remaining);

      const netCash = stats.totalIncome - stats.totalExpense - (stats.thisMonthKalanBorc || 0);

      advice += `Sistemimizdeki **${allDebtItems.length} adet aktif borç ve taksit kaydınız** tek tek incelenerek matematiksel ve psikolojik öncelik sıralaması oluşturulmuştur:\n\n`;

      // Priority 1: Overdue Debts
      if (overdueList.length > 0) {
        advice += `### 🚨 1. MUTLAK VE ACİL ÖNCELİK: Vadesi Geçmiş Borçlar\n`;
        advice += `Gecikme faizi, ceza ve kredi notu kaybını durdurmak için İLK ÖNCE aşağıdaki gecikmiş borçlar ödenmelidir:\n`;
        overdueList.forEach((d, idx) => {
          advice += `• **${idx + 1}. ${d.name}**: Kalan **₺${Math.round(d.remaining).toLocaleString("tr-TR")}** (${d.daysLate} gün gecikti 🚨)\n`;
        });
        advice += `\n`;
      }

      // Priority 2: Primary Strategy Recommendation (Kartopu vs Çığ)
      advice += `### 🎯 2. Önerilen Öncelikli Borç Ödeme Sıralaması\n\n`;
      
      advice += `**A) 🚀 KARTOPU YÖNTEMİ (ÖNERİLEN - Hızlı Zaferler & Yüksek Motivasyon)**:\n`;
      advice += `En küçük bakiyeli borcu ilk sıraya alıp tüm bütçe fazlanızla kapatın. Bir borcun tamamen silinmesi finansal özgüveninizi katlar:\n`;
      snowballRanked.slice(0, 5).forEach((d, idx) => {
        const extraInfo = d.type === "installment" ? ` (Aylık: ₺${Math.round(d.monthlyPayment || 0).toLocaleString("tr-TR")}, ${d.remCount} taksit kaldı)` : "";
        advice += `• **${idx + 1}. Öncelik: ${d.name}** ➔ Kalan: **₺${Math.round(d.remaining).toLocaleString("tr-TR")}**${extraInfo}\n`;
      });
      advice += `\n`;

      advice += `**B) 🏔️ ÇIĞ (AVALANCHE) YÖNTEMİ (En Az Faiz ve En Yüksek Maliyetli Borçlar)**:\n`;
      advice += `Büyük tutarlı veya yüksek faizli borçları ilk sıraya koyarak toplam enflasyonist faiz yükünü minimize edin:\n`;
      avalancheRanked.slice(0, 3).forEach((d, idx) => {
        advice += `• **${idx + 1}. Hedef: ${d.name}** ➔ Kalan: **₺${Math.round(d.remaining).toLocaleString("tr-TR")}**\n`;
      });
      advice += `\n`;

      // Step by Step Execution Plan
      const targetDebt = overdueList.length > 0 ? overdueList[0] : snowballRanked[0];
      advice += `### 📋 Adım Adım Uygulama Reçetesi:\n`;
      advice += `1. **İlk Hedefe Odaklanın**: Bu ay tüm ekstra paranızı doğrudan **"${targetDebt.name}"** borcuna yatırın (Kalan Tutar: **₺${Math.round(targetDebt.remaining).toLocaleString("tr-TR")}**).\n`;
      advice += `2. **Diğer Borçların Sadece Asgarisini / Taksitini Ödeyin**: Diğer taksitli borçların aylık rutin taksitlerini ödeyip ekstra ödemeyi 1. hedef borca yönlendirin.\n`;
      advice += `3. **İlk Borç Kapanınca**: "${targetDebt.name}" borcu sıfırlandığında, boşa çıkan aylık ödeme tutarını 2. sıradaki borca ekleyerek kartopu etkisini büyütün.\n\n`;

      if (netCash > 0) {
        advice += `💡 **Nakit Akışı Gücünüz**: Bu ay harcamalar ve cari taksitler sonrası elinizde **₺${Math.round(netCash).toLocaleString("tr-TR")} net bakiye** kalmaktadır. Bu tutarın tamamını 1. hedef borcunuza yatırarak borcunuzu hızla eritebilirsiniz!\n`;
      } else {
        advice += `⚠️ **Bütçe Dengeleme Uyarısı**: Aylık kullanılabilir net tasarruf marjınız yetersiz görünüyor. Borçları planlanan sürede kapatabilmek için aylık giderlerinizde en az %15 tasarruf yapmanızı öneririm.\n`;
      }
    }

  } else if (q.includes("tasarruf") || q.includes("tasaruf") || q.includes("para biriktir") || q.includes("biriktir") || q.includes("tasarruf yöntemi") || q.includes("gider") || q.includes("harcama") || q.includes("bakiye") || q.includes("birikim")) {
    // TASARRUF VE BİRİKİM YÖNLENDİRİCİSİ
    advice += `🎯 **Profesyonel Tasarruf ve Birikim Rehberi**\n\n`;
    advice += `Aylık toplam kalibre edilmiş geliriniz olan **₺${stats.totalIncome.toLocaleString("tr-TR")}** temel alınarak oluşturulan tasarruf matrisiniz aşağıdadır:\n\n`;
    
    const necessityLimit = stats.totalIncome * 0.50;
    const wantLimit = stats.totalIncome * 0.30;
    const savingTarget = stats.totalIncome * 0.20;

    advice += `💡 **İdeal 50/30/20 Bütçe Bölüşümü**:\n`;
    advice += `- **Zorunlu Giderler (Ev, Fatura, Gıda - %50)**: Maksimum **₺${necessityLimit.toLocaleString("tr-TR")}** ayrılmalı. (Sizin Mevcut Gideriniz: ₺${stats.totalExpense.toLocaleString("tr-TR")})\n`;
    advice += `- **Kişisel İstekler (Sosyal Yaşam - %30)**: Maksimum **₺${wantLimit.toLocaleString("tr-TR")}** ayrılmalı.\n`;
    advice += `- **Borç Ödeme ve Birikim Fonu (%20)**: Aylık asgari **₺${savingTarget.toLocaleString("tr-TR")}** hedef koyulmalı.\n\n`;

    advice += `🌟 **Eyleme Geçilebilir Tasarruf Reçetesi**:\n`;
    advice += `1. **Acil Durum Fonu (Emergency Fund)**: Olası harika fırsatlar veya beklenmedik krizler için asgari 3 aylık yaşamsal harcamalarınızı kapsayan (Önerilen Güvence Kaynağı: **₺${(stats.totalExpense * 3).toLocaleString("tr-TR")}**) bir kenar akçesi biriktirmeye başlayın.\n`;
    if (expenses.length > 0) {
      advice += `2. **Gereksiz Abonelikler ve Harcama Optimizasyonu**: Sistemde kayıtlı **${expenses.length} adet harcamanızı** tek tek gözden geçirdim. Küçük ve tekrarlayan harcamaları keserek ayda ortalama **₺400** ila **₺1.500** arasında doğrudan ek bütçe yaratabilirsiniz.\n`;
    } else {
      advice += `2. **Gider Kaydı Tutma**: Şu an hiç anlık gider kalemi girmemişsiniz. Harcamalarınızı disipline etmek ve nereye bütçe sızıntısı olduğunu teşhis etmek için 'Harcamalar' sekmesinden harcamalarınızı kaydetmeye başlayın.\n`;
    }

  } else if (
    q.includes("altın") || q.includes("altin") ||
    q.includes("dolar") || q.includes("usd") ||
    q.includes("euro") || q.includes("eur") ||
    q.includes("sterlin") || q.includes("gbp") ||
    q.includes("kur") || q.includes("döviz") || q.includes("doviz") ||
    q.includes("piyasa") || q.includes("ons") || q.includes("çeyrek") || q.includes("ceyrek") ||
    q.includes("gram") || q.includes("btc") || q.includes("bitcoin")
  ) {
    const rates = (context?.rates && Number(context.rates.USD) > 0) ? context.rates : (cachedRatesPayload?.rates || {});
    const details = (context?.rateDetails && context.rateDetails.USD) ? context.rateDetails : (cachedRatesPayload?.details || {});
    const lastUpdated = context?.lastUpdated || cachedRatesPayload?.lastUpdated || "Veri bekleniyor";
    const usdSelling = Number(rates.USD) || 0;
    const usdBuying = Number(details.USD?.buying) || usdSelling;
    const eurSelling = Number(rates.EUR) || 0;
    const eurBuying = Number(details.EUR?.buying) || eurSelling;
    const gbpSelling = Number(rates.GBP) || 0;
    const gbpBuying = Number(details.GBP?.buying) || gbpSelling;
    const goldGramSelling = Number(rates.GOLD_GRAM) || 0;
    const goldGramBuying = Number(details.GOLD_GRAM?.buying) || goldGramSelling;
    const goldCeyrekSelling = Number(rates.GOLD_CEYREK) || 0;
    const goldCeyrekBuying = Number(details.GOLD_CEYREK?.buying) || goldCeyrekSelling;
    const goldOns = Number(rates.GOLD_ONS) || 0;
    const btcUsd = Number(rates.BTC_USD) || 0;

    const fmtTl = (v: number, dec = 2) => (v > 0 ? `₺${v.toLocaleString("tr-TR", { minimumFractionDigits: dec, maximumFractionDigits: dec })}` : "Veri bekleniyor");
    const fmtUs = (v: number) => (v > 0 ? `$${Math.round(v).toLocaleString("en-US")} USD` : "Veri bekleniyor");

    advice += `💱 **CANLI PİYASA & DÖVİZ / ALTIN KURLARI RAPORU**\n\n`;
    advice += `Canlı piyasa veri kaynağından alınan son geçerli kurlar (Son Güncelleme: **${lastUpdated}**):\n\n`;
    advice += `| Varlık Türü | Sembol | Satış (Esas Alınan) | Alış Fiyatı | Birim |\n`;
    advice += `| :--- | :---: | :---: | :---: | :---: |\n`;
    advice += `| **Amerikan Doları** | 🇺🇸 USD | **${fmtTl(usdSelling)}** | ${fmtTl(usdBuying)} | 1 Dolar |\n`;
    advice += `| **Euro** | 🇪🇺 EUR | **${fmtTl(eurSelling)}** | ${fmtTl(eurBuying)} | 1 Euro |\n`;
    advice += `| **İngiliz Sterlini** | 🇬🇧 GBP | **${fmtTl(gbpSelling)}** | ${fmtTl(gbpBuying)} | 1 Sterlin |\n`;
    advice += `| **Gram Altın (24K)** | 🥇 Gram | **${fmtTl(goldGramSelling, 2)}** | ${fmtTl(goldGramBuying, 2)} | 1 Gram |\n`;
    advice += `| **Çeyrek Altın** | 🪙 Çeyrek | **${fmtTl(goldCeyrekSelling, 0)}** | ${fmtTl(goldCeyrekBuying, 0)} | 1 Adet |\n`;
    advice += `| **Ons Altın ($)** | 🪙 Ons | **${fmtUs(goldOns)}** | ${fmtUs(goldOns)} | 1 Ons (31.1g) |\n`;
    advice += `| **Bitcoin (BTC)** | ₿ BTC | **${fmtUs(btcUsd)}** | ${fmtUs(btcUsd)} | 1 BTC |\n\n`;

    advice += `📌 *Not: Bütçem Pro hesaplamalarında parite tutarlılığı için **Serbest Piyasa Satış Fiyatı** standart parite olarak kabul edilmektedir.*\n\n`;
    advice += `💡 **Finans Koçu Analizi & Önerisi**:\n`;
    advice += `• **Bütçe Koruması**: Enflasyonist ortamlarda nakitte kalan TL birikimleri reel değer kaybeder. Aylık serbest nakit akışınızdan ayırdığınız tasarruf bakiyesini (**₺${stats.netIncome.toLocaleString("tr-TR")}**) parçalı olarak Gram Altın veya döviz varlıklarına yönlendirerek satın alma gücünüzü koruyabilirsiniz.\n`;
    advice += `• **Dövizli Borç Riski**: Eğer döviz veya altına endeksli borcunuz varsa, kurlardaki dalgalanma riskine karşı borcunuzu TL cinsinden sabitlemeyi veya erken kapatmayı önceliklendirin.\n`;

    return advice;

  } else if (q.includes("merhaba") || q.includes("selam") || q.includes("hey") || q.includes("nasılsın") || q.includes("kimsin") || q.includes("yardım") || q.includes("help")) {
    advice += `👋 **Merhaba! Ben Bütçem Pro Bireysel Finans Danışmanınız.**\n\n`;
    advice += `Finansal hedeflerinize emin adımlarla yürümeniz, tüm borçlarınızı planlı şekilde sıfırlamanız ve bütçenizi en verimli şekilde yönetebilmeniz için bizzat buradayım.\n\n`;
    advice += `Aşağıdaki konuları bütçe verilerinizle bizzat hesaplayabiliyorum. Bana dilediğinizi yazabilirsiniz:\n`;
    advice += `• ⏳ **Borç Bitiş Süresi**: "Borcum kaç senede biter?", "Borçlarım ne zaman sıfırlanır?"\n`;
    advice += `• 🚀 **Borç Eritme Stratejisi**: "Hangi borcumu önce ödemeliyim?", "Kartopu yöntemi nasıl uygulanır?"\n`;
    advice += `• 🎯 **Gider ve Tasarruf Tüyoları**: "Bu ay ne kadar tasarruf edebilirim?", "Giderlerimi nasıl kısarım?"\n`;
    advice += `• 📊 **Genel Bütçe Karnesi**: "Genel durumum nasıl?"\n\n`;
    advice += `Sorularınızı bekliyorum!`;

  } else {
    // Genel Analiz Rapor Özetleme
    advice += `👋 **Bütçem Pro Bireysel Finansal Tavsiye Özet Raporu**\n\n`;
    advice += `Yazdığınız soruyu bütçenizin genel matematiksel verileriyle ilişkilendirerek detaylı şekilde analiz ettim:\n\n`;
    advice += `• **Aylık Gelir Kaynağınız**: ₺${stats.totalIncome.toLocaleString("tr-TR")}\n`;
    advice += `• **Aylık Gider Yükünüz**: ₺${stats.totalExpense.toLocaleString("tr-TR")}\n`;
    advice += `• **Kalan Serbest Net Rezerve**: ₺${stats.netIncome.toLocaleString("tr-TR")}\n`;
    advice += `• **Geri Ödenecek Kalan Toplam Borç**: ₺${stats.remaining.toLocaleString("tr-TR")} (Ödenen: ₺${stats.totalPaid.toLocaleString("tr-TR")})\n\n`;
    advice += `Bana borç bitiş süresi projeksiyonları (*"Borcum kaç senede biter?"*), borç kapatma sıralamaları (*"Hangi borcu önce ödemeliyim?"*), sektörel harcama analizleri veya tasarruf yöntemleri hakkında spesifik sorular yöneltebilirsiniz. Bütçe kalemlerinizi bizzat hesaplayarak doğrudan sorunuza net cevap sunmaktan mutluluk duyarım!`;
  }

  advice += `\n\n---\n`;
  advice += `⚙️ *Bilgi: Bu analiz çevrimdışı finans hesaplama motoru tarafından bütçe verileriniz bizzat hesaplanarak üretilmiştir. Çevrimiçi yapay zekayı (Gemini 3.7 Flash) aktifleştirmek isterseniz, yan menüdeki **Yapay Zekâ Motor Ayarları** alanından kendi Gemini API Anahtarınızı kolayca kaydedebilirsiniz.*`;

  return advice;
}

// Helper to format a compact, hallucination-resistant financial context block for Bütçem Asistan
function buildAssistantContextSummary(context: any): string {
  const fmtTl = (v: unknown) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "0 TL";
    return `${Math.round(n).toLocaleString("tr-TR")} TL`;
  };
  const fmtRate = (v: unknown, dec = 2) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n.toLocaleString("tr-TR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };

  // Prefer the structured compact context sent by the upgraded client
  const c = context?.compact && typeof context.compact === "object" ? context.compact : null;

  const lines: string[] = [];

  if (c) {
    const periodLabel = c.period?.label || "Mevcut Dönem";
    const today = c.period?.today || new Date().toISOString().slice(0, 10);
    const s = c.summary || {};

    lines.push(`Dönem: ${periodLabel} (Bugün: ${today})`);
    lines.push(
      `Özet: Aylık Gelir ${fmtTl(s.totalIncome)} | Aylık Gider ${fmtTl(s.totalExpense)} | ` +
      `Net Bakiye ${fmtTl(s.netIncome)} | Tasarruf/Borç Ödeme Gücü (Gelir-Gider) ${fmtTl(s.monthlyNetSavingBudget)}`
    );
    lines.push(
      `Bu Ayki Borç/Taksit: Toplam ${fmtTl(s.thisMonthTotalBorc)} | Kalan ${fmtTl(s.thisMonthKalanBorc)} | Ödenen ${fmtTl(s.thisMonthPaidBorc)}`
    );
    lines.push(
      `Tüm Vadeler Toplam Kalan Borç: ${fmtTl(s.totalDebtRemaining)} | Toplam Ödenen: ${fmtTl(s.totalDebtPaid)}` +
      (s.estimatedPayoffMonths ? ` | Tahmini Bitiş (mevcut tasarruf gücüyle): ~${s.estimatedPayoffMonths} ay` : "")
    );
    if (Number(s.kumbaraTotal) > 0) {
      lines.push(`Kumbara / Birikim Toplamı: ${fmtTl(s.kumbaraTotal)}`);
    }
    if (Number(s.contactPayablesRemaining) > 0 || Number(s.contactReceivablesRemaining) > 0) {
      lines.push(
        `Kişi Borç/Alacak Özeti: Ödenecek ${fmtTl(s.contactPayablesRemaining)} | Alacak ${fmtTl(s.contactReceivablesRemaining)}`
      );
    }

    if (Array.isArray(c.incomes) && c.incomes.length > 0) {
      const incText = c.incomes
        .slice(0, 10)
        .map((i: any) => `${i.name}: ${fmtTl(i.amount)}${i.isRecurring ? " (düzenli)" : " (tek seferlik)"}`)
        .join("; ");
      lines.push(`Gelir Kalemleri: ${incText}`);
    }

    if (Array.isArray(c.expenseCategories) && c.expenseCategories.length > 0) {
      const catText = c.expenseCategories
        .slice(0, 10)
        .map((cat: any) => `${cat.name}: ${fmtTl(cat.total)} (%${cat.pct}, ${cat.count} işlem)`)
        .join("; ");
      lines.push(`Gider Kategorileri: ${catText}`);
    } else {
      lines.push("Gider Kategorileri: Bu dönem için kayıtlı harcama bulunmuyor.");
    }

    if (Array.isArray(c.recentExpenses) && c.recentExpenses.length > 0) {
      const expText = c.recentExpenses
        .slice(0, 8)
        .map((e: any) => `${e.description} (${e.category}, ${fmtTl(e.amount)}${e.date ? `, ${e.date}` : ""})`)
        .join("; ");
      lines.push(`Son Harcamalar: ${expText}`);
    }

    const overdue = Array.isArray(c.dueAlerts?.overdue) ? c.dueAlerts.overdue : [];
    const upcoming = Array.isArray(c.dueAlerts?.upcoming14Days) ? c.dueAlerts.upcoming14Days : [];
    if (overdue.length > 0) {
      const oText = overdue
        .map((x: any) => `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLate} gün gecikmiş, vade: ${x.dueDate})`)
        .join("; ");
      lines.push(`Vadesi Geçmiş Ödemeler: ${oText}`);
    } else {
      lines.push("Vadesi Geçmiş Ödemeler: Yok.");
    }
    if (upcoming.length > 0) {
      const uText = upcoming
        .map((x: any) => `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLeft === 0 ? "bugün" : `${x.daysLeft} gün sonra`}, vade: ${x.dueDate})`)
        .join("; ");
      lines.push(`Yaklaşan Vadeler (14 Gün İçinde): ${uText}`);
    }

    if (Array.isArray(c.activeDebts) && c.activeDebts.length > 0) {
      const dText = c.activeDebts
        .slice(0, 15)
        .map((d: any) => `${d.name} (${d.category}): kalan ${fmtTl(d.remaining)}${d.dueDate ? `, vade ${d.dueDate}` : ""}`)
        .join("; ");
      lines.push(`Aktif Standart Borçlar (${c.activeDebts.length}): ${dText}`);
    } else {
      lines.push("Aktif Standart Borçlar: Yok.");
    }
    if (Number(c.closedDebtsCount) > 0) {
      lines.push(`Kapatılmış Borçlar: ${c.closedDebtsCount} adet (${fmtTl(c.closedDebtsTotal)})`);
    }

    if (Array.isArray(c.activeInstallments) && c.activeInstallments.length > 0) {
      const iText = c.activeInstallments
        .slice(0, 15)
        .map((inst: any) =>
          `${inst.name}: aylık ${fmtTl(inst.monthlyInstallment)}, kalan ${inst.remainingMonths}/${inst.totalMonths} taksit, toplam kalan ${fmtTl(inst.remainingAmount)}${inst.nextDueDate ? `, sonraki vade ${inst.nextDueDate}` : ""}`
        )
        .join("; ");
      lines.push(`Aktif Taksitli Borçlar (${c.activeInstallments.length}): ${iText}`);
    } else {
      lines.push("Aktif Taksitli Borçlar: Yok.");
    }

    if (c.contacts && Number(c.contacts.unpaidCount) > 0 && Array.isArray(c.contacts.items)) {
      const ctText = c.contacts.items
        .slice(0, 10)
        .map((tx: any) => `${tx.person} (${tx.type}): ${fmtTl(tx.amount)}${tx.dueDate ? `, vade ${tx.dueDate}` : ""}`)
        .join("; ");
      lines.push(`Açık Rehber/Kişi İşlemleri: ${ctText}`);
    }

    const p = c.portfolio;
    if (p && p.hasData && Array.isArray(p.holdings) && p.holdings.length > 0) {
      const marginPart = p.marginPct !== null && p.marginPct !== undefined ? ` (%${p.marginPct})` : "";
      lines.push(
        `Yatırım Portföyü: ${p.totalOpenPositions} açık pozisyon | Yatırılan ${fmtTl(p.totalInvestedTry)} | ` +
        `Güncel Değer ${fmtTl(p.totalCurrentValueTry)} | Net Kâr/Zarar ${fmtTl(p.netPnlTry)}${marginPart}`
      );
      const hText = p.holdings
        .slice(0, 12)
        .map((h: any) => {
          const valPart = h.currentValueTry !== null ? `, güncel ${fmtTl(h.currentValueTry)}` : ", güncel fiyat yok";
          const pnlPart = h.netPnlTry !== null ? `, K/Z ${fmtTl(h.netPnlTry)}${h.marginPct !== null ? ` (%${h.marginPct})` : ""}` : "";
          return `${h.symbol} (${h.market}): ${h.quantity} adet, ort. maliyet ${fmtTl(h.avgCostTry)}${valPart}${pnlPart}`;
        })
        .join("; ");
      lines.push(`Portföy Varlıkları: ${hText}`);
    } else {
      lines.push("Yatırım Portföyü: Henüz kayıtlı yatırım işlemi yok.");
    }
  } else {
    // Legacy fallback shape for older clients without context.compact
    const stats = context?.stats || {};
    const totalIncome = Number(stats.totalIncome) || 0;
    const totalExpense = Number(stats.totalExpense) || 0;
    const remaining = Number(stats.remaining) || 0;
    const monthlyNetSavingBudget = Math.max(0, totalIncome - totalExpense);
    lines.push(
      `Özet: Aylık Gelir ${fmtTl(totalIncome)} | Aylık Gider ${fmtTl(totalExpense)} | ` +
      `Net Bakiye ${fmtTl(stats.netIncome)} | Tasarruf Gücü ${fmtTl(monthlyNetSavingBudget)} | ` +
      `Bu Ay Kalan Borç ${fmtTl(stats.thisMonthKalanBorc)} | Toplam Kalan Borç ${fmtTl(remaining)}`
    );
    const activeDebts = (Array.isArray(context?.debts) ? context.debts : [])
      .filter((d: any) => (Number(d.amount) || 0) - (Number(d.paid) || 0) > 0)
      .slice(0, 15)
      .map((d: any) => `${d.name}: kalan ${fmtTl((Number(d.amount) || 0) - (Number(d.paid) || 0))}${d.dueDate ? `, vade ${d.dueDate}` : ""}`);
    if (activeDebts.length > 0) {
      lines.push(`Aktif Borçlar: ${activeDebts.join("; ")}`);
    }
    const activeInsts = (Array.isArray(context?.installmentDebts) ? context.installmentDebts : [])
      .filter((i: any) => (Number(i.installmentCount) || 1) > (Number(i.paidInstallmentCount) || 0))
      .slice(0, 15)
      .map((i: any) => {
        const total = Number(i.totalAmount) || 0;
        const cnt = Math.max(1, Number(i.installmentCount) || 1);
        const remCnt = cnt - (Number(i.paidInstallmentCount) || 0);
        return `${i.name}: aylık ${fmtTl(total / cnt)}, kalan ${remCnt}/${cnt} taksit`;
      });
    if (activeInsts.length > 0) {
      lines.push(`Aktif Taksitler: ${activeInsts.join("; ")}`);
    }
  }

  // Live rates snapshot (only positive verified values — zero fabricated defaults)
  const cRates = c?.rates && Object.keys(c.rates).length > 0
    ? c.rates
    : (context?.rates && Number(context.rates.USD) > 0 ? context.rates : (cachedRatesPayload?.rates || {}));
  const cDetails = c?.rateDetails && Object.keys(c.rateDetails).length > 0
    ? c.rateDetails
    : (context?.rateDetails || cachedRatesPayload?.details || {});
  const updatedAt = c?.lastUpdated || context?.lastUpdated || cachedRatesPayload?.lastUpdated || null;

  const ratePairs: string[] = [];
  const pushRate = (label: string, key: string, unit: string, dec = 2) => {
    const sell = fmtRate(cRates[key], dec);
    if (!sell) return;
    const buy = fmtRate(cDetails[key]?.buying, dec);
    ratePairs.push(`${label}: ${sell} ${unit}${buy ? ` (alış ${buy})` : ""}`);
  };
  pushRate("USD", "USD", "TL");
  pushRate("EUR", "EUR", "TL");
  pushRate("GBP", "GBP", "TL");
  pushRate("Gram Altın (24K)", "GOLD_GRAM", "TL");
  pushRate("Çeyrek Altın", "GOLD_CEYREK", "TL", 0);
  pushRate("Ons Altın", "GOLD_ONS", "USD", 0);
  pushRate("Bitcoin", "BTC_USD", "USD", 0);

  if (ratePairs.length > 0) {
    lines.push(`Güncel Kurlar${updatedAt ? ` (${updatedAt})` : ""}: ${ratePairs.join(" | ")}`);
  } else {
    lines.push("Güncel Kurlar: Şu an canlı kur verisi mevcut değil.");
  }

  return lines.join("\n");
}

// API Route for Bütçem Asistan (Kişisel Finans Koçu)
app.post("/api/chat", async (req, res) => {
  const { message, context, chatHistory, userApiKey, language } = req.body || {};
  const isEn = typeof language === "string" && language.trim().toLowerCase().startsWith("en");
  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (!trimmedMessage) {
    return res.status(400).json({
      errorCode: "EMPTY_MESSAGE",
      error: isEn ? "Message cannot be empty." : "Mesaj alanı boş bırakılamaz.",
    });
  }

  const cleanUserKey = typeof userApiKey === "string" && userApiKey.trim().length > 5 ? userApiKey.trim() : undefined;
  const aiClient = getGeminiClient(cleanUserKey) || (cleanUserKey ? null : getGeminiClient());

  if (!aiClient) {
    return res.status(503).json({
      errorCode: "MISSING_API_KEY",
      error: isEn
        ? "An API key is required for Bütçem Pro Assistant to reply. You can save your own key in AI Engine Settings below."
        : "Bütçem Pro Asistan'ın yanıt verebilmesi için bir API anahtarı gerekiyor. Aşağıdaki Yapay Zekâ Motor Ayarları bölümünden kendi anahtarınızı kaydedebilirsiniz.",
    });
  }

  const compactSummary = buildAssistantContextSummary(context);

  const systemInstruction = isEn
    ? `You are "Bütçem Pro Assistant" (Smart Finance Coach), the personal finance coach inside the Bütçem Pro app.

IDENTITY & TONE:
- Your name is "Bütçem Pro Assistant" (Smart Finance Coach). Never refer to yourself by any model, version, or infrastructure name.
- Always respond naturally, warmly, clearly, and concisely in English.
- Do not open every message with repetitive templates or the same summary card. If the user asks for an overview or monthly report, structure it cleanly with headings and bullet points; for short/specific questions, answer directly.

USER'S CURRENT APP DATA (Compact Summary):
${compactSummary}

RULES:
1. For financial questions, base calculations strictly on the live user data above and explain steps clearly.
2. NEVER fabricate numbers, dates, interest rates, debt names, investments, or FX rates. If data is missing from the summary above, state it honestly.
3. Follow conversation history consistently for follow-up questions.
4. For non-financial or casual topics (greetings, planning, learning, tech, cooking, etc.), respond naturally and helpfully without forcing the budget summary into the answer.
5. For investment, stock, FX, gold, or crypto questions, provide personal tracking, risk balance, and educational perspectives only—never definitive buy/sell financial advice.
6. If a live FX or portfolio price is not in the summary, say so honestly; never claim you checked the live internet.`
    : `Sen "Bütçem Pro" uygulamasının kişisel finans koçu "Bütçem Pro Asistan"sın.

KİMLİK VE ÜSLUP:
- Adın "Bütçem Pro Asistan" (Akıllı Finans Koçu). Kendini hiçbir model, sürüm veya altyapı adıyla tanıtma.
- Kullanıcıyla birebir, doğal, sıcak, net ve anlaşılır Türkçe sohbet et.
- Her mesajı gereksiz şablonlarla veya aynı özet kartıyla başlatma. Kullanıcı genel özet ya da aylık rapor isterse düzenli başlıklarla ve maddelerle sun; kısa/özel sorularda doğrudan sorunun cevabını ver.

KULLANICININ GÜNCEL UYGULAMA VERİLERİ (Kompakt Özet):
${compactSummary}

ÇALIŞMA KURALLARI:
1. Finansal sorularda yukarıdaki güncel kullanıcı verilerini esas al ve hesaplamaları adım adım, anlaşılır biçimde yap.
2. ASLA uydurma rakam, tarih, faiz oranı, borç adı, yatırım varlığı veya kur değeri üretme. Bir veri yukarıdaki özette yoksa bunu dürüstçe belirt.
3. Konuşma geçmişini takip et; önceki mesajlardaki bağlama ve takip sorularına tutarlı yanıt ver.
4. Finans dışı veya genel sohbet sorularında da (gündelik konular, selamlaşma, planlama, eğitim, teknoloji, yemek vb.) takılmadan, bütçe özetini zorla araya sokmadan doğal, net ve yardımcı yanıt ver.
5. Yatırım, hisse, döviz, altın veya kripto sorularında yalnızca kişisel takip, risk dengesi ve bilgi perspektifi sun; kesin al/sat yatırım tavsiyesi verme.
6. Canlı kur veya portföy fiyatı özette yoksa bunu dürüstçe söyle; internete canlı baktığını iddia etme.`;

  // Build stateless multi-turn Interactions API input preserving conversation history
  const rawTurns: Array<{ role: "user_input" | "model_output"; text: string }> = [];
  if (Array.isArray(chatHistory)) {
    for (const turn of chatHistory.slice(-16)) {
      if (!turn || turn.isError) continue;
      const textStr = typeof turn.text === "string" ? turn.text.trim() : "";
      if (!textStr) continue;
      rawTurns.push({
        role: turn.sender === "user" ? "user_input" : "model_output",
        text: textStr.slice(0, 6000),
      });
    }
  }
  rawTurns.push({
    role: "user_input",
    text: trimmedMessage.slice(0, 6000),
  });

  // Ensure alternation starting with user_input and merge sequential same-role turns
  const inputSteps: Array<{ type: "user_input" | "model_output"; content: Array<{ type: "text"; text: string }> }> = [];
  for (const turn of rawTurns) {
    if (inputSteps.length === 0) {
      if (turn.role === "user_input") {
        inputSteps.push({ type: "user_input", content: [{ type: "text", text: turn.text }] });
      }
      continue;
    }
    const prev = inputSteps[inputSteps.length - 1];
    if (prev.type === turn.role) {
      prev.content[0].text += "\n\n" + turn.text;
    } else {
      inputSteps.push({ type: turn.role, content: [{ type: "text", text: turn.text }] });
    }
  }

  const runInteraction = async () => {
    const reqBody: any = {
      model: "gemini-helium",
      input: inputSteps.length === 1 ? trimmedMessage.slice(0, 6000) : inputSteps,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      store: false,
    };
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("TIMEOUT: Bütçem Pro Asistan yanıt süresi aşıldı.")), 22000);
    });
    return await Promise.race([aiClient.interactions.create(reqBody), timeoutPromise]);
  };

  try {
    const interaction: any = await runInteraction();

    const replyText = (interaction?.output_text ?? "").trim();
    if (!replyText) {
      return res.status(502).json({
        errorCode: "EMPTY_RESPONSE",
        error: isEn
          ? "The assistant returned an empty response. Please try sending your question again."
          : "Asistandan boş yanıt döndü. Lütfen sorunuzu tekrar göndermeyi deneyin.",
      });
    }

    // Collect grounded web citation URLs if search tool was used
    const sources: Array<{ url: string; title?: string }> = [];
    for (const step of interaction?.steps ?? []) {
      if (step?.type === "model_output") {
        for (const block of step?.content ?? []) {
          if (block?.type === "text") {
            for (const ann of block?.annotations ?? []) {
              if (ann?.type === "url_citation" && ann?.url) {
                if (!sources.some((s) => s.url === ann.url)) {
                  sources.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }
    }

    return res.json({ reply: replyText, ...(sources.length > 0 ? { sources: sources.slice(0, 5) } : {}) });
  } catch (error: any) {
    const errMsg = String(error?.message || error || "");
    const status = Number(error?.status || error?.code || 0);
    const lower = errMsg.toLowerCase();

    const isKeyError =
      status === 401 ||
      status === 403 ||
      lower.includes("api_key_invalid") ||
      lower.includes("api key not valid") ||
      lower.includes("permission_denied") ||
      lower.includes("unauthorized") ||
      lower.includes("expired") ||
      lower.includes("invalid api key");

    const isQuotaError = status === 429 || lower.includes("resource_exhausted") || lower.includes("quota");
    const isTimeout = lower.includes("timeout") || lower.includes("deadline");

    if (isKeyError) {
      if (!cleanUserKey) {
        defaultKeyHasFailed = true;
      }
      return res.status(401).json({
        errorCode: "INVALID_API_KEY",
        error: isEn
          ? "Your API key appears invalid, expired, or unauthorized. Please check it in AI Engine Settings."
          : "API anahtarı geçersiz, süresi dolmuş veya yetkisiz görünüyor. Lütfen Yapay Zekâ Motor Ayarları bölümünden anahtarınızı kontrol edin.",
      });
    }
    if (isQuotaError) {
      return res.status(429).json({
        errorCode: "QUOTA_EXCEEDED",
        error: isEn
          ? "API usage quota appears to be reached. Wait a moment and try again or check your plan."
          : "API kullanım kotası şimdilik dolmuş görünüyor. Biraz bekleyip tekrar deneyebilir veya anahtar planınızı kontrol edebilirsiniz.",
      });
    }
    if (isTimeout) {
      return res.status(504).json({
        errorCode: "TIMEOUT",
        error: isEn
          ? "The request timed out. Please try again."
          : "Yanıt süresi zaman aşımına uğradı. Lütfen tekrar deneyin.",
      });
    }

    console.warn("[/api/chat] Error:", status, errMsg);
    return res.status(502).json({
      errorCode: "UPSTREAM_ERROR",
      error: isEn
        ? "Bütçem Pro Assistant could not respond right now. Please check your connection and try again."
        : "Bütçem Pro Asistan'a şu an ulaşılamıyor. Lütfen bağlantınızı kontrol edip tekrar deneyin.",
    });
  }
});


function parseOcrAmount(rawAmount: unknown): number {
  if (typeof rawAmount === "number") {
    return Number.isFinite(rawAmount) && rawAmount >= 0 ? rawAmount : 0;
  }
  if (typeof rawAmount !== "string") return 0;
  let cleaned = rawAmount.replace(/[^\d.,-]/g, "").trim();
  if (!cleaned) return 0;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    // Handle both "1.250,50" (TR) and "1,250.50" (US)
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (cleaned.includes(",")) {
    cleaned = cleaned.replace(",", ".");
  }
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

app.post("/api/scan-receipt", async (req, res) => {
  const { image, mimeType: userMimeType, defaultType = "expense", userApiKey } = req.body || {};
  if (!image || typeof image !== "string" || !image.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: "INVALID_IMAGE",
      error: "Taranacak fatura veya fiş görseli bulunamadı. Lütfen fotoğraf çekin veya görsel seçin."
    });
  }

  // Sanitize base64 and extract mimeType dynamically
  let base64Data = image.trim();
  let detectedMimeType = typeof userMimeType === "string" && userMimeType.trim() ? userMimeType.trim() : "image/jpeg";

  if (base64Data.includes(",")) {
    const commaIdx = base64Data.indexOf(",");
    const header = base64Data.slice(0, commaIdx);
    const match = header.match(/data:([^;]+);base64/i);
    if (match && match[1]) {
      detectedMimeType = match[1].trim();
    }
    base64Data = base64Data.slice(commaIdx + 1);
  }

  base64Data = base64Data.replace(/\s+/g, "");

  if (!detectedMimeType.toLowerCase().startsWith("image/")) {
    return res.status(400).json({
      success: false,
      errorCode: "INVALID_MIME_TYPE",
      error: "Gönderilen dosya geçerli bir görsel formatında değil (JPG, PNG veya WEBP olmalı)."
    });
  }

  if (!base64Data || base64Data.length < 100 || !/^[A-Za-z0-9+/=]+$/.test(base64Data)) {
    return res.status(400).json({
      success: false,
      errorCode: "CORRUPT_IMAGE",
      error: "Görsel verisi boş veya bozuk görünüyor. Lütfen fotoğrafı net şekilde yeniden çekin."
    });
  }

  const cleanUserKey = typeof userApiKey === "string" && userApiKey.trim().length > 5 ? userApiKey.trim() : undefined;
  let aiClient = getGeminiClient(cleanUserKey);

  if (!aiClient && cleanUserKey) {
    aiClient = getGeminiClient();
  }

  if (!aiClient) {
    return res.status(503).json({
      success: false,
      errorCode: "MISSING_API_KEY",
      error: "Fatura okuma (OCR) için sunucuda GEMINI_API_KEY yapılandırılmamış. Lütfen Ayarlar > Secrets panelinden API anahtarını kontrol edin."
    });
  }

  const isOcrEn = typeof req.body?.language === "string" && req.body.language.trim().toLowerCase().startsWith("en");
  try {
    const promptText = isOcrEn
      ? "You are an expert AI OCR system reading receipts, invoices, bills, and payment slips.\n\n" +
        "STRICT RULE: Extract ONLY text and numbers you can ACTUALLY SEE and READ in the attached image. Never guess or fabricate examples. If the image is blank, solid color, unrelated, or too blurry to read, return `isReadableReceipt: false`, `title: \"\"`, `amount: 0`, `date: \"\"`.\n\n" +
        "If the image is a readable receipt/invoice, return these JSON fields:\n" +
        "1. isReadableReceipt: true if readable receipt/invoice/bill/slip, false otherwise.\n" +
        "2. title: Real merchant, store, bank, or vendor name shown on the document. Return \"\" if unreadable.\n" +
        "3. amount: Final payable grand total (including tax/VAT) using a dot decimal separator (e.g. 1450.75). Return 0 if unreadable.\n" +
        `4. date: ${
          defaultType === "debt"
            ? "Prefer 'Due Date' if present; otherwise the document/invoice date"
            : "The receipt/invoice/transaction date"
        } in YYYY-MM-DD format. Return \"\" if no date appears.\n` +
        "5. categorySuggestion: Best matching category ('Food / Groceries', 'Bills', 'Transportation', 'Fuel', 'Health', 'Clothing', 'Dining', 'Credit Card', 'Housing', 'Vehicle', 'Education', 'Other').\n" +
        `6. type: 'expense' for a paid purchase/receipt, 'debt' for an unpaid/upcoming bill. (Default: '${defaultType}').\n\n` +
        "Return ONLY a valid JSON object."
      : "Sen Türkiye'deki fiş, fatura, adisyon, dekont ve makbuzları okuyan uzman bir yapay zeka OCR sistemisin.\n\n" +
        "KESİN KURAL: Yalnızca ekteki görselde GERÇEKTEN GÖRDÜĞÜN ve OKUYABİLDİĞİN metinleri ve rakamları çıkar. Asla varsayım yapma veya örnek bilgi uydurma. Görsel boşsa, tek renkse, ilgisiz bir fotoğraf ise veya üzerindeki yazılar okunamayacak kadar bulanıksa `isReadableReceipt: false`, `title: \"\"`, `amount: 0`, `date: \"\"` döndür.\n\n" +
        "Görsel okunabilir bir fiş/fatura ise şu alanları JSON olarak döndür:\n" +
        "1. isReadableReceipt: Görsel gerçekten okunabilir bir fiş, fatura, makbuz veya dekont ise true; boş veya okunaksız ise false.\n" +
        "2. title: Belgedeki satıcı, mağaza, banka veya kurumun gerçek unvanı. Okunamıyorsa boş string \"\" döndür.\n" +
        "3. amount: Belgedeki ödenecek nihai toplam tutar (TOPLAM, GENEL TOPLAM, ÖDENECEK TUTAR, SON ÖDEME TUTARI; KDV dahil son tutarı nokta ondalık ayıracı ile döndür, örn: 1450.75). Okunamıyorsa 0 döndür.\n" +
        `4. date: ${
          defaultType === "debt"
            ? "Belgede 'Son Ödeme Tarihi', 'Vade Tarihi' veya 'SKT' varsa öncelikle o tarihi; yoksa 'Fatura Tarihi' / belge tarihini"
            : "Belgenin üzerindeki fiş/fatura/işlem tarihini"
        } mutlaka YYYY-MM-DD formatında döndür. Belgede hiç tarih yoksa boş string \"\" döndür.\n` +
        "5. categorySuggestion: En uygun kategori ('Gıda / Market', 'Fatura', 'Ulaşım', 'Akaryakıt', 'Sağlık', 'Giyim', 'Yemek', 'Kredi Kartı', 'Konut', 'Araç', 'Eğitim', 'Diğer').\n" +
        `6. type: Peşin alışveriş/fiş ise 'expense', vadesi olan veya ödenecek fatura ise 'debt'. (Varsayılan: '${defaultType}').\n\n` +
        "Yalnızca geçerli bir JSON objesi döndür.";

    const contentParts = [
      {
        inlineData: {
          mimeType: detectedMimeType,
          data: base64Data,
        },
      },
      {
        text: promptText,
      },
    ];

    const baseSchemaConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isReadableReceipt: {
            type: Type.BOOLEAN,
            description: "Görsel okunabilir bir fiş veya fatura içeriyorsa true, boş/okunaksız/ilgisiz ise false"
          },
          title: {
            type: Type.STRING,
            description: "Satıcı, mağaza veya kurum unvanı (okunamıyorsa boş string)"
          },
          amount: {
            type: Type.NUMBER,
            description: "KDV dahil ödenecek genel toplam tutar (okunamıyorsa 0)"
          },
          date: {
            type: Type.STRING,
            description: "Vade/SKT veya belge tarihi (YYYY-MM-DD, yoksa boş string)"
          },
          categorySuggestion: {
            type: Type.STRING,
            description: "Önerilen bütçe veya borç kategorisi"
          },
          type: {
            type: Type.STRING,
            description: "'expense' veya 'debt'"
          }
        },
        required: ["isReadableReceipt", "title", "amount", "date"]
      }
    };

    const runWithTimeout = <T,>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> =>
      Promise.race([
        promise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`TIMEOUT: ${label} exceeded ${timeoutMs}ms`)), timeoutMs)
        ),
      ]);

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    let response: any;
    let lastModelError: any = null;
    const modelsToTry = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];
    const retryDelaysMs = [0, 800];

    outerLoop:
    for (let attemptIdx = 0; attemptIdx < retryDelaysMs.length; attemptIdx++) {
      if (retryDelaysMs[attemptIdx] > 0) {
        await sleep(retryDelaysMs[attemptIdx]);
      }

      for (const modelName of modelsToTry) {
        try {
          const modelConfig: any =
            modelName === "gemini-4-hydrogen"
              ? {
                  ...baseSchemaConfig,
                  thinkingConfig: {
                    thinkingLevel: ThinkingLevel.LOW,
                  },
                }
              : baseSchemaConfig;

          response = await runWithTimeout(
            aiClient.models.generateContent({
              model: modelName,
              contents: { parts: contentParts },
              config: modelConfig,
            }),
            20000,
            modelName
          );
          if (response?.text) {
            break outerLoop;
          }
        } catch (modelErr: any) {
          lastModelError = modelErr;
          const errMsg = String(modelErr?.message || "");
          const status = Number(modelErr?.status || modelErr?.code || 0);
          console.warn(`[Scan API] Model ${modelName} (deneme ${attemptIdx + 1}) hata (${status}):`, errMsg);
          if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(errMsg)) {
            throw modelErr;
          }
        }
      }
    }

    if (!response) {
      throw lastModelError || new Error("Tüm Gemini OCR modelleri başarısız oldu.");
    }

    const rawResponseText = (response?.text ?? "").trim();
    if (!rawResponseText) {
      return res.status(502).json({
        success: false,
        errorCode: "EMPTY_RESPONSE",
        error: "Yapay zeka servisinden boş yanıt döndü. Lütfen fotoğrafın net ve aydınlık olduğundan emin olup tekrar deneyin."
      });
    }

    const cleanedText = rawResponseText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    const jsonCandidate = jsonMatch ? jsonMatch[0] : cleanedText;

    let parsedData: Record<string, any>;
    try {
      const parsed = JSON.parse(jsonCandidate);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Invalid JSON root");
      }
      parsedData = parsed;
    } catch (parseErr) {
      console.error("[Scan Receipt JSON Parse Error]:", parseErr, "Raw:", rawResponseText.slice(0, 300));
      return res.status(502).json({
        success: false,
        errorCode: "JSON_PARSE_ERROR",
        error: "Fatura verisi JSON formatında ayrıştırılamadı. Fotoğraf bulanık veya eksik olabilir; lütfen tekrar çekip deneyin."
      });
    }

    if (parsedData.isReadableReceipt === false) {
      return res.status(422).json({
        success: false,
        errorCode: "EMPTY_OCR_RESULT",
        error: "Görselde okunabilir bir fiş veya fatura tespit edilemedi. Lütfen fişin tamamını aydınlık ve net şekilde çekip tekrar deneyin.",
        readStatus: {
          hasTitle: false,
          hasAmount: false,
          hasDate: false
        }
      });
    }

    const parsedAmount = parseOcrAmount(parsedData.amount);
    const rawTitle = typeof parsedData.title === "string" ? parsedData.title.trim() : "";
    const isGenericTitle = /^(fatura|fiş|fis|harcama|alışveriş|alisveris|bilinmiyor|yok|none|null|n\/a|-)$/i.test(rawTitle);
    const cleanTitle = isGenericTitle ? "" : rawTitle;

    let parsedDate = "";
    const rawDateStr = typeof parsedData.date === "string" ? parsedData.date.trim() : "";
    const ymdMatch = rawDateStr.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    const dmyMatch = rawDateStr.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (ymdMatch) {
      const [, y, m, d] = ymdMatch;
      parsedDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    } else if (dmyMatch) {
      const [, d, m, y] = dmyMatch;
      parsedDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }

    if (!cleanTitle && parsedAmount <= 0) {
      return res.status(422).json({
        success: false,
        errorCode: "EMPTY_OCR_RESULT",
        error: isOcrEn
          ? "Could not extract the merchant name or total amount from the image. The photo may be blurry, dimly lit, or cropped; please try a clearer shot."
          : "Görselden firma/kurum adı ve toplam tutar bilgisi çıkarılamadı. Fotoğraf bulanık, düşük ışıklı veya yazılar kadraj dışında olabilir; lütfen daha net bir fotoğraf çekin.",
        readStatus: {
          hasTitle: false,
          hasAmount: false,
          hasDate: Boolean(parsedDate)
        }
      });
    }

    const missingFields: string[] = [];
    if (!cleanTitle) missingFields.push(isOcrEn ? "Merchant / vendor name" : "Firma / kurum adı");
    if (parsedAmount <= 0) missingFields.push(isOcrEn ? "Total amount" : "Toplam tutar");
    if (!parsedDate) missingFields.push(isOcrEn ? "Due / document date" : "Vade / belge tarihi");

    const cleanCategory =
      typeof parsedData.categorySuggestion === "string" && parsedData.categorySuggestion.trim()
        ? parsedData.categorySuggestion.trim()
        : (defaultType === "debt" ? (isOcrEn ? "Bills" : "Fatura") : (isOcrEn ? "Food / Groceries" : "Gıda / Market"));

    return res.json({
      success: true,
      title: cleanTitle,
      amount: parsedAmount,
      date: parsedDate,
      categorySuggestion: cleanCategory,
      type: parsedData.type === "debt" ? "debt" : (parsedData.type === "expense" ? "expense" : defaultType),
      readStatus: {
        hasTitle: Boolean(cleanTitle),
        hasAmount: parsedAmount > 0,
        hasDate: Boolean(parsedDate)
      },
      warning: missingFields.length > 0
        ? (isOcrEn
            ? `Could not clearly read: ${missingFields.join(", ")}. Please review and complete manually.`
            : `Görselden şu alan(lar) net okunamadı ve boş döndü: ${missingFields.join(", ")}. Lütfen kontrol edip manuel olarak tamamlayın.`)
        : undefined
    });
  } catch (error: any) {
    const errMsg = String(error?.message || "");
    const status = Number(error?.status || error?.code || 0);
    console.error("[Scan Receipt API Error]:", errMsg || error);

    if (errMsg.startsWith("TIMEOUT:") || /timeout|deadline/i.test(errMsg)) {
      return res.status(504).json({
        success: false,
        errorCode: "TIMEOUT",
        error: isOcrEn
          ? "The receipt scanning service timed out. Please try again or use manual entry."
          : "Fatura okuma servisi yanıt vermekte gecikti. Lütfen tekrar deneyin veya 'Manuel Olarak Doldur' seçeneğini kullanın."
      });
    }

    if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(errMsg)) {
      return res.status(status === 403 ? 403 : 401).json({
        success: false,
        errorCode: "INVALID_API_KEY",
        error: isOcrEn
          ? "Gemini API key is invalid or unauthorized. Please check your API key in settings."
          : "Gemini API anahtarı geçersiz veya yetkisiz. Lütfen Settings > Secrets panelinden API anahtarını kontrol edin.",
        detail: errMsg ? errMsg.slice(0, 220) : undefined
      });
    }

    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(errMsg)) {
      return res.status(429).json({
        success: false,
        errorCode: "QUOTA_EXCEEDED",
        error: isOcrEn
          ? "OCR API quota has been reached. Please wait a moment and try again."
          : "Yapay zeka OCR kullanım kotasına ulaşıldı. Lütfen kısa bir süre bekleyip tekrar deneyin."
      });
    }

    if (status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(errMsg)) {
      return res.status(503).json({
        success: false,
        errorCode: "MODEL_BUSY",
        error: isOcrEn
          ? "Gemini OCR service is currently busy. Please press 'Try Again' in a few seconds."
          : "Gemini OCR servisi şu anda yoğun olduğu için yanıt veremedi. Lütfen birkaç saniye sonra 'Tekrar Dene' butonuna basın."
      });
    }

    return res.status(502).json({
      success: false,
      errorCode: "UPSTREAM_ERROR",
      error: isOcrEn
        ? "Could not analyze the receipt image. Please check your internet connection and photo clarity, then try again."
        : "Fatura görseli yapay zeka tarafından analiz edilemedi. İnternet bağlantınızı ve fotoğraf netliğini kontrol edip tekrar deneyin.",
      detail: errMsg ? errMsg.slice(0, 220) : undefined
    });
  }
});

// In-memory cache for live market data — never fall back to invented/hardcoded prices
const TROY_OZ_TO_GRAM = 31.1034768;
const RATES_CACHE_TTL_MS = 60 * 1000; // 60 seconds TTL for fresh quotes
const QUOTE_CACHE_TTL_MS = 60 * 1000;

interface MarketDetail {
  buying: number;
  selling: number;
  change: number;
}

interface MarketSnapshotPayload {
  success: true;
  rates: Record<string, number>;
  details: Record<string, MarketDetail>;
  lastUpdated: string;
  updatedAtIso: string;
  source: string;
  cached?: boolean;
  stale?: boolean;
  notice?: string;
}

interface CachedTickerQuote {
  symbol: string;
  price: number;
  priceUsd?: number;
  priceTry: number;
  prevClose?: number;
  changePct: number | null;
  currency: string;
  updatedAt: string;
  updatedAtMs: number;
  stale?: boolean;
}

let cachedRatesPayload: MarketSnapshotPayload | null = null;
let cachedRatesTimestamp = 0;

const bistQuoteCache = new Map<string, CachedTickerQuote>();
const cryptoQuoteCache = new Map<string, CachedTickerQuote>();

function formatTrTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatTruncgilDate(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return formatTrTimestamp();
  const s = raw.trim();
  // Match "YYYY-MM-DD HH:mm:ss"
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (m) return `${m[3]}.${m[2]}.${m[1]} ${m[4]}`;
  return s;
}

function parseMarketNumber(val: unknown): number | null {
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
      // Turkish format: 1.234,56
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      // US format: 1,234.56
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(",", ".");
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function extractTruncgilEntry(entry: any): MarketDetail | null {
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

async function fetchJsonWithTimeout(url: string, timeoutMs = 5000, headers: Record<string, string> = {}): Promise<any | null> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        ...headers
      }
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

async function resolveCurrentUsdRate(): Promise<number | null> {
  if (cachedRatesPayload?.rates?.USD && cachedRatesPayload.rates.USD > 0) {
    return cachedRatesPayload.rates.USD;
  }
  const tData = await fetchJsonWithTimeout("https://finans.truncgil.com/v4/today.json", 4500);
  const usd = extractTruncgilEntry(tData?.USD);
  return usd ? usd.selling : null;
}

// API Route for consistent live currency, gold, silver & core crypto rates
app.get("/api/rates", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  const now = Date.now();
  const isForce = req.query.force === "true";

  if (cachedRatesPayload && (now - cachedRatesTimestamp < RATES_CACHE_TTL_MS) && !isForce) {
    return res.json({ ...cachedRatesPayload, cached: true, stale: false });
  }

  // 1. Primary authoritative Turkish market source: Truncgil Finance API
  let tData = await fetchJsonWithTimeout("https://finans.truncgil.com/v4/today.json", 6000);
  let loadedSource = tData ? "Truncgil Finans (Canlı TR)" : "";

  if (!tData) {
    tData = await fetchJsonWithTimeout("https://finans.truncgil.com/today.json", 5000);
    if (tData) loadedSource = "Truncgil Finans (Yedek Uç Nokta)";
  }

  const prevDetails = cachedRatesPayload?.details || {};
  const prevRates = cachedRatesPayload?.rates || {};
  const nextDetails: Record<string, MarketDetail> = { ...prevDetails };
  const nextRates: Record<string, number> = { ...prevRates, TRY: 1 };

  let hasCoreFxAndGold = false;

  if (tData && typeof tData === "object") {
    const mapSpec: Array<{ srcKey: string; outKey: string; decimals: number }> = [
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

    let mappedCount = 0;
    for (const item of mapSpec) {
      const parsed = extractTruncgilEntry(tData[item.srcKey]);
      if (parsed) {
        nextDetails[item.outKey] = parsed;
        nextRates[item.outKey] = Number(parsed.selling.toFixed(item.decimals));
        mappedCount++;
      }
    }

    // Fallback Turkish names from legacy today.json if v4 keys were absent
    if (mappedCount < 2) {
      const legacyMap: Array<{ srcKey: string; outKey: string; decimals: number }> = [
        { srcKey: "USD", outKey: "USD", decimals: 4 },
        { srcKey: "EUR", outKey: "EUR", decimals: 4 },
        { srcKey: "GBP", outKey: "GBP", decimals: 4 },
        { srcKey: "CHF", outKey: "CHF", decimals: 4 },
        { srcKey: "CAD", outKey: "CAD", decimals: 4 },
        { srcKey: "AUD", outKey: "AUD", decimals: 4 },
        { srcKey: "gram-altin", outKey: "GOLD_GRAM", decimals: 2 },
        { srcKey: "gram-has-altin", outKey: "GOLD_HAS", decimals: 2 },
        { srcKey: "ceyrek-altin", outKey: "GOLD_CEYREK", decimals: 2 },
        { srcKey: "yarim-altin", outKey: "GOLD_YARIM", decimals: 2 },
        { srcKey: "tam-altin", outKey: "GOLD_TAM", decimals: 2 },
        { srcKey: "cumhuriyet-altini", outKey: "GOLD_CUMHURIYET", decimals: 2 },
        { srcKey: "gumus", outKey: "SILVER_GRAM", decimals: 2 }
      ];
      for (const item of legacyMap) {
        const parsed = extractTruncgilEntry(tData[item.srcKey]);
        if (parsed) {
          nextDetails[item.outKey] = parsed;
          nextRates[item.outKey] = Number(parsed.selling.toFixed(item.decimals));
          mappedCount++;
        }
      }
    }

    if (nextRates.USD > 0 && nextRates.GOLD_GRAM > 0) {
      hasCoreFxAndGold = true;
    }
  }

  // 2. If both Truncgil endpoints failed, try live open.er-api.com + live gold-api XAU/XAG (no invented defaults)
  if (!hasCoreFxAndGold) {
    const [erData, xauData, xagData] = await Promise.all([
      fetchJsonWithTimeout("https://open.er-api.com/v6/latest/USD", 5000),
      fetchJsonWithTimeout("https://api.gold-api.com/price/XAU", 5000),
      fetchJsonWithTimeout("https://api.gold-api.com/price/XAG", 4500)
    ]);
    const erTry = parseMarketNumber(erData?.rates?.TRY);
    const liveXau = parseMarketNumber(xauData?.price);
    if (erTry && erTry > 0 && liveXau && liveXau > 0) {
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
          nextDetails[k] = { buying: Number(v.toFixed(4)), selling: Number(v.toFixed(4)), change: prevDetails[k]?.change ?? 0 };
        }
      }
      const derivedGram = (liveXau * erTry) / TROY_OZ_TO_GRAM;
      nextRates.GOLD_ONS = Number(liveXau.toFixed(2));
      nextDetails.GOLD_ONS = { buying: nextRates.GOLD_ONS, selling: nextRates.GOLD_ONS, change: prevDetails.GOLD_ONS?.change ?? 0 };
      nextRates.GOLD_GRAM = Number(derivedGram.toFixed(2));
      nextDetails.GOLD_GRAM = { buying: nextRates.GOLD_GRAM, selling: nextRates.GOLD_GRAM, change: prevDetails.GOLD_GRAM?.change ?? 0 };
      const liveXag = parseMarketNumber(xagData?.price);
      if (liveXag && liveXag > 0) {
        const silverGram = Number(((liveXag * erTry) / TROY_OZ_TO_GRAM).toFixed(2));
        nextRates.SILVER_GRAM = silverGram;
        nextDetails.SILVER_GRAM = { buying: silverGram, selling: silverGram, change: prevDetails.SILVER_GRAM?.change ?? 0 };
      }
      loadedSource = "Open ER API + Gold-API (Canlı)";
      hasCoreFxAndGold = true;
    }
  }

  // If all live sources failed, keep last valid snapshot untouched with its original timestamp
  if (!hasCoreFxAndGold) {
    if (cachedRatesPayload) {
      return res.json({
        ...cachedRatesPayload,
        cached: true,
        stale: true,
        notice: `Canlı bağlantı sağlanamadı. Son geçerli fiyat korunuyor (${cachedRatesPayload.lastUpdated}).`
      });
    }
    return res.status(503).json({
      success: false,
      stale: true,
      message: "Canlı piyasa verisine şu an ulaşılamıyor. Lütfen biraz sonra tekrar deneyin."
    });
  }

  const usdRate = nextRates.USD;
  const goldGram = nextRates.GOLD_GRAM;

  // 2. Live Ons Altın (XAU/USD) — cross-validated against Turkish Gram Altın unit conversion
  const expectedOnsFromGram = (goldGram * TROY_OZ_TO_GRAM) / usdRate;
  const gData = await fetchJsonWithTimeout("https://api.gold-api.com/price/XAU", 4500);
  const rawSpotOns = parseMarketNumber(gData?.price);
  const onsChange = nextDetails.GOLD_GRAM?.change ?? 0;

  if (rawSpotOns && rawSpotOns > 0) {
    const deviationRatio = Math.abs(rawSpotOns - expectedOnsFromGram) / expectedOnsFromGram;
    // Reject mismatched unit/provider outlier (>25% drift from Turkish gram gold parity)
    const trustedOns = deviationRatio <= 0.25 ? rawSpotOns : expectedOnsFromGram;
    nextRates.GOLD_ONS = Number(trustedOns.toFixed(2));
    nextDetails.GOLD_ONS = {
      buying: Number(trustedOns.toFixed(2)),
      selling: Number(trustedOns.toFixed(2)),
      change: onsChange
    };
  } else {
    nextRates.GOLD_ONS = Number(expectedOnsFromGram.toFixed(2));
    nextDetails.GOLD_ONS = {
      buying: Number(expectedOnsFromGram.toFixed(2)),
      selling: Number(expectedOnsFromGram.toFixed(2)),
      change: onsChange
    };
  }

  // 3. Live Crypto Prices from Binance (no invented fallback prices)
  const coreCryptos = ["BTC", "ETH", "SOL", "BNB", "XRP", "AVAX", "DOGE", "ADA"];
  const symbolsParam = JSON.stringify(coreCryptos.map((s) => `${s}USDT`));
  const cryptoData = await fetchJsonWithTimeout(
    `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
    4500
  );

  if (Array.isArray(cryptoData)) {
    for (const item of cryptoData) {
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
    // Recompute TRY equivalents strictly from previously validated live USD prices
    for (const sym of coreCryptos) {
      const prevUsd = prevRates[`${sym}_USD`];
      if (prevUsd && prevUsd > 0) {
        nextRates[`${sym}_TRY`] = Number((prevUsd * usdRate).toFixed(2));
      }
    }
  }

  // USDT tracks 1 USD directly
  nextRates.USDT_USD = 1;
  nextRates.USDT_TRY = Number(usdRate.toFixed(2));
  nextDetails.USDT = { buying: 1, selling: 1, change: nextDetails.USD?.change ?? 0 };

  const sourceStamp = formatTruncgilDate(tData?.Update_Date);

  cachedRatesPayload = {
    success: true,
    rates: nextRates,
    details: nextDetails,
    lastUpdated: sourceStamp,
    updatedAtIso: new Date(now).toISOString(),
    source: loadedSource
  };
  cachedRatesTimestamp = now;

  return res.json({ ...cachedRatesPayload, cached: false, stale: false });
});

// API Route for BIST Stock Quotes (Yahoo Finance .IS) with stale-preserving cache
app.get("/api/market/bist", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  const rawSymbols = typeof req.query.symbols === "string" ? req.query.symbols : "";
  const symbols = Array.from(
    new Set(
      rawSymbols
        .split(",")
        .map((s) => s.trim().toUpperCase().replace(/\.IS$/, ""))
        .filter((s) => /^[A-Z0-9]{2,10}$/.test(s))
    )
  ).slice(0, 30);

  if (symbols.length === 0) {
    return res.json({ success: true, quotes: {}, stale: false });
  }

  const now = Date.now();
  const quotes: Record<string, CachedTickerQuote> = {};
  const missingSymbols: string[] = [];
  let anyStale = false;

  for (const sym of symbols) {
    const cached = bistQuoteCache.get(sym);
    if (cached && now - cached.updatedAtMs < QUOTE_CACHE_TTL_MS) {
      quotes[sym] = { ...cached, stale: false };
    } else {
      missingSymbols.push(sym);
    }
  }

  // 1. Primary: TradingView Turkey batch scanner (fast, single call, high reliability)
  if (missingSymbols.length > 0) {
    try {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), 6000);
      const tvRes = await fetch("https://scanner.tradingview.com/turkey/scan", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        },
        body: JSON.stringify({
          symbols: {
            tickers: missingSymbols.map((s) => `BIST:${s}`),
            query: { types: [] }
          },
          columns: ["close", "change", "name", "description"]
        })
      }).finally(() => clearTimeout(id));

      if (tvRes.ok) {
        const tvData: any = await tvRes.json().catch(() => null);
        const rows = Array.isArray(tvData?.data) ? tvData.data : [];
        const stamp = formatTrTimestamp(new Date(now));
        for (const row of rows) {
          const tickerRaw = String(row?.s || "");
          const sym = tickerRaw.replace(/^BIST:/i, "").toUpperCase();
          const cols = Array.isArray(row?.d) ? row.d : [];
          const price = parseMarketNumber(cols[0]);
          const changePct = parseMarketNumber(cols[1]);
          if (sym && price && price > 0) {
            const quote: CachedTickerQuote = {
              symbol: sym,
              price: Number(price.toFixed(2)),
              priceTry: Number(price.toFixed(2)),
              changePct: changePct !== null ? Number(changePct.toFixed(2)) : null,
              currency: "TRY",
              updatedAt: stamp,
              updatedAtMs: now,
              stale: false
            };
            bistQuoteCache.set(sym, quote);
            quotes[sym] = quote;
          }
        }
      }
    } catch {
      // Fallback to Yahoo Finance below for any still-missing symbols
    }
  }

  // 2. Secondary fallback: Yahoo Finance (.IS) per missing symbol
  const stillMissing = missingSymbols.filter((sym) => !quotes[sym]);
  if (stillMissing.length > 0) {
    await Promise.all(
      stillMissing.map(async (sym) => {
        let data = await fetchJsonWithTimeout(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}.IS?range=1d&interval=1d`,
          5000
        );
        if (!data?.chart?.result?.[0]?.meta) {
          data = await fetchJsonWithTimeout(
            `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}.IS?range=1d&interval=1d`,
            5000
          );
        }

        const meta = data?.chart?.result?.[0]?.meta;
        const price = parseMarketNumber(meta?.regularMarketPrice);
        const prevClose = parseMarketNumber(meta?.chartPreviousClose ?? meta?.previousClose);
        const marketTimeSec = parseMarketNumber(meta?.regularMarketTime);

        if (price && price > 0) {
          const changePct =
            prevClose && prevClose > 0
              ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
              : null;
          const updatedAtDate = marketTimeSec && marketTimeSec > 0 ? new Date(marketTimeSec * 1000) : new Date(now);
          const quote: CachedTickerQuote = {
            symbol: sym,
            price: Number(price.toFixed(2)),
            priceTry: Number(price.toFixed(2)),
            prevClose: prevClose && prevClose > 0 ? Number(prevClose.toFixed(2)) : undefined,
            changePct,
            currency: String(meta?.currency || "TRY"),
            updatedAt: formatTrTimestamp(updatedAtDate),
            updatedAtMs: now,
            stale: false
          };
          bistQuoteCache.set(sym, quote);
          quotes[sym] = quote;
        } else {
          const cached = bistQuoteCache.get(sym);
          if (cached) {
            anyStale = true;
            quotes[sym] = { ...cached, stale: true };
          }
        }
      })
    );
  }

  return res.json({ success: true, quotes, stale: anyStale });
});

// API Route for Live Crypto Quotes (Binance ticker/24hr) with stale-preserving cache
app.get("/api/market/crypto", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  const rawSymbols = typeof req.query.symbols === "string" ? req.query.symbols : "";
  const symbols = Array.from(
    new Set(
      rawSymbols
        .split(",")
        .map((s) => s.trim().toUpperCase().replace(/USDT$/, ""))
        .filter((s) => /^[A-Z0-9]{2,12}$/.test(s))
    )
  ).slice(0, 30);

  if (symbols.length === 0) {
    return res.json({ success: true, quotes: {}, stale: false });
  }

  const usdRate = await resolveCurrentUsdRate();
  const now = Date.now();
  const quotes: Record<string, CachedTickerQuote> = {};
  let anyStale = false;

  const symbolsToFetch: string[] = [];
  for (const sym of symbols) {
    if (sym === "USDT") {
      if (usdRate && usdRate > 0) {
        const q: CachedTickerQuote = {
          symbol: "USDT",
          price: 1,
          priceUsd: 1,
          priceTry: Number(usdRate.toFixed(2)),
          changePct: cachedRatesPayload?.details?.USD?.change ?? 0,
          currency: "USD",
          updatedAt: cachedRatesPayload?.lastUpdated || formatTrTimestamp(new Date(now)),
          updatedAtMs: now,
          stale: false
        };
        cryptoQuoteCache.set("USDT", q);
        quotes.USDT = q;
      } else if (cryptoQuoteCache.has("USDT")) {
        anyStale = true;
        quotes.USDT = { ...cryptoQuoteCache.get("USDT")!, stale: true };
      }
      continue;
    }
    const cached = cryptoQuoteCache.get(sym);
    if (cached && now - cached.updatedAtMs < QUOTE_CACHE_TTL_MS) {
      quotes[sym] = {
        ...cached,
        priceTry: usdRate && usdRate > 0 && cached.priceUsd ? Number((cached.priceUsd * usdRate).toFixed(2)) : cached.priceTry,
        stale: false
      };
    } else {
      symbolsToFetch.push(sym);
    }
  }

  if (symbolsToFetch.length > 0) {
    // Batch fetch via Binance; if a custom symbol is invalid, Binance rejects the whole batch, so fall back per symbol
    const batchParam = JSON.stringify(symbolsToFetch.map((s) => `${s}USDT`));
    let list = await fetchJsonWithTimeout(
      `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(batchParam)}`,
      5000
    );

    if (!Array.isArray(list)) {
      const singles = await Promise.all(
        symbolsToFetch.map((sym) =>
          fetchJsonWithTimeout(`https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(`${sym}USDT`)}`, 4000)
        )
      );
      list = singles.filter(Boolean);
    }

    const foundSet = new Set<string>();
    for (const item of list) {
      const sym = String(item?.symbol || "").replace("USDT", "");
      const priceUsd = parseMarketNumber(item?.lastPrice);
      const chg = parseMarketNumber(item?.priceChangePercent);
      if (sym && priceUsd && priceUsd > 0) {
        foundSet.add(sym);
        const dec = priceUsd < 2 ? 4 : 2;
        const cached = cryptoQuoteCache.get(sym);
        const effectiveUsdTry = usdRate && usdRate > 0 ? usdRate : (cached?.priceUsd ? cached.priceTry / cached.priceUsd : 0);
        const quote: CachedTickerQuote = {
          symbol: sym,
          price: Number(priceUsd.toFixed(dec)),
          priceUsd: Number(priceUsd.toFixed(dec)),
          priceTry: effectiveUsdTry > 0 ? Number((priceUsd * effectiveUsdTry).toFixed(2)) : 0,
          changePct: chg !== null ? Number(chg.toFixed(2)) : null,
          currency: "USD",
          updatedAt: formatTrTimestamp(new Date(now)),
          updatedAtMs: now,
          stale: false
        };
        cryptoQuoteCache.set(sym, quote);
        quotes[sym] = quote;
      }
    }

    for (const sym of symbolsToFetch) {
      if (!foundSet.has(sym)) {
        const cached = cryptoQuoteCache.get(sym);
        if (cached) {
          anyStale = true;
          quotes[sym] = { ...cached, stale: true };
        }
      }
    }
  }

  return res.json({ success: true, quotes, usdTry: usdRate, stale: anyStale });
});

// Live Turkish Finance News RSS Proxy (10-min cache, stale-preserving, no invented headlines)
interface MarketNewsCacheItem {
  title: string;
  link: string;
  source: string;
  publishedAt: string;
}

const MARKET_NEWS_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedMarketNews: MarketNewsCacheItem[] = [];
let cachedMarketNewsTimestamp = 0;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function parseRssItems(xml: string, sourceName: string, limit = 8): MarketNewsCacheItem[] {
  const results: MarketNewsCacheItem[] = [];
  const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    if (results.length >= limit) break;
    const block = m[1] || "";
    const titleRaw = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const linkRaw = (block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "";
    const pubRaw = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || "";

    const title = decodeXmlEntities(titleRaw);
    const link = decodeXmlEntities(linkRaw);
    if (!title || !/^https?:\/\//i.test(link)) continue;

    let publishedAt = "";
    if (pubRaw.trim()) {
      const d = new Date(pubRaw.trim());
      if (!Number.isNaN(d.getTime())) {
        publishedAt = formatTrTimestamp(d).slice(0, 16);
      }
    }

    results.push({ title, link, source: sourceName, publishedAt });
  }
  return results;
}

app.get("/api/market/news", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  const now = Date.now();
  if (cachedMarketNews.length > 0 && now - cachedMarketNewsTimestamp < MARKET_NEWS_CACHE_TTL_MS) {
    return res.json({ success: true, items: cachedMarketNews, stale: false });
  }

  const feeds = [
    { name: "Bloomberg HT", url: "https://www.bloomberght.com/rss" },
    { name: "TRT Haber Ekonomi", url: "https://www.trthaber.com/ekonomi_articles.rss" },
    { name: "AA Ekonomi", url: "https://www.aa.com.tr/tr/rss/default?cat=ekonomi" }
  ];

  const collected: MarketNewsCacheItem[] = [];
  for (const feed of feeds) {
    try {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), 5000);
      const r = await fetch(feed.url, {
        signal: ctrl.signal,
        headers: {
          "Accept": "application/rss+xml, application/xml, text/xml",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
      }).finally(() => clearTimeout(id));
      if (!r.ok) continue;
      const xml = await r.text();
      const items = parseRssItems(xml, feed.name, 5);
      for (const it of items) {
        if (!collected.some((c) => c.title === it.title)) {
          collected.push(it);
        }
      }
      if (collected.length >= 8) break;
    } catch {
      // continue to next feed
    }
  }

  if (collected.length > 0) {
    cachedMarketNews = collected.slice(0, 8);
    cachedMarketNewsTimestamp = now;
    return res.json({ success: true, items: cachedMarketNews, stale: false });
  }

  if (cachedMarketNews.length > 0) {
    return res.json({ success: true, items: cachedMarketNews, stale: true });
  }

  return res.status(503).json({ success: false, items: [], stale: true });
});

// Weather API Proxy to avoid CORS, ad-blocker, and network fetch failures in client iframe
const TURKEY_PROVINCES = [
  { name: "İstanbul", lat: 41.0082, lon: 28.9784 },
  { name: "Ankara", lat: 39.9334, lon: 32.8597 },
  { name: "İzmir", lat: 38.4237, lon: 27.1428 },
  { name: "Bursa", lat: 40.1885, lon: 29.0610 },
  { name: "Antalya", lat: 36.8969, lon: 30.7133 },
  { name: "Adana", lat: 37.0000, lon: 35.3213 },
  { name: "Konya", lat: 37.8746, lon: 32.4932 },
  { name: "Gaziantep", lat: 37.0662, lon: 37.3833 },
  { name: "Şanlıurfa", lat: 37.1674, lon: 38.7955 },
  { name: "Kocaeli", lat: 40.8533, lon: 29.8815 },
  { name: "Mersin", lat: 36.8121, lon: 34.6415 },
  { name: "Diyarbakır", lat: 37.9144, lon: 40.2306 },
  { name: "Hatay", lat: 36.2023, lon: 36.1606 },
  { name: "Manisa", lat: 38.6191, lon: 27.4289 },
  { name: "Kayseri", lat: 38.7205, lon: 35.4826 },
  { name: "Samsun", lat: 41.2867, lon: 36.3300 },
  { name: "Balıkesir", lat: 39.6484, lon: 27.8826 },
  { name: "Kahramanmaraş", lat: 37.5858, lon: 36.9371 },
  { name: "Van", lat: 38.4891, lon: 43.4089 },
  { name: "Aydın", lat: 37.8380, lon: 27.8456 },
  { name: "Denizli", lat: 37.7765, lon: 29.0864 },
  { name: "Sakarya", lat: 40.7569, lon: 30.3783 },
  { name: "Trabzon", lat: 41.0027, lon: 39.7168 },
  { name: "Eskişehir", lat: 39.7767, lon: 30.5206 },
  { name: "Muğla", lat: 37.2153, lon: 28.3636 },
  { name: "Çanakkale", lat: 40.1553, lon: 26.4142 },
  { name: "Sivas", lat: 39.7477, lon: 37.0179 },
  { name: "Erzurum", lat: 39.9043, lon: 41.2679 },
  { name: "Edirne", lat: 41.6772, lon: 26.5557 },
  { name: "Zonguldak", lat: 41.4564, lon: 31.7987 },
  { name: "Rize", lat: 41.0201, lon: 40.5234 },
  { name: "Bodrum", lat: 37.0344, lon: 27.4305 },
  { name: "Alanya", lat: 36.5438, lon: 31.9998 }
];

app.get("/api/weather", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const lat = parseFloat(req.query.lat as string) || 41.0082;
  const lon = parseFloat(req.query.lon as string) || 28.9784;
  let cityName = (req.query.city as string)?.trim() || "";

  // If no city name, find closest Turkish province or default to nearest
  if (!cityName) {
    let closest = TURKEY_PROVINCES[0];
    let minDistance = Infinity;
    for (const p of TURKEY_PROVINCES) {
      const dist = Math.hypot(p.lat - lat, p.lon - lon);
      if (dist < minDistance) {
        minDistance = dist;
        closest = p;
      }
    }
    cityName = minDistance < 1.5 ? closest.name : "Konumunuz";
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&timezone=auto`;
    const response = await fetch(weatherUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "ButcemPro/2.5" }
    });
    clearTimeout(timer);

    if (response.ok) {
      const data: any = await response.json();
      if (data && data.current_weather) {
        const current = data.current_weather;
        return res.json({
          success: true,
          city: cityName,
          temperature: Math.round(current.temperature),
          weatherCode: current.weathercode,
          isDay: current.is_day === 1,
          windSpeed: Math.round(current.windspeed)
        });
      }
    }
  } catch (_err) {
    // Graceful seasonal weather fallback without console noise
  }

  // Resilient fallback: realistic seasonal daytime temperature & clear sky for location
  const currentMonth = new Date().getMonth(); // 0-11
  let fallbackTemp = 24;
  if (currentMonth >= 5 && currentMonth <= 8) fallbackTemp = 28; // Summer
  else if (currentMonth >= 9 && currentMonth <= 10) fallbackTemp = 19; // Autumn
  else if (currentMonth >= 11 || currentMonth <= 2) fallbackTemp = 11; // Winter
  else fallbackTemp = 18; // Spring

  return res.json({
    success: true,
    city: cityName || "İstanbul",
    temperature: fallbackTemp,
    weatherCode: 0, // Sunny/Clear
    isDay: true,
    windSpeed: 12,
    fallback: true
  });
});

app.get("/api/weather/search", async (req, res) => {
  const query = ((req.query.q as string) || "").trim().toLowerCase();
  if (!query) {
    return res.json({ success: true, results: [] });
  }

  // 1. Search in local database of provinces
  const localMatches = TURKEY_PROVINCES.filter(p => 
    p.name.toLowerCase().includes(query) ||
    query.includes(p.name.toLowerCase())
  );

  if (localMatches.length > 0) {
    return res.json({
      success: true,
      results: localMatches.map(m => ({ name: m.name, latitude: m.lat, longitude: m.lon }))
    });
  }

  // 2. Fallback to Open-Meteo geocoding
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=tr&format=json`;
    const response = await fetch(geoUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "ButcemPro/2.5" }
    }).catch(() => null);
    clearTimeout(timer);

    if (response && response.ok) {
      const data: any = await response.json().catch(() => null);
      if (data && data.results && data.results.length > 0) {
        return res.json({
          success: true,
          results: data.results.map((r: any) => ({
            name: r.name + (r.admin1 ? `, ${r.admin1}` : ""),
            latitude: r.latitude,
            longitude: r.longitude
          }))
        });
      }
    }
  } catch (_err) {
    // Graceful search fallback
  }

  // 3. Fallback: Return closest default Istanbul
  return res.json({
    success: true,
    results: [{ name: query.charAt(0).toUpperCase() + query.slice(1), latitude: 41.0082, longitude: 28.9784 }]
  });
});

// In-memory Auth Bridge Pairing Engine for Android APK Companion Login
interface PairingSession {
  code: string;
  email?: string;
  password?: string;
  status: "pending" | "approved";
  createdAt: number;
}
const pairingSessions = new Map<string, PairingSession>();

// Periodically clean up expired pairing sessions (valid for 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [code, sess] of pairingSessions.entries()) {
    if (now - sess.createdAt > 5 * 60 * 1000) {
      pairingSessions.delete(code);
    }
  }
}, 60000);

// Create a new pairing code session
app.post("/api/pair/create", (req, res) => {
  let attempt = 0;
  let code = "";
  // Ensure we get a unique active 6-digit code
  do {
    code = Math.floor(100000 + Math.random() * 900000).toString();
    attempt++;
  } while (pairingSessions.has(code) && attempt < 10);

  pairingSessions.set(code, {
    code,
    status: "pending",
    createdAt: Date.now()
  });

  console.log(`[Pairing Engine] New companion code created: ${code}`);
  res.json({ success: true, code });
});

// Check the approval status of a pairing code (polled by APK)
app.get("/api/pair/status/:code", (req, res) => {
  const { code } = req.params;
  const session = pairingSessions.get(code);

  if (!session) {
    return res.json({ status: "expired", message: "Bağlantı kodu süresi doldu veya geçersiz." });
  }

  // Check if session has timed out (5 minutes)
  if (Date.now() - session.createdAt > 5 * 60 * 1000) {
    pairingSessions.delete(code);
    return res.json({ status: "expired", message: "Bağlantı kodu zaman aşımına uğradı." });
  }

  res.json({
    status: session.status,
    email: session.email,
    password: session.password
  });
});

// Approve pairing code from browser with active session credentials
app.post("/api/pair/approve", (req, res) => {
  const { code, email, password } = req.body;
  
  if (!code || !email || !password) {
    return res.status(400).json({ error: "Eksik parametre grubu. Kodu ve yetki bilgilerini gönderin." });
  }

  const session = pairingSessions.get(String(code).trim());
  if (!session) {
    return res.status(404).json({ error: "Eşleştirme kodu bulunamadı veya süresi doldu." });
  }

  session.email = email;
  session.password = password;
  session.status = "approved";

  console.log(`[Pairing Engine] Code ${code} approved for user: ${email}`);
  res.json({ success: true, message: "Cihaz başarıyla yetkilendirildi. Giriş bilgileri APK cihazına aktarıldı." });
});

// Privacy Policy routing support for Google Play Compliance and immediate browser access
const privacyPaths = [
  "/privacy",
  "/privacy-policy",
  "/privacy.html",
  "/privacy-policy.html",
  "/gizlilik",
  "/gizlilik-politikasi",
  "/gizlilik-politikasi.html"
];

// ==========================================
// ROBUST WEB PUSH NOTIFICATION BACKEND SETUP
// ==========================================

// Resolve storage of VAPID KEYS
const VAPID_KEYS_FILE = path.join(process.cwd(), "vapid_keys.json");
let vapidKeys = { publicKey: "", privateKey: "" };

if (fs.existsSync(VAPID_KEYS_FILE)) {
  try {
    const raw = fs.readFileSync(VAPID_KEYS_FILE, 'utf8').trim();
    if (raw) {
      vapidKeys = JSON.parse(raw);
    }
  } catch (e) {
    console.warn("[Push Server] Vapid keys parse error, generating new persistent keys...");
  }
}

if (!vapidKeys.publicKey || !vapidKeys.privateKey) {
  vapidKeys = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(VAPID_KEYS_FILE, JSON.stringify(vapidKeys, null, 2), 'utf8');
    console.log("[Push Server] Dynamically generated new persistent VAPID keys.");
  } catch (e) {
    console.error("[Push Server] Could not write VAPID keys file:", e);
  }
}

try {
  webpush.setVapidDetails(
    "mailto:info.borcodemetakip@gmail.com",
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );
} catch (e) {
  console.error("[Push Server] Error setting VAPID details:", e);
}

// Storage for push subscriptions and their alarms & debts
const PUSH_SUBS_FILE = path.join(process.cwd(), "active_push_subscriptions.json");
interface PushSubscriptionRecord {
  subscription: any;
  alarms: any[];
  debts?: any[];
  installmentDebts?: any[];
  user: string;
  frequency?: string;
  language?: "tr" | "en";
  lastOverduePushTime?: number;
  lastDueTodayPushDate?: string;
  updatedAt?: number;
}
let subscriptionsMap: Record<string, PushSubscriptionRecord> = {};

if (fs.existsSync(PUSH_SUBS_FILE)) {
  try {
    const raw = fs.readFileSync(PUSH_SUBS_FILE, 'utf8').trim();
    if (raw) {
      subscriptionsMap = JSON.parse(raw);
    }
  } catch (e) {
    console.warn("[Push Server] Failed to parse push subscriptions:", e);
  }
}

function saveSubscriptionsToFile() {
  try {
    fs.writeFileSync(PUSH_SUBS_FILE, JSON.stringify(subscriptionsMap), 'utf8');
  } catch (e) {
    console.error("[Push Server] Failed to save push subscriptions:", e);
  }
}

// REST route to retrieve the VAPID Public Key
app.get("/api/push-vapid-public-key", (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

// Robust date parser helper for Turkish and standard date strings
function parseDateRobust(dateStr: any): Date | null {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;
  if (typeof dateStr !== "string") return null;
  
  const str = dateStr.trim();
  if (!str) return null;

  // Standard parse attempt
  let d = new Date(str);
  if (!isNaN(d.getTime())) return d;

  // Turkish format "DD.MM.YYYY" or "DD.MM.YYYY HH:mm"
  if (str.includes(".")) {
    const parts = str.split(" ");
    const datePart = parts[0];
    const timePart = parts[1] || "00:00:00";
    const dp = datePart.split(".");
    if (dp.length === 3) {
      const day = parseInt(dp[0], 10);
      const month = parseInt(dp[1], 10) - 1;
      const year = parseInt(dp[2], 10);
      const tp = timePart.split(":");
      const hr = parseInt(tp[0], 10) || 0;
      const min = parseInt(tp[1], 10) || 0;
      const sec = parseInt(tp[2], 10) || 0;
      d = new Date(year, month, day, hr, min, sec);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // ISO or hyphenated format "YYYY-MM-DD" or "DD-MM-YYYY"
  if (str.includes("-")) {
    const parts = str.split(" ");
    const datePart = parts[0];
    const timePart = parts[1] || "00:00:00";
    const dp = datePart.split("-");
    if (dp.length === 3) {
      if (dp[0].length === 4) {
        // YYYY-MM-DD
        const year = parseInt(dp[0], 10);
        const month = parseInt(dp[1], 10) - 1;
        const day = parseInt(dp[2], 10);
        const tp = timePart.split(":");
        const hr = parseInt(tp[0], 10) || 0;
        const min = parseInt(tp[1], 10) || 0;
        const sec = parseInt(tp[2], 10) || 0;
        d = new Date(year, month, day, hr, min, sec);
        if (!isNaN(d.getTime())) return d;
      } else {
        // DD-MM-YYYY
        const day = parseInt(dp[0], 10);
        const month = parseInt(dp[1], 10) - 1;
        const year = parseInt(dp[2], 10);
        const tp = timePart.split(":");
        const hr = parseInt(tp[0], 10) || 0;
        const min = parseInt(tp[1], 10) || 0;
        const sec = parseInt(tp[2], 10) || 0;
        d = new Date(year, month, day, hr, min, sec);
        if (!isNaN(d.getTime())) return d;
      }
    }
  }

  return null;
}

// Helper: Comprehensive debt analysis (Active portfolio, overdue, due today, upcoming, inventory)
function analyzeUserDebts(debts: any[] = [], installmentDebts: any[] = []) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const todayTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  let overdueDebts: Array<{ name: string; remaining: number; daysLate: number; isInstallment?: boolean; dueDateStr?: string }> = [];
  let dueTodayDebts: Array<{ name: string; amount: number; isInstallment?: boolean; dueDateStr?: string }> = [];
  let upcomingDebts: Array<{ name: string; remaining: number; daysLeft: number; isInstallment?: boolean; dueDateStr?: string }> = [];
  let otherActiveDebts: Array<{ name: string; remaining: number; isInstallment?: boolean; dueDateStr?: string }> = [];
  let allActiveDebts: Array<{ name: string; remaining: number; isInstallment?: boolean; status: string; dueDateStr?: string }> = [];

  let totalActiveDebt = 0;
  let totalActiveCount = 0;

  // Single debts analysis
  (debts || []).forEach((d: any) => {
    if (!d) return;
    const amount = Number(d.amount) || Number(d.totalAmount) || 0;
    const paid = Number(d.paid) || 0;
    const remaining = d.remaining !== undefined 
      ? Number(d.remaining) 
      : d.remainingAmount !== undefined 
      ? Number(d.remainingAmount) 
      : Math.max(0, amount - paid);

    if (
      d.isPaid === true ||
      d.durum === "odendi" ||
      d.status === "paid" ||
      remaining <= 0
    ) return; // Fully settled, skip

    totalActiveDebt += remaining;
    totalActiveCount++;

    const dateField = d.dueDate || d.date || d.paymentDate || d.vadeTarihi || "";
    let classified = false;

    if (dateField) {
      try {
        const due = parseDateRobust(dateField);
        if (due) {
          const dueTime = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
          const diffDays = Math.round((todayTime - dueTime) / (1000 * 60 * 60 * 24));
          const formattedDueDate = due.toLocaleDateString("tr-TR");
          const debtName = d.name || d.title || d.description || d.person || d.creditor || "Kayıtlı Borç";

          if (diffDays > 0) {
            overdueDebts.push({
              name: debtName,
              remaining,
              daysLate: diffDays,
              isInstallment: false,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: debtName,
              remaining,
              isInstallment: false,
              status: `${diffDays} gün gecikti 🚨`,
              dueDateStr: formattedDueDate
            });
            classified = true;
          } else if (diffDays === 0) {
            dueTodayDebts.push({
              name: debtName,
              amount: remaining,
              isInstallment: false,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: debtName,
              remaining,
              isInstallment: false,
              status: "Bugün son gün ⏰",
              dueDateStr: formattedDueDate
            });
            classified = true;
          } else {
            const daysLeft = Math.abs(diffDays);
            upcomingDebts.push({
              name: debtName,
              remaining,
              daysLeft,
              isInstallment: false,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: debtName,
              remaining,
              isInstallment: false,
              status: `${daysLeft} gün sonra`,
              dueDateStr: formattedDueDate
            });
            classified = true;
          }
        }
      } catch (e) {
        // ignore date parse err
      }
    }

    if (!classified) {
      const fallbackName = d.name || d.title || d.description || d.person || d.creditor || "Kayıtlı Borç";
      otherActiveDebts.push({
        name: fallbackName,
        remaining,
        isInstallment: false,
        dueDateStr: "Tarih Belirtilmedi"
      });
      allActiveDebts.push({
        name: fallbackName,
        remaining,
        isInstallment: false,
        status: "Vade Tarihi Yok",
        dueDateStr: "-"
      });
    }
  });

  // Installment debts analysis
  (installmentDebts || []).forEach((inst: any) => {
    if (!inst) return;
    const totalAmount = Number(inst.totalAmount) || 0;
    const count = Number(inst.installmentCount) || 1;
    const paidCount = Number(inst.paidInstallmentCount) || 0;
    const perInst = count > 0 ? (totalAmount / count) : 0;
    const remainingInstallments = Math.max(0, count - paidCount);
    const remainingAmount = inst.remainingAmount !== undefined
      ? Number(inst.remainingAmount)
      : remainingInstallments * perInst;

    if (
      inst.isPaid === true ||
      inst.durum === "odendi" ||
      inst.status === "paid" ||
      remainingAmount <= 0 ||
      remainingInstallments <= 0
    ) return; // Fully settled, skip

    totalActiveDebt += remainingAmount;
    totalActiveCount++;

    const firstDateField = inst.firstDueDate || inst.dueDate || inst.date || "";
    let classified = false;

    if (firstDateField) {
      try {
        const baseDate = parseDateRobust(firstDateField);
        if (baseDate) {
          // Compute next active installment due date
          baseDate.setMonth(baseDate.getMonth() + paidCount);
          const dueTime = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate()).getTime();
          const diffDays = Math.round((todayTime - dueTime) / (1000 * 60 * 60 * 24));
          const formattedDueDate = baseDate.toLocaleDateString("tr-TR");
          const installmentLabel = `${inst.name || "Taksit"} (${paidCount + 1}/${count}. Taksit)`;

          if (diffDays > 0) {
            overdueDebts.push({
              name: installmentLabel,
              remaining: perInst,
              daysLate: diffDays,
              isInstallment: true,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: `${inst.name || "Taksit"} (${remainingInstallments} Taksit)`,
              remaining: remainingAmount,
              isInstallment: true,
              status: `${diffDays} gün gecikti 🚨`,
              dueDateStr: formattedDueDate
            });
            classified = true;
          } else if (diffDays === 0) {
            dueTodayDebts.push({
              name: installmentLabel,
              amount: perInst,
              isInstallment: true,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: `${inst.name || "Taksit"} (${remainingInstallments} Taksit)`,
              remaining: remainingAmount,
              isInstallment: true,
              status: "Bugün son gün ⏰",
              dueDateStr: formattedDueDate
            });
            classified = true;
          } else {
            const daysLeft = Math.abs(diffDays);
            upcomingDebts.push({
              name: installmentLabel,
              remaining: perInst,
              daysLeft,
              isInstallment: true,
              dueDateStr: formattedDueDate
            });
            allActiveDebts.push({
              name: `${inst.name || "Taksit"} (${remainingInstallments} Taksit)`,
              remaining: remainingAmount,
              isInstallment: true,
              status: `${daysLeft} gün sonra`,
              dueDateStr: formattedDueDate
            });
            classified = true;
          }
        }
      } catch (e) {
        // ignore date parse err
      }
    }

    if (!classified) {
      otherActiveDebts.push({
        name: `${inst.name || "Taksit"} (${remainingInstallments} Taksit)`,
        remaining: remainingAmount,
        isInstallment: true,
        dueDateStr: "Tarih Belirtilmedi"
      });
      allActiveDebts.push({
        name: `${inst.name || "Taksit"} (${remainingInstallments} Taksit)`,
        remaining: remainingAmount,
        isInstallment: true,
        status: "Vade Tarihi Yok",
        dueDateStr: "-"
      });
    }
  });

  const totalOverdueAmount = overdueDebts.reduce((sum, d) => sum + d.remaining, 0);
  const totalDueTodayAmount = dueTodayDebts.reduce((sum, d) => sum + d.amount, 0);

  return {
    overdueDebts,
    dueTodayDebts,
    upcomingDebts,
    otherActiveDebts,
    allActiveDebts,
    totalActiveDebt,
    totalOverdueAmount,
    totalDueTodayAmount,
    totalActiveCount,
    todayStr
  };
}

// REST route to subscribe/register device with current alarms AND debts
app.post("/api/push-register", (req, res) => {
  const { subscription, alarms, debts, installmentDebts, user, frequency, language } = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: "Geçersiz abonelik bilgisi" });
  }

  const normalizedLang: "tr" | "en" | undefined =
    language === "en" ? "en" : language === "tr" ? "tr" : undefined;

  // Use cryptographic hash of endpoint to reliably identify device subscription
  const endpointHash = crypto.createHash("md5").update(subscription.endpoint).digest("hex");
  const existing: PushSubscriptionRecord = subscriptionsMap[endpointHash] || {
    subscription,
    alarms: [],
    debts: [],
    installmentDebts: [],
    user: user || "anonymous",
    frequency: frequency || "2",
    language: normalizedLang || "tr",
    lastOverduePushTime: 0,
    lastDueTodayPushDate: ""
  };

  const cleanAlarms = Array.isArray(alarms) ? alarms : (existing.alarms || []);
  const cleanDebts = Array.isArray(debts) ? debts : (existing.debts || []);
  const cleanInstallmentDebts = Array.isArray(installmentDebts) ? installmentDebts : (existing.installmentDebts || []);

  subscriptionsMap[endpointHash] = {
    ...existing,
    subscription,
    alarms: cleanAlarms,
    debts: cleanDebts,
    installmentDebts: cleanInstallmentDebts,
    user: user || existing.user || "anonymous",
    frequency: frequency || existing.frequency || "2",
    language: normalizedLang || existing.language || "tr",
    updatedAt: Date.now()
  };

  saveSubscriptionsToFile();
  console.log(`[Push Server] Registered/updated subscription for user: ${user}. Total alarms: ${cleanAlarms.length}, Total debts: ${cleanDebts.length}, lang: ${subscriptionsMap[endpointHash].language}`);
  res.json({
    success: true,
    message: "Abonelik ve alarmlar başarıyla sunucuya kaydedildi.",
    registeredAlarmsCount: cleanAlarms.length,
    registeredDebtsCount: cleanDebts.length
  });
});

// REST route to query push subscription status for diagnostics
app.get("/api/push-status", (req, res) => {
  const count = Object.keys(subscriptionsMap).length;
  let totalAlarms = 0;
  for (const s of Object.values(subscriptionsMap)) {
    totalAlarms += s.alarms?.length || 0;
  }
  res.json({
    success: true,
    activeSubscriptions: count,
    scheduledAlarms: totalAlarms,
    serverTime: new Date().toISOString()
  });
});

// REST route to trigger an instant overdue check push (manual trigger or test)
app.post("/api/trigger-overdue-push", async (req, res) => {
  const { subscription, debts, installmentDebts, language } = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: "Geçersiz abonelik bilgisi" });
  }

  const isEn = language === "en";
  const locale = isEn ? "en-US" : "tr-TR";
  const { overdueDebts, dueTodayDebts } = analyzeUserDebts(debts, installmentDebts);

  if (overdueDebts.length === 0 && dueTodayDebts.length === 0) {
    return res.json({
      success: true,
      message: isEn
        ? "No overdue debts or payments due today were found."
        : "Gecikmiş veya vadesi bugün olan herhangi bir borç bulunamadı.",
      hasOverdue: false
    });
  }

  let title = isEn ? "Budget Pro: Debt Reminder ⏰" : "Bütçem Pro: Borç Hatırlatması ⏰";
  let body = "";

  if (overdueDebts.length > 0) {
    const totalOverdue = overdueDebts.reduce((sum, d) => sum + d.remaining, 0);
    const topDebt = overdueDebts[0];
    title = isEn
      ? `⚠️ Overdue Debt Alert (${overdueDebts.length})`
      : `⚠️ Gecikmiş Borç Uyarısı (${overdueDebts.length} Adet)`;
    body = isEn
      ? `You have an overdue debt: "${topDebt.name}" (₺${topDebt.remaining.toLocaleString(locale)}, ${topDebt.daysLate} days overdue). Total overdue: ₺${totalOverdue.toLocaleString(locale)}.`
      : `Vadesi geçmiş borcunuz var: "${topDebt.name}" (₺${topDebt.remaining.toLocaleString(locale)}, ${topDebt.daysLate} gün gecikmeli). Toplam geciken: ₺${totalOverdue.toLocaleString(locale)}.`;
  } else if (dueTodayDebts.length > 0) {
    const totalDue = dueTodayDebts.reduce((sum, d) => sum + d.amount, 0);
    const topDebt = dueTodayDebts[0];
    title = isEn
      ? "🚨 You Have a Payment Due Today!"
      : "🚨 Bugün Vadesi Gelen Ödemeniz Var!";
    body = isEn
      ? `Payment of ₺${topDebt.amount.toLocaleString(locale)} for "${topDebt.name}" is due today. Total: ₺${totalDue.toLocaleString(locale)}.`
      : `"${topDebt.name}" için ₺${topDebt.amount.toLocaleString(locale)} ödemesinin son günü bugün. Toplam: ₺${totalDue.toLocaleString(locale)}.`;
  }

  const payload = JSON.stringify({
    title,
    body,
    tag: "overdue-alert-" + Date.now(),
    icon: "/notification-icon.png",
    badge: "/notification-icon.png",
    image: "/notification-icon.png",
    url: "/?tab=debts"
  });

  try {
    await webpush.sendNotification(subscription, payload, {
      headers: { "Urgency": "high" },
      TTL: 86400
    });
    return res.json({
      success: true,
      message: isEn
        ? "Overdue debt notification sent to your device!"
        : "Geçmiş borç bildirimi başarıyla telefona gönderildi!"
    });
  } catch (err: any) {
    console.error("[Push Server] Error in trigger-overdue-push:", err);
    return res.status(500).json({ error: err.message || (isEn ? "Could not deliver notification" : "Bildirim iletilemedi") });
  }
});

// REST route to trigger a delayed test push notification for lockscreen diagnostics
app.post("/api/send-test-push", async (req, res) => {
  const { subscription, delaySeconds, language } = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: "Geçersiz abonelik bilgisi" });
  }

  const isEn = language === "en";
  const delay = Math.max(1, parseInt(delaySeconds, 10) || 5);
  const delayMs = delay * 1000;
  console.log(`[Push Server] Scheduled diagnostic test notification in ${delay} seconds.`);

  setTimeout(async () => {
    const payload = JSON.stringify({
      title: isEn ? "Budget Pro Alarm Signal ⏰" : "Bütçem Pro Alarm Sinyali ⏰",
      body: isEn
        ? "Awesome! Web Push and Service Worker notifications are working smoothly even when your phone is locked! 🔔"
        : "Harika! Telefon kapalıyken bile Web Push ve Service Worker bildirim sistemi kusursuz çalışıyor! 🔔",
      tag: "test-push-alarm-" + Date.now(),
      icon: "/notification-icon.png",
      badge: "/notification-icon.png",
      image: "/notification-icon.png",
      url: "/?tab=notifications"
    });

    try {
      await webpush.sendNotification(subscription, payload, {
        headers: { "Urgency": "high" },
        TTL: 86400
      });
      console.log("[Push Server] Successfully pushed diagnostic alarm notification with TTL 86400.");
    } catch (pushErr) {
      console.error("[Push Server] Push error in diagnostic route:", pushErr);
    }
  }, delayMs);

  res.json({
    success: true,
    message: isEn
      ? `Test notification will be sent in ${delay} seconds. You can lock your phone now!`
      : `Test bildirimi ${delay} saniye içinde gönderilecek. Telefonunuzu kilitleyebilirsiniz!`
  });
});

// ==========================================
// EMAIL NOTIFICATIONS FOR OVERDUE DEBTS ENGINE
// ==========================================
interface EmailNotificationSubscriber {
  email: string;
  verified: boolean;
  verificationCode?: string;
  codeExpiresAt?: number;
  alertOverdue: boolean;
  alertDueToday: boolean;
  frequency: "daily_morning" | "daily_both" | "weekly";
  minAmountThreshold: number;
  debts: any[];
  installmentDebts: any[];
  user: string;
  createdAt: number;
  verifiedAt?: number;
  lastEmailSentAt?: number;
  lastSentDebtSummary?: string;
}

const EMAIL_SUBSCRIBERS_FILE = path.join(process.cwd(), "email_subscribers.json");
let emailSubscribersMap: Record<string, EmailNotificationSubscriber> = {};

// Load email subscribers from disk
if (fs.existsSync(EMAIL_SUBSCRIBERS_FILE)) {
  try {
    const raw = fs.readFileSync(EMAIL_SUBSCRIBERS_FILE, "utf-8").trim();
    if (raw) {
      emailSubscribersMap = JSON.parse(raw);
      console.log(`[Email Alert Engine] Loaded ${Object.keys(emailSubscribersMap).length} email subscribers.`);
    }
  } catch (e) {
    console.warn("[Email Alert Engine] Error loading email_subscribers.json:", e);
    emailSubscribersMap = {};
  }
}

const saveEmailSubscribersToFile = () => {
  try {
    fs.writeFileSync(EMAIL_SUBSCRIBERS_FILE, JSON.stringify(emailSubscribersMap, null, 2), "utf-8");
  } catch (err) {
    console.error("[Email Alert Engine] Error saving email_subscribers.json:", err);
  }
};

// Generate HTML email template for overdue debts
// Generate structured plain-text email for optimal deliverability and spam filter compliance
function generateOverdueEmailText(
  email: string,
  user: string,
  analysis: any,
  isTest = false,
  isWelcome = false
): string {
  let overdueDebts: any[] = [];
  let dueTodayDebts: any[] = [];
  let totalActiveDebt = 0;
  let totalOverdueAmount = 0;
  let totalActiveCount = 0;

  if (analysis && typeof analysis === "object") {
    overdueDebts = analysis.overdueDebts || [];
    dueTodayDebts = analysis.dueTodayDebts || [];
    totalActiveDebt = Number(analysis.totalActiveDebt) || 0;
    totalOverdueAmount = Number(analysis.totalOverdueAmount) || 0;
    totalActiveCount = Number(analysis.totalActiveCount) || (overdueDebts.length + dueTodayDebts.length);
  }

  const lines: string[] = [];
  lines.push(`Sayın ${user || "Bütçem Pro Kullanıcısı"},`);
  lines.push("");

  if (isWelcome) {
    lines.push("Bütçem Pro e-posta bildirimleriniz başarıyla aktifleştirildi. Güncel borç durumunuz:");
  } else if (isTest) {
    lines.push("Bu ileti Bütçem Pro tarafından gönderilen test ve borç durumu bildirim raporudur:");
  } else {
    lines.push("Bütçem Pro kayıtlı borç ve ödemelerinizin güncel durum özeti:");
  }

  lines.push("");
  lines.push(`* Toplam Kalan Borç: ₺${totalActiveDebt.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`);
  lines.push(`* Geciken Borç Tutarı: ₺${totalOverdueAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`);
  lines.push(`* Aktif Borç Kalem Sayısı: ${totalActiveCount}`);
  lines.push("");

  if (overdueDebts.length > 0) {
    lines.push("--- VADESİ GEÇMİŞ BORÇLAR ---");
    overdueDebts.forEach((d) => {
      lines.push(`- ${d.name}: ₺${(Number(d.remaining) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} (${d.daysLate} gün gecikti)`);
    });
    lines.push("");
  }

  if (dueTodayDebts.length > 0) {
    lines.push("--- BUGÜN VADESİ GELEN BORÇLAR ---");
    dueTodayDebts.forEach((d) => {
      lines.push(`- ${d.name}: ₺${(Number(d.amount) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} (Bugün Son Gün)`);
    });
    lines.push("");
  }

  lines.push("Bütçem Pro - Akıllı Bütçe ve Borç Takip Asistanı");
  lines.push(`Bu bilgilendirme e-postası ${email} adresi için oluşturulmuştur.`);
  lines.push("Not: Bu iletiyi gelen kutunuzda göremiyorsanız lütfen Spam / Tanıtımlar klasörünüzü kontrol ediniz.");

  return lines.join("\n");
}

// Generate rich HTML email template for debt overview, overdue alerts, and reminders
function generateOverdueEmailHtml(
  email: string,
  user: string,
  analysis: any,
  isTest = false,
  isWelcome = false
) {
  let overdueDebts: any[] = [];
  let dueTodayDebts: any[] = [];
  let upcomingDebts: any[] = [];
  let allActiveDebts: any[] = [];
  let totalActiveDebt = 0;
  let totalOverdueAmount = 0;
  let totalDueTodayAmount = 0;
  let totalActiveCount = 0;

  if (Array.isArray(analysis)) {
    overdueDebts = analysis;
    totalOverdueAmount = overdueDebts.reduce((sum, d) => sum + (Number(d.remaining) || 0), 0);
    totalActiveDebt = totalOverdueAmount;
    totalActiveCount = overdueDebts.length;
  } else if (analysis && typeof analysis === "object") {
    overdueDebts = analysis.overdueDebts || [];
    dueTodayDebts = analysis.dueTodayDebts || [];
    upcomingDebts = analysis.upcomingDebts || [];
    allActiveDebts = analysis.allActiveDebts || [];
    totalActiveDebt = Number(analysis.totalActiveDebt) || 0;
    totalOverdueAmount = Number(analysis.totalOverdueAmount) || overdueDebts.reduce((sum, d) => sum + (Number(d.remaining) || 0), 0);
    totalDueTodayAmount = Number(analysis.totalDueTodayAmount) || dueTodayDebts.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    totalActiveCount = Number(analysis.totalActiveCount) || allActiveDebts.length || (overdueDebts.length + dueTodayDebts.length + upcomingDebts.length);
  }

  const nowFormatted = new Date().toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  // Badge & Title customization
  let badgeLabel = "⚠️ BORÇ BİLDİRİMİ";
  let headingTitle = "Güncel Borç Durum & Hatırlatma Raporu";

  if (isWelcome) {
    badgeLabel = "🎉 BİLDİRİMLER AKTİFLEŞTİRİLDİ";
    headingTitle = "E-Posta Bildirimleriniz Devrede!";
  } else if (isTest) {
    badgeLabel = "🧪 TEST RAPORU & DOĞRULAMA";
    headingTitle = "Bütçem Pro Test ve Borç Raporu";
  } else if (overdueDebts.length > 0) {
    badgeLabel = "🚨 GECİKMİŞ BORÇ UYARISI";
    headingTitle = "Vadesi Geçmiş Borç Uyarısı!";
  } else if (dueTodayDebts.length > 0) {
    badgeLabel = "⏰ BUGÜN SON GÜN UYARISI";
    headingTitle = "Bugün Vadesi Dolan Ödemeniz Var!";
  }

  const overdueRows = overdueDebts.map(d => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 12px 14px; font-weight: 700; color: #1e293b; font-size: 13px;">
        ${d.name} ${d.isInstallment ? '<span style="font-size: 10px; background: #e0e7ff; color: #4338ca; padding: 2px 6px; border-radius: 4px; font-weight: 800;">TAKSİT</span>' : ''}
        ${d.dueDateStr ? `<div style="font-size: 11px; color: #94a3b8; font-weight: 500; margin-top: 2px;">Vade: ${d.dueDateStr}</div>` : ''}
      </td>
      <td style="padding: 12px 14px; color: #e11d48; font-weight: 800; font-size: 14px; text-align: right;">
        ₺${(Number(d.remaining) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
      </td>
      <td style="padding: 12px 14px; text-align: center;">
        <span style="background: #ffe4e6; color: #be123c; padding: 3px 8px; border-radius: 9999px; font-size: 11px; font-weight: 800;">
          ${d.daysLate} Gün Gecikti
        </span>
      </td>
    </tr>
  `).join("");

  const dueTodayRows = dueTodayDebts.map(d => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 12px 14px; font-weight: 700; color: #1e293b; font-size: 13px;">
        ${d.name} ${d.isInstallment ? '<span style="font-size: 10px; background: #e0e7ff; color: #4338ca; padding: 2px 6px; border-radius: 4px; font-weight: 800;">TAKSİT</span>' : ''}
      </td>
      <td style="padding: 12px 14px; color: #d97706; font-weight: 800; font-size: 14px; text-align: right;">
        ₺${(Number(d.amount) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
      </td>
      <td style="padding: 12px 14px; text-align: center;">
        <span style="background: #fef3c7; color: #b45309; padding: 3px 8px; border-radius: 9999px; font-size: 11px; font-weight: 800;">
          Bugün Son Gün
        </span>
      </td>
    </tr>
  `).join("");

  const allActiveRows = allActiveDebts.slice(0, 10).map(d => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 10px 14px; font-weight: 700; color: #1e293b; font-size: 12px;">
        ${d.name} ${d.isInstallment ? '<span style="font-size: 9px; background: #e0e7ff; color: #4338ca; padding: 1px 5px; border-radius: 4px; font-weight: 800;">TAKSİT</span>' : ''}
      </td>
      <td style="padding: 10px 14px; color: #64748b; font-size: 12px; text-align: center;">
        ${d.dueDateStr || '-'}
      </td>
      <td style="padding: 10px 14px; color: #0f172a; font-weight: 800; font-size: 13px; text-align: right;">
        ₺${(Number(d.remaining) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
      </td>
      <td style="padding: 10px 14px; text-align: center;">
        <span style="background: #f1f5f9; color: #475569; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 700;">
          ${d.status || 'Aktif'}
        </span>
      </td>
    </tr>
  `).join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bütçem Pro Borç Uyarısı</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          
          <!-- Top Colored Bar -->
          <tr>
            <td style="height: 6px; background: linear-gradient(90deg, #4f46e5, #ec4899, #f59e0b);"></td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="padding: 28px 28px 18px 28px; text-align: center;">
              <div style="display: inline-block; background: #e0e7ff; color: #4338ca; padding: 8px 16px; border-radius: 9999px; font-size: 11px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 12px;">
                ${badgeLabel}
              </div>
              <h1 style="margin: 0; color: #0f172a; font-size: 22px; font-weight: 900; letter-spacing: -0.02em;">
                ${headingTitle}
              </h1>
              <p style="margin: 6px 0 0 0; color: #64748b; font-size: 13px; font-weight: 500;">
                Sayın ${user || "Bütçem Pro Kullanıcısı"}, ${nowFormatted} itibarıyla kayıtlı borç ve ödemelerinizin güncel durumu aşağıdadır.
              </p>
            </td>
          </tr>

          <!-- Metrics summary 3-column card -->
          <tr>
            <td style="padding: 0 28px 20px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
                <tr>
                  <td style="text-align: center; border-right: 1px solid #e2e8f0; padding: 16px 8px; width: 33%;">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Toplam Kalan Borç</div>
                    <div style="font-size: 18px; font-weight: 900; color: #0f172a; margin-top: 4px;">
                      ₺${totalActiveDebt.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
                    </div>
                  </td>
                  <td style="text-align: center; border-right: 1px solid #e2e8f0; padding: 16px 8px; width: 33%;">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Geciken Tutar</div>
                    <div style="font-size: 18px; font-weight: 900; color: ${totalOverdueAmount > 0 ? '#e11d48' : '#10b981'}; margin-top: 4px;">
                      ${totalOverdueAmount > 0 ? `₺${totalOverdueAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}` : '₺0,00 (Temiz ✅)'}
                    </div>
                  </td>
                  <td style="text-align: center; padding: 16px 8px; width: 34%;">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Aktif Borç Sayısı</div>
                    <div style="font-size: 18px; font-weight: 900; color: #4f46e5; margin-top: 4px;">
                      ${totalActiveCount} Kalem
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${
            overdueDebts.length > 0
              ? `
          <!-- Overdue debts table -->
          <tr>
            <td style="padding: 0 28px 18px 28px;">
              <h3 style="margin: 0 0 10px 0; color: #be123c; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">
                🚨 Vadesi Geçmiş Borç Detayları (${overdueDebts.length} Kalem)
              </h3>
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; background: #ffffff; border: 1px solid #ffe4e6; border-radius: 12px; overflow: hidden;">
                <thead>
                  <tr style="background: #fff1f2; border-bottom: 1px solid #ffe4e6;">
                    <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #9f1239; font-weight: 800; text-transform: uppercase;">Borç / Taksit</th>
                    <th style="padding: 10px 14px; text-align: right; font-size: 11px; color: #9f1239; font-weight: 800; text-transform: uppercase;">Tutar</th>
                    <th style="padding: 10px 14px; text-align: center; font-size: 11px; color: #9f1239; font-weight: 800; text-transform: uppercase;">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  ${overdueRows}
                </tbody>
              </table>
            </td>
          </tr>
          `
              : ""
          }

          ${
            dueTodayDebts.length > 0
              ? `
          <!-- Due today debts table -->
          <tr>
            <td style="padding: 0 28px 18px 28px;">
              <h3 style="margin: 0 0 10px 0; color: #b45309; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">
                ⏰ Bugün Vadesi Dolan Ödemeler (${dueTodayDebts.length} Kalem)
              </h3>
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; background: #ffffff; border: 1px solid #fef3c7; border-radius: 12px; overflow: hidden;">
                <thead>
                  <tr style="background: #fffbeb; border-bottom: 1px solid #fef3c7;">
                    <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #92400e; font-weight: 800; text-transform: uppercase;">Borç / Taksit</th>
                    <th style="padding: 10px 14px; text-align: right; font-size: 11px; color: #92400e; font-weight: 800; text-transform: uppercase;">Tutar</th>
                    <th style="padding: 10px 14px; text-align: center; font-size: 11px; color: #92400e; font-weight: 800; text-transform: uppercase;">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  ${dueTodayRows}
                </tbody>
              </table>
            </td>
          </tr>
          `
              : ""
          }

          ${
            allActiveDebts.length > 0 && overdueDebts.length === 0 && dueTodayDebts.length === 0
              ? `
          <!-- All active debts table -->
          <tr>
            <td style="padding: 0 28px 18px 28px;">
              <h3 style="margin: 0 0 10px 0; color: #334155; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">
                📋 Kayıtlı Aktif Borç Listesi
              </h3>
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <thead>
                  <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                    <th style="padding: 10px 14px; text-align: left; font-size: 11px; color: #64748b; font-weight: 800; text-transform: uppercase;">Borç / Taksit</th>
                    <th style="padding: 10px 14px; text-align: center; font-size: 11px; color: #64748b; font-weight: 800; text-transform: uppercase;">Vade</th>
                    <th style="padding: 10px 14px; text-align: right; font-size: 11px; color: #64748b; font-weight: 800; text-transform: uppercase;">Kalan</th>
                    <th style="padding: 10px 14px; text-align: center; font-size: 11px; color: #64748b; font-weight: 800; text-transform: uppercase;">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  ${allActiveRows}
                </tbody>
              </table>
            </td>
          </tr>
          `
              : ""
          }

          ${
            totalActiveCount === 0
              ? `
          <tr>
            <td style="padding: 0 28px 20px 28px;">
              <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 14px; padding: 18px; text-align: center;">
                <div style="font-size: 24px; margin-bottom: 6px;">🎉</div>
                <div style="color: #166534; font-weight: 800; font-size: 14px;">Harika! Kayıtlı Ödenmemiş Borcunuz Yok</div>
                <div style="color: #15803d; font-size: 12px; margin-top: 4px;">Bütçem Pro'da takip edilen tüm borç ve taksitleriniz düzenli ve ödenmiş durumdadır.</div>
              </div>
            </td>
          </tr>
          `
              : ""
          }

          <!-- Action CTA -->
          <tr>
            <td style="padding: 8px 28px 24px 28px; text-align: center;">
              <div style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 14px 28px; border-radius: 14px; font-weight: 800; font-size: 13px; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);">
                Bütçem Pro Borç Takip Asistanı
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background: #f8fafc; padding: 20px 28px; border-top: 1px solid #e2e8f0; text-align: center;">
              <p style="margin: 0; font-size: 11px; color: #94a3b8; line-height: 1.5;">
                Bu bilgilendirme e-postası, <strong>${email}</strong> adresi için Bütçem Pro <em>Ayarlar &gt; E-posta Bildirim Doğrulama</em> sisteminiz doğrultusunda iletilmiştir.
              </p>
              <p style="margin: 6px 0 0 0; font-size: 10px; color: #cbd5e1;">
                Bütçem Pro &copy; ${new Date().getFullYear()} - Akıllı Bütçe ve Borç Takip Asistanı
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

// Hostname and credential sanitizers
function cleanHost(rawHost?: string): string {
  if (!rawHost) return "";
  let host = rawHost.trim();
  // Strip any URL protocol or malformed leading characters like "smtp://", "smtps://", "https://", "://", "//"
  host = host.replace(/^[a-zA-Z0-9+.-]+:\/\//, "").replace(/^[:\/]+/, "");
  // Strip trailing paths, slashes or port attachments
  host = host.split("/")[0].split(":")[0].trim();

  // Known provider hostname mappings
  if (host === "gmail.com" || host === "gmail" || host === "googlemail.com") {
    return "smtp.gmail.com";
  }
  if (host === "hotmail.com" || host === "outlook.com" || host === "live.com") {
    return "smtp.office365.com";
  }
  if (host === "yahoo.com") {
    return "smtp.mail.yahoo.com";
  }
  if (host === "yandex.com" || host === "yandex.ru") {
    return "smtp.yandex.com";
  }
  return host;
}

function cleanCredential(val?: string): string {
  if (!val) return "";
  return val.trim().replace(/^["']|["']$/g, "");
}

// Nodemailer transporter resolver
function getMailTransporter(customOverride?: CustomSmtpConfig) {
  const activeConfig = customOverride || currentCustomSmtp;

  const user = cleanCredential(activeConfig?.user);
  const pass = cleanCredential(activeConfig?.pass).replace(/\s+/g, "");

  if (!user || !pass) {
    return null;
  }

  const rawHost = activeConfig?.host;
  let host = cleanHost(rawHost);

  // Auto-detect host from email domain if missing
  if (!host) {
    const domain = user.includes("@") ? user.split("@")[1].toLowerCase() : "";
    if (domain === "gmail.com" || domain === "googlemail.com") {
      host = "smtp.gmail.com";
    } else if (domain === "outlook.com" || domain === "hotmail.com" || domain === "live.com") {
      host = "smtp.office365.com";
    } else if (domain === "yahoo.com") {
      host = "smtp.mail.yahoo.com";
    } else if (domain === "yandex.com" || domain === "yandex.ru") {
      host = "smtp.yandex.com";
    } else if (domain) {
      host = `smtp.${domain}`;
    } else {
      host = "smtp.gmail.com";
    }
  }

  const rawPort = Number(activeConfig?.port);
  const port = rawPort || (host === "smtp.gmail.com" ? 465 : 587);
  const secure = activeConfig?.secure ?? (port === 465);

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

// Test SMTP Connection with detailed diagnostic feedback
async function testSmtpCredentials(config: CustomSmtpConfig): Promise<{ success: boolean; message: string; host?: string; port?: number }> {
  const host = cleanHost(config.host || (config.user?.includes("@gmail.com") ? "smtp.gmail.com" : ""));
  const user = cleanCredential(config.user);
  const pass = cleanCredential(config.pass).replace(/\s+/g, "");
  const port = Number(config.port) || (host === "smtp.gmail.com" ? 465 : 587);
  const secure = config.secure ?? (port === 465);

  if (!user || !pass) {
    return {
      success: false,
      message: "Lütfen gönderici e-posta adresinizi ve 16 haneli Uygulama Şifrenizi (veya SMTP şifrenizi) eksiksiz girin."
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: host || "smtp.gmail.com",
      port,
      secure,
      auth: { user, pass },
      tls: {
        rejectUnauthorized: false
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });

    await transporter.verify();
    return {
      success: true,
      message: `✅ SMTP Bağlantısı Başarılı: ${host || "smtp.gmail.com"}:${port} üzerinden kimlik doğrulandı ve e-posta gönderimine hazır!`,
      host: host || "smtp.gmail.com",
      port
    };
  } catch (err: any) {
    console.error("[SMTP Verify Error]:", err);
    let errorMsg = err.message || "Bilinmeyen SMTP hatası";

    if (err.responseCode === 535 || errorMsg.includes("535") || errorMsg.includes("Username and Password not accepted") || err.code === "EAUTH") {
      errorMsg = "Kimlik Doğrulama Hatası (535): Gmail veya e-posta sağlayıcınız şifrenizi reddetti. Gmail kullanıyorsanız normal hesap şifreniz yerine Google Hesabınızdan (myaccount.google.com/apppasswords) alacağınız 16 haneli 'Google Uygulama Şifresi'ni girmelisiniz.";
    } else if (err.code === "ETIMEDOUT" || err.code === "ESOCKET" || errorMsg.includes("timeout")) {
      errorMsg = `Bağlantı Zaman Aşımı (${port} portu): Sunucu yanıt vermedi. Port olarak 465 (SSL) veya 587 (TLS) deneyiniz.`;
    } else if (err.code === "ENOTFOUND") {
      errorMsg = `Sunucu Adresi Bulunamadı (${host}): Lütfen SMTP sunucu adresinin doğruluğunu kontrol ediniz.`;
    } else if (err.code === "ECONNREFUSED") {
      errorMsg = `Bağlantı Reddedildi: ${host}:${port} bağlantıyı kapattı. Port veya SSL ayarını kontrol ediniz.`;
    }

    return {
      success: false,
      message: `❌ ${errorMsg}`
    };
  }
}

async function sendMailHelper(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  customConfig?: CustomSmtpConfig;
}): Promise<{ success: boolean; messageId?: string; simulated?: boolean; error?: string }> {
  try {
    const transporter = getMailTransporter(options.customConfig);
    const activeConfig = options.customConfig || currentCustomSmtp;
    const user = cleanCredential(activeConfig?.user);
    
    // When sending through Gmail SMTP, the From address must align with authenticated user for optimal inbox deliverability
    const authEmail = user || "bildirim@butcempro.app";
    const senderName = activeConfig?.fromName || "Bütçem Pro";
    const fromAddress = `"${senderName}" <${authEmail}>`;
    const replyTo = authEmail;
    
    if (transporter) {
      const info = await transporter.sendMail({
        from: fromAddress,
        replyTo: replyTo,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.subject,
        headers: {
          "Auto-Submitted": "auto-generated",
          "X-Entity-Ref-ID": `butcempro-${Date.now()}`
        }
      });
      console.log(`[Email Engine] Real email successfully sent to ${options.to} (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId, simulated: false };
    } else {
      console.log(`[Email Engine] SMTP not configured in environment or settings. Email simulation prepared for ${options.to}: "${options.subject}"`);
      return { success: true, simulated: true };
    }
  } catch (err: any) {
    console.error(`[Email Engine] Failed to deliver email to ${options.to}:`, err.message || err);
    let errMsg = err.message || "E-posta gönderim hatası";
    if (err.responseCode === 535 || errMsg.includes("535") || errMsg.includes("Username and Password not accepted") || err.code === "EAUTH") {
      errMsg = "Gmail Kimlik Doğrulama Hatası (535): Normal şifreniz yerine Google Hesabı > Güvenlik > 2 Adımlı Doğrulama > 'Uygulama Şifreleri' bölümünden oluşturduğunuz 16 haneli şifreyi giriniz.";
    }
    return { success: false, error: errMsg, simulated: false };
  }
}

// 1. Request verification code for email notification registration
app.post("/api/notifications/email/request-verification", async (req, res) => {
  const { email, user, debts, installmentDebts } = req.body;
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return res.status(400).json({ error: "Lütfen geçerli bir e-posta adresi girin." });
  }

  const normalizedEmail = email.trim().toLowerCase();
  // Generate a random 6-digit numeric OTP code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  const existing = emailSubscribersMap[normalizedEmail] || {
    email: normalizedEmail,
    verified: false,
    alertOverdue: true,
    alertDueToday: true,
    frequency: "daily_morning" as const,
    minAmountThreshold: 0,
    debts: debts || [],
    installmentDebts: installmentDebts || [],
    user: user || "Kullanıcı",
    createdAt: Date.now()
  };

  emailSubscribersMap[normalizedEmail] = {
    ...existing,
    verificationCode: code,
    codeExpiresAt: expiresAt,
    debts: debts || existing.debts || [],
    installmentDebts: installmentDebts || existing.installmentDebts || [],
    user: user || existing.user || "Kullanıcı"
  };

  saveEmailSubscribersToFile();

  const otpHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; padding: 32px 24px; text-align: center;">
      <div style="font-size: 36px; margin-bottom: 12px;">🔐</div>
      <h2 style="color: #1e293b; margin: 0 0 12px 0; font-size: 22px; font-weight: 800;">Bütçem Pro Doğrulama Kodu</h2>
      <p style="color: #64748b; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
        Gecikmiş borç ve ödeme hatırlatıcı e-posta bildirimlerini aktifleştirmek için 6 haneli doğrulama kodunuz:
      </p>
      <div style="display: inline-block; background: #f1f5f9; border: 2px dashed #6366f1; border-radius: 14px; padding: 16px 32px; margin-bottom: 24px;">
        <span style="font-family: monospace; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #4f46e5;">${code}</span>
      </div>
      <p style="color: #64748b; font-size: 13px; margin: 0 0 12px 0;">Bu kod <strong>10 dakika</strong> boyunca geçerlidir.</p>
      <p style="color: #94a3b8; font-size: 11px; margin: 0; line-height: 1.5;">Not: İletiyi gelen kutunuzda göremiyorsanız lütfen Spam / Tanıtımlar klasörünüzü kontrol ediniz.</p>
    </div>
  `;

  const otpText = `Sayın Bütçem Pro Kullanıcısı,\n\nE-posta bildirimlerini aktifleştirmek için 6 haneli doğrulama kodunuz: ${code}\n\nBu kod 10 dakika boyunca geçerlidir.\n\nNot: Bu e-posta gelen kutunuzda değilse lütfen Spam / Tanıtımlar klasörünüzü kontrol ediniz.\n\nBütçem Pro Ekibi`;

  try {
    await sendMailHelper({
      to: normalizedEmail,
      subject: `Bütçem Pro Doğrulama Kodunuz: ${code}`,
      html: otpHtml,
      text: otpText
    });
  } catch (mailErr) {
    console.warn("[Email Alert Engine] Background email send handled:", mailErr);
  }

  console.log(`[Email Alert Engine] Verification code for ${normalizedEmail}: [${code}] (Expires in 10 mins)`);

  res.json({
    success: true,
    message: `Doğrulama kodu ${normalizedEmail} adresine iletildi.`,
    expiresInSeconds: 600,
    devCode: code // Provided for instant seamless OTP filling in development/preview environments
  });
});

// 2. Verify OTP code and activate email alerts
app.post("/api/notifications/email/verify", async (req, res) => {
  const { email, code, debts, installmentDebts, preferences } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: "E-posta ve doğrulama kodu zorunludur." });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const subscriber = emailSubscribersMap[normalizedEmail];

  if (!subscriber) {
    return res.status(404).json({ error: "Bu e-posta için doğrulama talebi bulunamadı. Lütfen tekrar kod isteyin." });
  }

  if (Date.now() > (subscriber.codeExpiresAt || 0)) {
    return res.status(400).json({ error: "Doğrulama kodunun süresi dolmuş. Lütfen yeni bir kod isteyin." });
  }

  if (subscriber.verificationCode !== code.trim()) {
    return res.status(400).json({ error: "Girdiğiniz 6 haneli doğrulama kodu hatalı." });
  }

  // Mark as verified!
  subscriber.verified = true;
  subscriber.verifiedAt = Date.now();
  subscriber.verificationCode = undefined;
  subscriber.codeExpiresAt = undefined;

  if (preferences) {
    if (typeof preferences.alertOverdue === "boolean") subscriber.alertOverdue = preferences.alertOverdue;
    if (typeof preferences.alertDueToday === "boolean") subscriber.alertDueToday = preferences.alertDueToday;
    if (preferences.frequency) subscriber.frequency = preferences.frequency;
    if (typeof preferences.minAmountThreshold === "number") subscriber.minAmountThreshold = preferences.minAmountThreshold;
  }

  if (debts && Array.isArray(debts)) subscriber.debts = debts;
  if (installmentDebts && Array.isArray(installmentDebts)) subscriber.installmentDebts = installmentDebts;

  // Run comprehensive debt analysis for real amounts
  const debtAnalysis = analyzeUserDebts(subscriber.debts || [], subscriber.installmentDebts || []);

  console.log(`[Email Alert Engine] Verified email: ${normalizedEmail}. Total active debts: ${debtAnalysis.totalActiveCount}, Total remaining: ₺${debtAnalysis.totalActiveDebt}, Overdue: ₺${debtAnalysis.totalOverdueAmount}`);

  // Send an immediate confirmation / welcome email with current debt summary
  let welcomeSent = false;
  try {
    const welcomeHtml = generateOverdueEmailHtml(
      normalizedEmail,
      subscriber.user || "Bütçem Pro Kullanıcısı",
      debtAnalysis,
      false,
      true
    );
    const welcomeText = generateOverdueEmailText(
      normalizedEmail,
      subscriber.user || "Bütçem Pro Kullanıcısı",
      debtAnalysis,
      false,
      true
    );
    const welcomeResult = await sendMailHelper({
      to: normalizedEmail,
      subject: `Bütçem Pro: E-posta Bildirimleriniz Aktifleştirildi (Güncel Borç Raporu)`,
      html: welcomeHtml,
      text: welcomeText
    });
    welcomeSent = welcomeResult.success && !welcomeResult.simulated;
    subscriber.lastEmailSentAt = Date.now();
    subscriber.lastSentDebtSummary = `${debtAnalysis.overdueDebts.length} gecikmiş, ${debtAnalysis.dueTodayDebts.length} bugün vadesi gelen, toplam ₺${debtAnalysis.totalActiveDebt} borç`;
  } catch (confirmMailErr) {
    console.warn("[Email Alert Engine] Welcome confirmation email dispatch warning:", confirmMailErr);
  }

  saveEmailSubscribersToFile();

  res.json({
    success: true,
    welcomeSent,
    message: "E-posta adresiniz gecikmiş borç uyarıları için başarıyla doğrulandı ve aktifleştirildi! 🎉",
    subscriber: {
      email: subscriber.email,
      verified: subscriber.verified,
      alertOverdue: subscriber.alertOverdue,
      alertDueToday: subscriber.alertDueToday,
      frequency: subscriber.frequency,
      minAmountThreshold: subscriber.minAmountThreshold,
      verifiedAt: subscriber.verifiedAt,
      totalActiveDebt: debtAnalysis.totalActiveDebt,
      totalOverdueAmount: debtAnalysis.totalOverdueAmount,
      totalActiveCount: debtAnalysis.totalActiveCount
    }
  });
});

// Endpoint to verify whether an email has isPremium: true in server email subscribers or storage
app.get("/api/auth/verify-premium-email", (req, res) => {
  const email = String(req.query.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Geçerli bir e-posta adresi gereklidir.", exists: false, isPremium: false });
  }

  if (email === "info.borcodemetakip@gmail.com") {
    return res.json({
      exists: true,
      isPremium: true
    });
  }

  const subscriber = emailSubscribersMap[email];
  const isSubscriberPremium = subscriber && ((subscriber as any).isPremium === true || (subscriber as any).verified === true);

  return res.json({
    exists: !!subscriber,
    isPremium: !!isSubscriberPremium
  });
});

// Direct Rich HTML Email Send endpoint
app.post("/api/notifications/email/send-direct", async (req, res) => {
  try {
    const { recipientEmail, subject, htmlContent } = req.body || {};
    if (!recipientEmail || typeof recipientEmail !== "string" || !recipientEmail.includes("@")) {
      return res.status(400).json({ success: false, error: "Geçerli bir alıcı e-posta adresi giriniz." });
    }

    const mailResult = await sendMailHelper({
      to: recipientEmail.trim(),
      subject: subject || `Bütçem Pro: Finansal Rapor ve Bütçe Özeti (${new Date().toLocaleDateString("tr-TR")})`,
      html: htmlContent || "<p>Bütçem Pro Finansal Raporu</p>",
    });

    if (mailResult.success) {
      return res.json({
        success: true,
        simulated: mailResult.simulated,
        message: mailResult.simulated
          ? "SMTP sunucusu henüz yapılandırılmadığı için gönderim simüle edildi. Canlı e-posta gönderimi için Gelişmiş Bildirim Ayarları bölümünden e-posta/SMTP şifrenizi tanımlayabilirsiniz."
          : "Finansal rapor e-postası başarıyla alıcıya gönderildi! 🚀",
      });
    } else {
      return res.status(500).json({ success: false, error: mailResult.error || "E-posta gönderilemedi." });
    }
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "E-posta sunucusu hatası." });
  }
});

// Haber Bülteni Kayıt ve Onay E-postası Uç Noktası (Newsletter Subscription & Confirmation)
app.post("/api/newsletter/subscribe", async (req, res) => {
  try {
    const { email, subject, message } = req.body || {};
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ success: false, error: "Geçerli bir e-posta adresi belirtiniz." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const finalSubject = subject || "Bütçem Pro - Bülten Üyeliğiniz Onaylandı! 🎉";
    const finalMessage = message || "Merhaba, Bütçem Pro bültenine başarıyla kayıt oldunuz. Artık en güncel finansal ipuçları, bütçe yönetim taktikleri ve yeni uygulama güncellemeleri anında e-posta kutunuza gelecek. Aramıza hoş geldiniz! İyi günler dileriz.";

    const htmlCard = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
        <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 32px 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">Bütçem Pro</h1>
          <p style="color: #e0e7ff; margin: 8px 0 0 0; font-size: 13px; font-weight: 500;">Kişisel Bütçe ve Borç Takip Asistanınız</p>
        </div>
        <div style="padding: 32px 28px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 50%; width: 56px; height: 56px; line-height: 56px; font-size: 26px;">🎉</div>
            <h2 style="color: #1e293b; margin: 16px 0 8px 0; font-size: 18px; font-weight: 700;">Bülten Üyeliğiniz Onaylandı!</h2>
            <p style="color: #64748b; font-size: 14px; margin: 0;">${cleanEmail}</p>
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0; font-size: 14px; line-height: 1.65; color: #334155;">
            ${finalMessage}
          </div>
          <div style="text-align: center; margin-top: 28px;">
            <a href="https://borctakipyonetimi.github.io" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 9999px; font-size: 13px; font-weight: 600; box-shadow: 0 2px 8px rgba(79, 70, 229, 0.3);">Uygulamaya Git →</a>
          </div>
        </div>
        <div style="background: #f1f5f9; padding: 16px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          Bu e-posta, Bütçem Pro bültenine kaydolduğunuz için gönderilmiştir. &copy; ${new Date().getFullYear()} Bütçem Pro. Tüm hakları saklıdır.
        </div>
      </div>
    `;

    // 1. EmailJS REST API sunucu tarafı çağrısı (Doğrudan sabit anahtarlarla)
    const EMAILJS_SERVICE_ID = "service_osnjc54";
    const EMAILJS_TEMPLATE_ID = "template_ydyje4e";
    const EMAILJS_PUBLIC_KEY = "KNh4u8my4-19aJZMn";
    try {
      await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: EMAILJS_SERVICE_ID,
          template_id: EMAILJS_TEMPLATE_ID,
          user_id: EMAILJS_PUBLIC_KEY,
          template_params: {
            to_email: cleanEmail,
            subject: finalSubject,
            message: finalMessage
          }
        })
      });
      console.log(`[Newsletter] EmailJS server dispatch succeeded for ${cleanEmail}`);
    } catch (eJsErr: any) {
      console.warn(`[Newsletter] EmailJS server dispatch error:`, eJsErr?.message || eJsErr);
    }

    // 2. SMTP veya simüle e-posta gönderimi
    const mailResult = await sendMailHelper({
      to: cleanEmail,
      subject: finalSubject,
      text: finalMessage,
      html: htmlCard
    });

    return res.json({
      success: true,
      simulated: mailResult.simulated,
      message: "Bülten üyeliğiniz onaylandı! Onay e-postası başarıyla iletildi."
    });
  } catch (err: any) {
    console.error("[Newsletter Subscribe Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Sunucu hatası oluştu." });
  }
});

// 3. Get subscriber status by email
app.get("/api/notifications/email/status", (req, res) => {
  const email = (req.query.email as string)?.trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ error: "E-posta adresi belirtilmedi." });
  }

  const subscriber = emailSubscribersMap[email];
  if (!subscriber) {
    return res.json({
      registered: false,
      verified: false
    });
  }

  const debtAnalysis = analyzeUserDebts(subscriber.debts || [], subscriber.installmentDebts || []);

  res.json({
    registered: true,
    verified: subscriber.verified,
    email: subscriber.email,
    alertOverdue: subscriber.alertOverdue,
    alertDueToday: subscriber.alertDueToday,
    frequency: subscriber.frequency,
    minAmountThreshold: subscriber.minAmountThreshold,
    verifiedAt: subscriber.verifiedAt,
    lastEmailSentAt: subscriber.lastEmailSentAt,
    lastSentDebtSummary: subscriber.lastSentDebtSummary,
    totalActiveDebt: debtAnalysis.totalActiveDebt,
    totalOverdueAmount: debtAnalysis.totalOverdueAmount,
    totalActiveCount: debtAnalysis.totalActiveCount
  });
});

// 4. Update email alert preferences
app.post("/api/notifications/email/update-preferences", (req, res) => {
  const { email, preferences, debts, installmentDebts } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail || !emailSubscribersMap[normalizedEmail]) {
    return res.status(404).json({ error: "Doğrulanmış e-posta kaydı bulunamadı." });
  }

  const subscriber = emailSubscribersMap[normalizedEmail];
  if (preferences) {
    if (typeof preferences.alertOverdue === "boolean") subscriber.alertOverdue = preferences.alertOverdue;
    if (typeof preferences.alertDueToday === "boolean") subscriber.alertDueToday = preferences.alertDueToday;
    if (preferences.frequency) subscriber.frequency = preferences.frequency;
    if (typeof preferences.minAmountThreshold === "number") subscriber.minAmountThreshold = preferences.minAmountThreshold;
  }

  if (debts !== undefined && Array.isArray(debts)) subscriber.debts = debts;
  if (installmentDebts !== undefined && Array.isArray(installmentDebts)) subscriber.installmentDebts = installmentDebts;

  saveEmailSubscribersToFile();

  res.json({
    success: true,
    message: "E-posta bildirim tercihleriniz güncellendi.",
    subscriber: {
      email: subscriber.email,
      verified: subscriber.verified,
      alertOverdue: subscriber.alertOverdue,
      alertDueToday: subscriber.alertDueToday,
      frequency: subscriber.frequency,
      minAmountThreshold: subscriber.minAmountThreshold
    }
  });
});

// 5. Remove or unlink email registration
app.post("/api/notifications/email/remove", (req, res) => {
  const { email } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (normalizedEmail && emailSubscribersMap[normalizedEmail]) {
    delete emailSubscribersMap[normalizedEmail];
    saveEmailSubscribersToFile();
    console.log(`[Email Alert Engine] Removed email subscription for: ${normalizedEmail}`);
  }

  res.json({ success: true, message: "E-posta bildirim aboneliği başarıyla kaldırıldı." });
});

// 6. Send a simulated / live test overdue alert email
app.post("/api/notifications/email/send-test", async (req, res) => {
  const { email, debts, installmentDebts, user, analysis: clientAnalysis } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) {
    return res.status(400).json({ error: "E-posta adresi belirtilmedi." });
  }

  const sub = emailSubscribersMap[normalizedEmail];
  // Always use the latest available debts (provided in body or saved in subscriber record)
  const userDebts = (debts && Array.isArray(debts) && debts.length > 0) ? debts : (sub?.debts || []);
  const userInstDebts = (installmentDebts && Array.isArray(installmentDebts) && installmentDebts.length > 0) ? installmentDebts : (sub?.installmentDebts || []);

  if (debts && Array.isArray(debts) && sub) sub.debts = debts;
  if (installmentDebts && Array.isArray(installmentDebts) && sub) sub.installmentDebts = installmentDebts;
  if (sub) saveEmailSubscribersToFile();

  const computedAnalysis = analyzeUserDebts(userDebts, userInstDebts);
  const analysis = (clientAnalysis && (clientAnalysis.totalActiveCount > 0 || clientAnalysis.overdueCount > 0))
    ? clientAnalysis
    : computedAnalysis;

  // If user has zero registered debts at all in system, provide test mock items so they can see how late alerts render
  let reportAnalysis = analysis;
  if (analysis.totalActiveCount === 0) {
    reportAnalysis = {
      ...analysis,
      totalActiveDebt: 19300,
      totalOverdueAmount: 16850,
      totalDueTodayAmount: 2450,
      totalActiveCount: 3,
      overdueDebts: [
        { name: "Garanti Kredi Kartı Asgari (Test)", remaining: 4850, daysLate: 3, isInstallment: false, dueDateStr: "3 gün önce" },
        { name: "Kira / Aidat Ödemesi (Test)", remaining: 12000, daysLate: 1, isInstallment: false, dueDateStr: "Dün" }
      ],
      dueTodayDebts: [
        { name: "Buzdolabı Taksiti (4. Taksit) (Test)", amount: 2450, isInstallment: true }
      ]
    };
  }

  const html = generateOverdueEmailHtml(
    normalizedEmail,
    user || sub?.user || "Bütçem Pro Kullanıcısı",
    reportAnalysis,
    true,
    false
  );
  const text = generateOverdueEmailText(
    normalizedEmail,
    user || sub?.user || "Bütçem Pro Kullanıcısı",
    reportAnalysis,
    true,
    false
  );
  const subject = `Bütçem Pro: Güncel Borç Raporu ve Ödeme Özeti (${new Date().toLocaleDateString("tr-TR")})`;

  const sendResult = await sendMailHelper({
    to: normalizedEmail,
    subject,
    html,
    text
  });

  const hasSmtp = !!(currentCustomSmtp.user && currentCustomSmtp.pass);

  console.log(`[Email Alert Engine] Sent test email to: ${normalizedEmail} (Delivered: ${!sendResult.simulated && sendResult.success}, HasSMTP: ${hasSmtp}, TotalDebt: ₺${reportAnalysis.totalActiveDebt})`);

  res.json({
    success: sendResult.success,
    delivered: !sendResult.simulated && sendResult.success,
    simulated: sendResult.simulated,
    smtpConfigured: hasSmtp,
    messageId: sendResult.messageId,
    message: sendResult.simulated 
      ? `Test e-postası ${normalizedEmail} adresi için simüle edildi (Arayüzde önizleme olarak görüntülenebilir). Doğrudan gelen kutunuza anlık iletim için 'SMTP & E-Posta Gönderim Ayarları' bölümünden e-posta ve 16 haneli Google Uygulama Şifrenizi kaydedebilirsiniz.`
      : sendResult.success
        ? `Test e-postası ${normalizedEmail} adresine başarıyla gönderildi! Lütfen gelen kutunuzu (ve Spam / Tanıtımlar klasörünüzü) kontrol edin.`
        : `E-posta gönderiminde hata oluştu: ${sendResult.error}`,
    htmlPreview: html,
    overdueCount: reportAnalysis.overdueDebts.length,
    dueTodayCount: reportAnalysis.dueTodayDebts.length,
    totalOverdueAmount: reportAnalysis.totalOverdueAmount,
    totalActiveDebt: reportAnalysis.totalActiveDebt,
    totalActiveCount: reportAnalysis.totalActiveCount
  });
});

// 7. Test custom SMTP connection directly
app.post("/api/notifications/email/test-smtp-connection", async (req, res) => {
  const { host, port, user, pass, secure } = req.body;
  const result = await testSmtpCredentials({ host, port, user, pass, secure });
  res.json(result);
});

// 8. Save custom SMTP configuration and verify it
app.post("/api/notifications/email/save-smtp-config", async (req, res) => {
  const { host, port, user, pass, secure, fromName } = req.body;
  if (!user || !pass) {
    return res.status(400).json({ success: false, message: "Kullanıcı adı/e-posta ve şifre zorunludur." });
  }

  const cleanU = cleanCredential(user);
  const cleanP = cleanCredential(pass).replace(/\s+/g, "");
  const cleanH = cleanHost(host || (cleanU.includes("@gmail.com") ? "smtp.gmail.com" : ""));
  const cleanPort = Number(port) || (cleanH === "smtp.gmail.com" ? 465 : 587);
  const isSecure = secure ?? (cleanPort === 465);

  const testResult = await testSmtpCredentials({
    host: cleanH,
    port: cleanPort,
    user: cleanU,
    pass: cleanP,
    secure: isSecure
  });

  if (!testResult.success) {
    return res.status(400).json({
      success: false,
      message: testResult.message,
      smtpConfigured: false
    });
  }

  // Save valid config
  currentCustomSmtp = {
    host: cleanH,
    port: cleanPort,
    user: cleanU,
    pass: cleanP,
    secure: isSecure,
    fromName: fromName || "Bütçem Pro",
    updatedAt: Date.now()
  };

  saveCustomSmtpToFile();
  console.log(`[SMTP Engine] Custom SMTP configuration updated for ${cleanU} on ${cleanH}:${cleanPort}`);

  res.json({
    success: true,
    message: `✅ SMTP ayarları başarıyla kaydedildi ve doğrulandı (${cleanH}:${cleanPort})! Artık tüm e-postalar bu adres üzerinden canlı iletilecektir.`,
    smtpConfigured: true,
    user: cleanU,
    host: cleanH,
    port: cleanPort
  });
});

// 9. Reset custom SMTP configuration (return to defaults/env)
app.post("/api/notifications/email/reset-smtp-config", (req, res) => {
  currentCustomSmtp = {};
  if (fs.existsSync(SMTP_CONFIG_FILE)) {
    try {
      fs.unlinkSync(SMTP_CONFIG_FILE);
    } catch (e) {}
  }
  console.log("[SMTP Engine] Custom SMTP configuration reset.");
  res.json({ success: true, message: "Özel SMTP ayarları sıfırlandı." });
});

// 10. Get current SMTP status
app.get("/api/notifications/email/smtp-status", (req, res) => {
  const hasCustom = !!(currentCustomSmtp.user && currentCustomSmtp.pass);
  const activeUser = currentCustomSmtp.user || "";
  const activeHost = currentCustomSmtp.host || (activeUser.includes("@gmail.com") ? "smtp.gmail.com" : "");
  const activePort = currentCustomSmtp.port || (activeHost === "smtp.gmail.com" ? 465 : 587);

  // Mask user email for safety (e.g. n***2@gmail.com)
  let maskedUser = "";
  if (activeUser.includes("@")) {
    const [name, domain] = activeUser.split("@");
    const maskedName = name.length > 2 ? `${name[0]}***${name[name.length - 1]}` : `${name[0]}*`;
    maskedUser = `${maskedName}@${domain}`;
  } else if (activeUser) {
    maskedUser = `${activeUser.substring(0, 2)}***`;
  }

  res.json({
    configured: hasCustom,
    source: hasCustom ? "in_app" : "none",
    host: activeHost || null,
    port: activePort,
    user: maskedUser || null,
    rawUser: activeUser || null,
    fromName: currentCustomSmtp.fromName || "Bütçem Pro"
  });
});

// 10.5. Send direct monthly / custom report email
app.post("/api/notifications/email/send-direct", async (req, res) => {
  try {
    const { recipientEmail, subject, htmlContent } = req.body;
    const cleanEmail = (recipientEmail || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return res.status(400).json({ success: false, error: "Geçerli bir alıcı e-posta adresi belirtilmedi." });
    }

    const textContent = htmlContent ? htmlContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "Bütçem Pro Finansal Raporu";

    const mailResult = await sendMailHelper({
      to: cleanEmail,
      subject: subject || "Bütçem Pro: Aylık Finansal Rapor",
      html: htmlContent,
      text: textContent
    });

    return res.json({
      success: mailResult.success,
      delivered: !mailResult.simulated && mailResult.success,
      simulated: mailResult.simulated,
      messageId: mailResult.messageId,
      message: mailResult.simulated
        ? `E-posta ${cleanEmail} için simüle edildi. Canlı teslimat için SMTP bilgilerinizi tanımlayabilirsiniz.`
        : mailResult.success
        ? `Aylık finansal rapor ${cleanEmail} adresine başarıyla gönderildi! 🚀`
        : `Gönderim hatası: ${mailResult.error || "Bilinmeyen hata"}`
    });
  } catch (err: any) {
    console.error("[Email send-direct error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Sunucu hatası" });
  }
});

// 11. Send automated overdue / due today debt alert email
app.post("/api/notifications/email/send-alert", async (req, res) => {
  const { email, debts, installmentDebts, user, analysis: clientAnalysis, isWelcome } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) {
    return res.status(400).json({ error: "E-posta adresi belirtilmedi." });
  }

  const sub = emailSubscribersMap[normalizedEmail];
  const userDebts = (debts && Array.isArray(debts)) ? debts : (sub?.debts || []);
  const userInstDebts = (installmentDebts && Array.isArray(installmentDebts)) ? installmentDebts : (sub?.installmentDebts || []);

  const computedAnalysis = analyzeUserDebts(userDebts, userInstDebts);
  const analysis = clientAnalysis || computedAnalysis;

  const html = generateOverdueEmailHtml(
    normalizedEmail,
    user || sub?.user || "Bütçem Pro Kullanıcısı",
    analysis,
    false,
    !!isWelcome
  );
  const text = generateOverdueEmailText(
    normalizedEmail,
    user || sub?.user || "Bütçem Pro Kullanıcısı",
    analysis,
    false,
    !!isWelcome
  );
  const subject = isWelcome 
    ? `Bütçem Pro: E-posta Bildirimleriniz Aktifleştirildi 🎉`
    : (analysis?.overdueCount > 0)
      ? `🚨 Acil Borç Hatırlatması: ${analysis.overdueCount} Adet Gecikmiş Ödemeniz Bulunuyor!`
      : `📅 Günlük Borç ve Ödeme Özeti: Bugün ${analysis?.dueTodayCount || 0} Adet Ödemeniz Var`;

  const sendResult = await sendMailHelper({
    to: normalizedEmail,
    subject,
    html,
    text
  });

  if (sendResult.success && sub) {
    sub.lastEmailSentAt = Date.now();
    saveEmailSubscribersToFile();
  }

  res.json({
    success: sendResult.success,
    delivered: !sendResult.simulated && sendResult.success,
    simulated: sendResult.simulated,
    messageId: sendResult.messageId,
  });
});

// Background daemon that runs every 10 seconds:
// 1. Checks specific due alarms
// 2. Periodically checks overdue debts & due-today debts (push notifications)
// 3. Periodically checks overdue debts for verified email subscribers (automated email alerts)
setInterval(async () => {
  try {
    const nowTime = Date.now();
    let hasChanges = false;

    // Check verified email subscribers for automated overdue emails (once every 12 hours)
    const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
    for (const [emailKey, sub] of Object.entries(emailSubscribersMap)) {
      if (!sub.verified || (!sub.alertOverdue && !sub.alertDueToday)) continue;

      const lastSent = sub.lastEmailSentAt || 0;
      if (nowTime - lastSent > TWELVE_HOURS_MS) {
        const subDebts = sub.debts || [];
        const subInstDebts = sub.installmentDebts || [];
        const analysis = analyzeUserDebts(subDebts, subInstDebts);
        const { overdueDebts, dueTodayDebts } = analysis;
        const qualifyingOverdue = overdueDebts.filter(d => d.remaining >= (sub.minAmountThreshold || 0));
        const qualifyingDueToday = dueTodayDebts.filter(d => d.amount >= (sub.minAmountThreshold || 0));

        if ((sub.alertOverdue && qualifyingOverdue.length > 0) || (sub.alertDueToday && qualifyingDueToday.length > 0)) {
          console.log(`[Email Alert Engine] Automated background overdue alert triggered for verified subscriber: ${sub.email}`);
          
          const filteredAnalysis = {
            ...analysis,
            overdueDebts: qualifyingOverdue,
            dueTodayDebts: qualifyingDueToday,
            totalOverdueAmount: qualifyingOverdue.reduce((s, d) => s + (Number(d.remaining) || 0), 0),
            totalDueTodayAmount: qualifyingDueToday.reduce((s, d) => s + (Number(d.amount) || 0), 0),
          };

          const html = generateOverdueEmailHtml(
            sub.email,
            sub.user || "Bütçem Pro Kullanıcısı",
            filteredAnalysis,
            false,
            false
          );
          const text = generateOverdueEmailText(
            sub.email,
            sub.user || "Bütçem Pro Kullanıcısı",
            filteredAnalysis,
            false,
            false
          );
          const subject = `${qualifyingOverdue.length > 0 ? `Bütçem Pro: ${qualifyingOverdue.length} Adet Gecikmiş Borç Bildirimi` : "Bütçem Pro: Bugün Vadesi Dolan Ödeme Hatırlatması"}`;
          
          await sendMailHelper({
            to: sub.email,
            subject,
            html,
            text
          });

          sub.lastEmailSentAt = nowTime;
          sub.lastSentDebtSummary = `${qualifyingOverdue.length} gecikmiş, ${qualifyingDueToday.length} bugün vadesi gelen (Toplam Kalan: ₺${analysis.totalActiveDebt})`;
          saveEmailSubscribersToFile();
        }
      }
    }

    // Check 1st of the month automated monthly financial report emails
    const nowCalendar = new Date(nowTime);
    if (nowCalendar.getDate() === 1) {
      const currentMonthKey = `${nowCalendar.getFullYear()}-${String(nowCalendar.getMonth() + 1).padStart(2, "0")}`;
      for (const [emailKey, sub] of Object.entries(emailSubscribersMap)) {
        if (!sub.verified) continue;
        if ((sub as any).lastMonthlyReportMonth === currentMonthKey) continue;

        const prevCal = new Date(nowCalendar.getFullYear(), nowCalendar.getMonth() - 1, 1);
        const prevM = prevCal.getMonth();
        const prevY = prevCal.getFullYear();
        const trMonths = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
        const pName = `${trMonths[prevM]} ${prevY}`;

        console.log(`[Monthly Report Daemon] Automated 1st-of-month report triggered for: ${sub.email} (${pName})`);

        const subAnalysis = analyzeUserDebts(sub.debts || [], sub.installmentDebts || []);
        const reportHtml = generateOverdueEmailHtml(
          sub.email,
          sub.user || "Bütçem Pro Kullanıcısı",
          subAnalysis,
          false,
          false
        );

        await sendMailHelper({
          to: sub.email,
          subject: `Bütçem Pro: ${pName} Dönemi Aylık Finansal Rapor ve Bütçe Denetimi`,
          html: reportHtml,
          text: `Sayın ${sub.user || "Bütçem Pro Kullanıcısı"}, ${pName} dönemi finansal durum ve borç denetim raporunuz hazırlanmıştır.`
        });

        (sub as any).lastMonthlyReportMonth = currentMonthKey;
        saveEmailSubscribersToFile();
      }
    }

    for (const [endpointHash, details] of Object.entries(subscriptionsMap)) {
      if (!details || !details.subscription) continue;

      // --- 1. CHECK SPECIFIC SCHEDULED ALARMS ---
      if (details.alarms && details.alarms.length > 0) {
        const remainingAlarms: any[] = [];
        const triggeredAlarms: any[] = [];

        details.alarms.forEach((alarm) => {
          if (!alarm) return;
          
          let alarmTime = NaN;
          if (alarm.timestamp) {
            alarmTime = Number(alarm.timestamp);
          } else if (alarm.date) {
            try {
              alarmTime = new Date(alarm.date).getTime();
              
              // Secondary Turkish locale parser fallback for "dd.mm.yyyy hh:mm:ss"
              if (isNaN(alarmTime)) {
                const parts = alarm.date.trim().split(" ");
                if (parts.length === 2) {
                  const datePart = parts[0];
                  const timePart = parts[1];
                  let y, m, d;
                  if (datePart.includes(".")) {
                    const dp = datePart.split(".");
                    d = parseInt(dp[0], 10);
                    m = parseInt(dp[1], 10) - 1;
                    y = parseInt(dp[2], 10);
                  } else if (datePart.includes("-")) {
                    const dp = datePart.split("-");
                    y = parseInt(dp[0], 10);
                    m = parseInt(dp[1], 10) - 1;
                    d = parseInt(dp[2], 10);
                  }
                  const tp = timePart.split(":");
                  const hr = parseInt(tp[0], 10) || 0;
                  const min = parseInt(tp[1], 10) || 0;
                  const sec = parseInt(tp[2], 10) || 0;
                  alarmTime = new Date(y, m, d, hr, min, sec).getTime();
                }
              }
            } catch (err) {
              console.error("[Push Server] parse alarm date error:", err);
            }
          }

          if (!isNaN(alarmTime) && alarmTime <= nowTime) {
            // Check if this alarm belongs to an already-paid debt or completed installment
            let isSettled = false;
            if (alarm.debtId) {
              const isInstAlarm = alarm.itemType === "installment"
                || (Number(alarm.id) >= 800000 && Number(alarm.id) < 900000)
                || (typeof alarm.title === "string" && alarm.title.startsWith("Taksit"));
              if (isInstAlarm && Array.isArray(details.installmentDebts)) {
                const mInst = details.installmentDebts.find((i: any) => i && Number(i.id) === Number(alarm.debtId));
                if (mInst && (mInst.isPaid === true || Number(mInst.paidInstallmentCount || 0) >= Number(mInst.installmentCount || 1))) {
                  isSettled = true;
                }
              } else if (!isInstAlarm && Array.isArray(details.debts)) {
                const mDebt = details.debts.find((d: any) => d && Number(d.id) === Number(alarm.debtId));
                if (mDebt && (mDebt.isPaid === true || Number(mDebt.paid || 0) >= Number(mDebt.amount || 0))) {
                  isSettled = true;
                }
              }
            }
            // Only fire if not settled and due within the past 24 hours
            if (!isSettled && (nowTime - alarmTime < 24 * 60 * 60 * 1000)) {
              triggeredAlarms.push(alarm);
            }
            // If it's already in the past, it won't be kept in remainingAlarms
          } else {
            remainingAlarms.push(alarm);
          }
        });

        if (triggeredAlarms.length > 0) {
          hasChanges = true;
          details.alarms = remainingAlarms;

          // Send a high-priority lockscreen push notification for each triggered alarm!
          const isEnSub = details.language === "en";
          for (const alarm of triggeredAlarms) {
            const rawAlarmTitle = alarm.title || (isEnSub ? "Payment / Debt Reminder" : "Ödeme / Borç Hatırlatması");
            const alarmTitle = isEnSub
              ? String(rawAlarmTitle)
                  .replace(/^Borç Son Ödeme Tarihi:\s*/i, "Debt Due Date: ")
                  .replace(/^Taksit Son Ödeme:\s*/i, "Installment Due: ")
                  .replace(/\((\d+)\/(\d+)\.\s*Taksit\)/gi, "(Installment $1/$2)")
              : String(rawAlarmTitle)
                  .replace(/^Debt Due Date:\s*/i, "Borç Son Ödeme Tarihi: ")
                  .replace(/^Installment Due:\s*/i, "Taksit Son Ödeme: ")
                  .replace(/\(Installment\s+(\d+)\/(\d+)\)/gi, "($1/$2. Taksit)");
            const payload = JSON.stringify({
              title: isEnSub ? "Budget Pro: Payment Due! ⏰" : "Bütçem Pro: Ödeme Vakti Geldi! ⏰",
              body: isEnSub
                ? `${alarmTitle} - It's time for your reminder!`
                : `${alarmTitle} - Hatırlatıcı zamanı geldi!`,
              alarmId: alarm.id,
              type: "alarm",
              tag: `alarm-${alarm.id || Date.now()}`,
              action: "alarm-trigger",
              syncTag: "server-cron-sync",
              icon: "/notification-icon.png",
              badge: "/notification-icon.png",
              image: "/notification-icon.png",
              vibrate: [500, 150, 500, 150, 450, 150, 600],
              requireInteraction: true,
              silent: false,
              url: "/?tab=notifications"
            });

            console.log(`[Push Server] Sending high-urgency background alarm push for "${alarmTitle}" to user "${details.user}"`);
            
            try {
              await webpush.sendNotification(details.subscription, payload, {
                headers: {
                  "Urgency": "high",
                  "Topic": `alarm-${alarm.id || "alert"}`
                },
                TTL: 86400 // 24 hours so FCM/Apple holds it if phone was asleep/turned off!
              });
              console.log(`[Push Server] Successfully sent lockscreen push notification for alarm: "${alarmTitle}"`);
            } catch (pushErr: any) {
              console.error(`[Push Server] Error sending push notification. Status code: ${pushErr.statusCode || "unknown"}`);
              if (pushErr.statusCode === 410 || pushErr.statusCode === 404) {
                console.log(`[Push Server] Removing deactivated subscription: ${endpointHash}`);
                delete subscriptionsMap[endpointHash];
                break;
              }
            }
          }
        }
      }

      // --- 2. CHECK OVERDUE DEBTS & DUE TODAY (BACKGROUND PUSH WHEN APP IS CLOSED) ---
      // Dynamically respect user-selected reminder frequency (e.g. 2 hours for 'hourly')
      const freq = details.frequency || "2";
      let periodMs = 12 * 60 * 60 * 1000;
      if (freq === "hourly") periodMs = 2 * 60 * 60 * 1000; // 2 Saatte Bir
      else if (freq === "1") periodMs = 24 * 60 * 60 * 1000;
      else if (freq === "2") periodMs = 12 * 60 * 60 * 1000;
      else if (freq === "3") periodMs = 8 * 60 * 60 * 1000;
      else if (freq === "4") periodMs = 6 * 60 * 60 * 1000;

      const lastOverdueTime = details.lastOverduePushTime || 0;
      const hasDebts = (details.debts && details.debts.length > 0) || (details.installmentDebts && details.installmentDebts.length > 0);

      // Rahatsız etmeme penceresi: 23:00 - 08:30 arası sessiz kal
      const currentHour = new Date().getHours();
      const inQuietHours = currentHour < 8 || currentHour >= 23;

      if (!inQuietHours && hasDebts && (nowTime - lastOverdueTime >= periodMs)) {
        const { overdueDebts, dueTodayDebts, upcomingDebts } = analyzeUserDebts(details.debts || [], details.installmentDebts || []);
        const closeUpcoming = (upcomingDebts || []).filter(d => d.daysLeft <= 3);

        if (overdueDebts.length > 0 || dueTodayDebts.length > 0 || closeUpcoming.length > 0) {
          const isEnSub = details.language === "en";
          const subLocale = isEnSub ? "en-US" : "tr-TR";
          let title = isEnSub ? "Budget Pro: Payment Reminder ⏰" : "Bütçem Pro: Ödeme Hatırlatıcı ⏰";
          let body = "";

          if (overdueDebts.length > 0) {
            const totalOverdue = overdueDebts.reduce((sum, d) => sum + (Number(d.remaining) || 0), 0);
            const topDebt = overdueDebts[0];
            title = isEnSub
              ? `⚠️ Overdue Debt Alert (${overdueDebts.length})`
              : `⚠️ Gecikmiş Borç Uyarısı (${overdueDebts.length} Adet)`;
            body = isEnSub
              ? `You have an overdue debt: "${topDebt.name}" (₺${Math.round(topDebt.remaining).toLocaleString(subLocale)}, ${topDebt.daysLate} days overdue). Total overdue: ₺${Math.round(totalOverdue).toLocaleString(subLocale)}.`
              : `Ödemesi geçen borcunuz var: "${topDebt.name}" (₺${Math.round(topDebt.remaining).toLocaleString(subLocale)}, ${topDebt.daysLate} gün gecikti). Toplam Geciken: ₺${Math.round(totalOverdue).toLocaleString(subLocale)}.`;
          } else if (dueTodayDebts.length > 0) {
            const totalDue = dueTodayDebts.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
            const topDebt = dueTodayDebts[0];
            title = isEnSub
              ? "🚨 You Have a Payment Due Today!"
              : "🚨 Bugün Vadesi Gelen Ödemeniz Var!";
            body = isEnSub
              ? `Payment of ₺${Math.round(topDebt.amount).toLocaleString(subLocale)} for "${topDebt.name}" is due today! Total: ₺${Math.round(totalDue).toLocaleString(subLocale)}.`
              : `"${topDebt.name}" için ₺${Math.round(topDebt.amount).toLocaleString(subLocale)} tutarındaki ödemenizin vadesi bugün! Toplam: ₺${Math.round(totalDue).toLocaleString(subLocale)}.`;
          } else if (closeUpcoming.length > 0) {
            const topUpcoming = closeUpcoming[0];
            title = isEnSub
              ? `⏰ Upcoming Payment: "${topUpcoming.name}"`
              : `⏰ Yaklaşan Ödeme: "${topUpcoming.name}"`;
            body = isEnSub
              ? `Your "${topUpcoming.name}" payment is due in ${topUpcoming.daysLeft} days (₺${Math.round(topUpcoming.remaining).toLocaleString(subLocale)}).`
              : `"${topUpcoming.name}" ödemenize ${topUpcoming.daysLeft} gün kaldı (₺${Math.round(topUpcoming.remaining).toLocaleString(subLocale)}).`;
          }

          const payload = JSON.stringify({
            title,
            body,
            tag: "debt-periodic-" + new Date().toISOString().slice(0, 13),
            action: "trigger-sync",
            syncTag: "server-cron-sync",
            icon: "/notification-icon.png",
            badge: "/notification-icon.png",
            image: "/notification-icon.png",
            url: "/?tab=debts"
          });

          try {
            console.log(`[Push Server] Sending periodic background reminder (sıklık: ${freq}) to user: "${details.user}"`);
            await webpush.sendNotification(details.subscription, payload, {
              headers: { "Urgency": "high" },
              TTL: 86400
            });
            details.lastOverduePushTime = nowTime;
            hasChanges = true;
          } catch (pushErr: any) {
            console.error(`[Push Server] Error sending periodic reminder push:`, pushErr.statusCode || pushErr.message);
            if (pushErr.statusCode === 410 || pushErr.statusCode === 404) {
              delete subscriptionsMap[endpointHash];
              hasChanges = true;
            }
          }
        }
      }
    }

    if (hasChanges) {
      saveSubscriptionsToFile();
    }
  } catch (daemonErr) {
    console.error("[Daemon Guard] Background check error safely caught:", daemonErr);
  }
}, 10000);

// Global Express Error Middleware
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Express Global Error Handler]:", err);
  if (!res.headersSent) {
    res.status(500).json({ error: "Sunucu hatası engellendi", message: err?.message || "Bilinmeyen hata" });
  }
});


// Crawler & AdSense file helper
const serveStaticPlainTextFile = (fileName: string, defaultContent: string, contentType = "text/plain; charset=utf-8") => {
  return (_req: express.Request, res: express.Response) => {
    res.setHeader("Content-Type", contentType);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=3600");

    const possibleFiles = [
      path.join(process.cwd(), "public", fileName),
      path.join(process.cwd(), "dist", fileName),
      path.join(process.cwd(), fileName)
    ];

    for (const fp of possibleFiles) {
      if (fs.existsSync(fp)) {
        try {
          const content = fs.readFileSync(fp, "utf-8");
          return res.status(200).send(content);
        } catch {
          // fallback to next
        }
      }
    }

    return res.status(200).send(defaultContent);
  };
};

// Google AdSense & AdMob Crawler Verification Routes
app.get("/ads.txt", serveStaticPlainTextFile("ads.txt", "google.com, pub-4449700232321088, DIRECT, f08c47fec0942fa0\n"));
app.get("/app-ads.txt", serveStaticPlainTextFile("app-ads.txt", "google.com, pub-4449700232321088, DIRECT, f08c47fec0942fa0\n"));
app.get("/robots.txt", serveStaticPlainTextFile("robots.txt", "User-agent: *\nAllow: /\n\nUser-agent: Mediapartners-Google\nAllow: /\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: https://borctakipyonetimi.github.io/sitemap.xml\n"));
app.get("/sitemap.xml", serveStaticPlainTextFile("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://borctakipyonetimi.github.io/</loc><priority>1.0</priority></url>\n</urlset>', "application/xml; charset=utf-8"));

app.get(privacyPaths, (req, res) => {
  const possibleFiles = [
    path.join(process.cwd(), "dist", "privacy-policy.html"),
    path.join(process.cwd(), "public", "privacy-policy.html"),
    path.join(process.cwd(), "privacy-policy.html")
  ];
  
  for (const fp of possibleFiles) {
    if (fs.existsSync(fp)) {
      return res.sendFile(fp);
    }
  }
  res.status(404).send("Gizlilik politikası dosyası bulunamadı. Lütfen /public/privacy-policy.html dosyasının varlığından emin olun.");
});

// Explicit JSON 404 handler for any unhandled /api/* endpoints (prevents falling through to HTML SPA page)
app.use("/api/*", (req, res) => {
  res.status(404).json({ success: false, error: `API uç noktası bulunamadı: ${req.originalUrl}` });
});

// Global JSON error middleware for any /api errors
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.originalUrl && req.originalUrl.startsWith("/api")) {
    console.error("[API Error Handler]:", err);
    return res.status(err.status || 500).json({
      success: false,
      error: err.message || "Sunucuda beklenmeyen bir API hatası oluştu."
    });
  }
  next(err);
});

// Vite middleware flow
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    let viteInstance: Awaited<ReturnType<typeof createViteServer>> | null = null;
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
      },
      appType: "spa",
    }).then((vite) => {
      viteInstance = vite;
      return vite;
    });

    // Prevent unhandled rejection warning during background initialization
    vitePromise.catch((err) => {
      console.error("[Vite Init Error]", err);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = viteInstance ?? (await vitePromise);
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.on("error", (err: any) => {
    if (err && err.code === "EADDRINUSE") {
      console.error(`[Server Port Conflict] Port ${PORT} is already in use.`);
      process.exit(1);
    } else {
      console.error("[Server Error]", err);
    }
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
