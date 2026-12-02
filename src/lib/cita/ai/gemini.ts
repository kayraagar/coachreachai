/**
 * Gemini sağlayıcısı (CITA_AI_PROVIDER=gemini, GEMINI_API_KEY sunucuda).
 * Geliştirme/test için ücretsiz katmanla kullanılır; canlıda Claude önerilir.
 * - Model: GEMINI_MODEL (varsayılan 'gemini-flash-latest' takma adı)
 * - Yapılandırılmış çıktı: JSON şeması + sunucuda Zod doğrulaması; şema dışı
 *   çıktı kullanıcıya gösterilmez, güvenli hata fırlatılır.
 * - Not: Ücretsiz katmanda Google içerikleri ürün geliştirmede kullanabilir;
 *   gerçek öğrenci verisiyle canlıda kullanılmamalı.
 */
import { z } from "zod";
import { ChatReply, IndependentAnswers, PhotoHint, PhotoSolution, ReviewItems } from "./schemas";
import { AiUnavailableError, chatSystem, hintSystem, similarSystem, solutionSystem } from "./prompts";
import type { AiProvider, Image, StudentContext, WebResult } from "./types";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };
type Content = { role: "user" | "model"; parts: Part[] };

export class GeminiProvider implements AiProvider {
  readonly name = "gemini" as const;
  private readonly apiKey = process.env.GEMINI_API_KEY;
  private readonly model = process.env.GEMINI_MODEL || "gemini-flash-latest";

  private async call(body: Record<string, unknown>): Promise<Response> {
    return fetch(`${BASE}/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey ?? "" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
  }

  private async parse<S extends z.ZodType>(schema: S, system: string, parts: Part[], history: StudentContext["history"] = []): Promise<z.infer<S>> {
    if (!this.apiKey) throw new AiUnavailableError("GEMINI_API_KEY tanımlı değil");
    const jsonSchema = z.toJSONSchema(schema, { target: "draft-7" });
    const contents: Content[] = [
      ...history.map((h): Content => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.content }] })),
      { role: "user", parts },
    ];
    const base = {
      systemInstruction: { parts: [{ text: `${system}\n\nYalnızca şu JSON şemasına uyan tek bir JSON nesnesi döndür:\n${JSON.stringify(jsonSchema)}` }] },
      contents,
    };
    let res = await this.call({ ...base, generationConfig: { responseMimeType: "application/json", responseJsonSchema: jsonSchema } });
    // Şema alanını desteklemeyen modelde yalnızca JSON modu (şema sistem talimatında).
    if (res.status === 400) res = await this.call({ ...base, generationConfig: { responseMimeType: "application/json" } });
    if (!res.ok) {
      console.error("[cita-gemini]", res.status, (await res.text().catch(() => "")).slice(0, 300));
      throw new AiUnavailableError(res.status === 429 ? "Ücretsiz model kotası doldu." : "Model yanıt vermedi.");
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[] };
    const cand = data.candidates?.[0];
    if (!cand || cand.finishReason === "SAFETY") throw new AiUnavailableError("Model bu isteği yanıtlamadı.");
    if (cand.finishReason === "MAX_TOKENS") throw new AiUnavailableError("Yanıt yarıda kesildi.");
    const text = (cand.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
    let raw: unknown;
    try {
      raw = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      throw new AiUnavailableError("Yapılandırılmış çıktı alınamadı.");
    }
    const out = schema.safeParse(raw);
    if (!out.success) throw new AiUnavailableError("Yapılandırılmış çıktı şemaya uymadı.");
    return out.data as z.infer<S>;
  }

  private img(image: Image): Part {
    return { inline_data: { mime_type: image.mediaType, data: image.base64 } };
  }

  chat(ctx: StudentContext, message: string) {
    return this.parse(ChatReply, chatSystem(ctx), [{ text: message }], ctx.history.slice(-12));
  }

  photoHint(ctx: Pick<StudentContext, "track" | "focus">, image: Image) {
    return this.parse(PhotoHint, hintSystem(ctx), [this.img(image), { text: "Bu soruda ipucu ver." }]);
  }

  photoSolution(ctx: Pick<StudentContext, "track" | "focus">, image: Image | null, questionText: string) {
    const parts: Part[] = image ? [this.img(image)] : [];
    parts.push({ text: `Soru metni:\n${questionText}\n\nAdım adım çöz ve sonucu kontrol et.` });
    return this.parse(PhotoSolution, solutionSystem(ctx), parts);
  }

  similarItems(input: { track: string; subject: string; topic: string | null; questionText: string; skill: string; errorType: string | null }) {
    return this.parse(ReviewItems, similarSystem(input.track), [{ text: JSON.stringify(input) }]);
  }

  async solveIndependently(items: { prompt: string; choices: string[] }[]) {
    const out = await this.parse(
      IndependentAnswers,
      "Her soruyu bağımsız olarak çöz ve yalnızca doğru şıkkın metnini, choices içindeki değerle birebir aynı biçimde, sırayla döndür.",
      [{ text: JSON.stringify(items) }]
    );
    return out.answers;
  }

  /** Ücretsiz modelde web araması yok: kaynaklar yalnızca ekip kataloğundan gelir. */
  async webSearch(): Promise<WebResult[]> {
    return [];
  }
}
