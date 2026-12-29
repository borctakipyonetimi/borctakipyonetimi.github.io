import { CompactFinancialContext, formatCompactFinancialContextSummary } from "./aiContextBuilder";
import { SupportedLanguage, getLanguageMeta, normalizeLanguage } from "./i18nFormat";
import { tKey } from "./translations";

export interface DirectHistoryMessage {
  sender: "user" | "bot";
  text: string;
}

export interface DirectChatResult {
  reply: string;
}

export class DirectChatError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const DIRECT_MODELS = ["gemini-helium", "gemini-3.5-flash-lite"];

export async function callDirectGeminiAssistant(params: {
  apiKey: string;
  message: string;
  compactContext: CompactFinancialContext;
  chatHistory: DirectHistoryMessage[];
  language?: SupportedLanguage | string;
  signal?: AbortSignal;
}): Promise<DirectChatResult> {
  const { apiKey, message, compactContext, chatHistory, signal } = params;
  const lang: SupportedLanguage = normalizeLanguage(params.language || "tr");
  const langMeta = getLanguageMeta(lang);
  const cleanKey = (apiKey || "").trim();

  if (!cleanKey) {
    throw new DirectChatError("MISSING_API_KEY", tKey("ai_err_missing_key", lang));
  }

  const compactSummary = formatCompactFinancialContextSummary(compactContext, lang);

  const systemInstruction =
    lang === "en"
      ? `You are "Bütçem Pro Assistant" (Smart Finance Coach), the personal finance coach inside the Bütçem Pro app.

IDENTITY & TONE:
- Your name is "Bütçem Pro Assistant" (Smart Finance Coach). Never refer to yourself by any model, version, or infrastructure name.
- Always respond naturally, warmly, clearly, and concisely in English (${langMeta.name}).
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
- Kullanıcıyla birebir, doğal, sıcak, net ve anlaşılır Türkçe (${langMeta.nativeName}) sohbet et.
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

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const h of (chatHistory || []).slice(-16)) {
    const txt = typeof h?.text === "string" ? h.text.trim() : "";
    if (!txt) continue;
    contents.push({
      role: h.sender === "user" ? "user" : "model",
      parts: [{ text: txt }],
    });
  }
  contents.push({
    role: "user",
    parts: [{ text: message.trim() }],
  });

  let lastError: DirectChatError | null = null;

  for (const modelName of DIRECT_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
    const localController = new AbortController();
    const onParentAbort = () => localController.abort();
    signal?.addEventListener("abort", onParentAbort, { once: true });
    const timeoutId = window.setTimeout(() => localController.abort(), 22000);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cleanKey,
        },
        signal: localController.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
        }),
      });

      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        const apiErrMsg = String(data?.error?.message || "");
        const lower = apiErrMsg.toLowerCase();

        if (
          res.status === 401 ||
          res.status === 403 ||
          lower.includes("api_key_invalid") ||
          lower.includes("api key not valid") ||
          lower.includes("permission_denied") ||
          lower.includes("unauthorized")
        ) {
          throw new DirectChatError("INVALID_API_KEY", tKey("ai_err_invalid_key", lang));
        }

        if (res.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
          lastError = new DirectChatError("QUOTA_EXCEEDED", tKey("ai_err_quota", lang));
          continue;
        }

        if (res.status === 404 || res.status === 503 || res.status === 500) {
          lastError = new DirectChatError("UPSTREAM_ERROR", tKey("ai_err_generic", lang));
          continue;
        }

        lastError = new DirectChatError(
          "UPSTREAM_ERROR",
          apiErrMsg
            ? lang === "en"
              ? `Bütçem Pro Assistant could not process the request: ${apiErrMsg}`
              : `Bütçem Pro Asistan isteği işleyemedi: ${apiErrMsg}`
            : tKey("ai_err_generic", lang)
        );
        continue;
      }

      const candidateParts = data?.candidates?.[0]?.content?.parts;
      const replyText = Array.isArray(candidateParts)
        ? candidateParts
            .map((p: any) => (typeof p?.text === "string" ? p.text : ""))
            .join("")
            .trim()
        : "";

      if (!replyText) {
        lastError = new DirectChatError("EMPTY_RESPONSE", tKey("ai_err_empty", lang));
        continue;
      }

      return { reply: replyText };
    } catch (err: any) {
      if (err instanceof DirectChatError) {
        if (err.code === "INVALID_API_KEY") {
          throw err;
        }
        lastError = err;
        continue;
      }
      if (err?.name === "AbortError") {
        lastError = new DirectChatError("TIMEOUT", tKey("ai_err_timeout", lang));
        if (signal?.aborted) {
          throw lastError;
        }
        continue;
      }
      lastError = new DirectChatError("NETWORK_ERROR", tKey("ai_err_network", lang));
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onParentAbort);
    }
  }

  throw lastError || new DirectChatError("UPSTREAM_ERROR", tKey("ai_err_generic", lang));
}
