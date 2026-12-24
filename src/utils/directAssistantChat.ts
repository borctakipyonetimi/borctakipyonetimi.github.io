import { CompactFinancialContext, formatCompactFinancialContextSummary } from "./aiContextBuilder";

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
  signal?: AbortSignal;
}): Promise<DirectChatResult> {
  const { apiKey, message, compactContext, chatHistory, signal } = params;
  const cleanKey = (apiKey || "").trim();

  if (!cleanKey) {
    throw new DirectChatError(
      "MISSING_API_KEY",
      "Bütçem Pro Asistan'ın yanıt verebilmesi için bir API anahtarı gerekiyor. Aşağıdaki Yapay Zekâ Motor Ayarları bölümünden kendi anahtarınızı kaydedebilirsiniz."
    );
  }

  const compactSummary = formatCompactFinancialContextSummary(compactContext);

  const systemInstruction = `Sen "Bütçem Pro" uygulamasının kişisel finans koçu "Bütçem Pro Asistan"sın.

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
          throw new DirectChatError(
            "INVALID_API_KEY",
            "API anahtarı geçersiz, süresi dolmuş veya yetkisiz görünüyor. Lütfen Yapay Zekâ Motor Ayarları bölümünden anahtarınızı kontrol edin."
          );
        }

        if (res.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
          lastError = new DirectChatError(
            "QUOTA_EXCEEDED",
            "API kullanım kotası şimdilik dolmuş görünüyor. Biraz bekleyip tekrar deneyebilir veya anahtar planınızı kontrol edebilirsiniz."
          );
          continue;
        }

        if (res.status === 404 || res.status === 503 || res.status === 500) {
          lastError = new DirectChatError(
            "UPSTREAM_ERROR",
            "Bütçem Pro Asistan'a şu an ulaşılamıyor. Lütfen birkaç saniye sonra tekrar deneyin."
          );
          continue;
        }

        lastError = new DirectChatError(
          "UPSTREAM_ERROR",
          apiErrMsg
            ? `Bütçem Pro Asistan isteği işleyemedi: ${apiErrMsg}`
            : "Bütçem Pro Asistan şu an yanıt veremedi. Lütfen tekrar deneyin."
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
        lastError = new DirectChatError(
          "EMPTY_RESPONSE",
          "Asistandan boş yanıt döndü. Lütfen sorunuzu tekrar göndermeyi deneyin."
        );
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
        lastError = new DirectChatError(
          "TIMEOUT",
          "Yanıt süresi zaman aşımına uğradı. Lütfen tekrar deneyin."
        );
        if (signal?.aborted) {
          throw lastError;
        }
        continue;
      }
      lastError = new DirectChatError(
        "NETWORK_ERROR",
        "Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin."
      );
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onParentAbort);
    }
  }

  throw (
    lastError ||
    new DirectChatError(
      "UPSTREAM_ERROR",
      "Bütçem Pro Asistan şu an yanıt veremedi. Lütfen tekrar deneyin."
    )
  );
}
