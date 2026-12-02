/**
 * Claude sağlayıcısı (CITA_AI_PROVIDER=anthropic, ANTHROPIC_API_KEY sunucuda).
 * Karma model (maliyet kararı):
 * - Çita sohbeti: claude-haiku-5-5 (ucuz, hızlı)
 * - Fotoğraf ipucu/tam çözüm, tekrar soruları, bağımsız çözüm, web araması: claude-sonnet-5-5
 * - Ortam değişkeniyle değiştirilebilir: CITA_MODEL_CHAT, CITA_MODEL_SOLVE
 * - Yapılandırılmış çıktı (beta.messages.parse + Zod)
 * - Sunucu tarafı ret yedeği (fallbacks "default") yalnızca Sonnet'te; Haiku 5.5'te
 *   sunucu yedeği yoktur, parametre gönderilmez.
 * - Ret (refusal) ya da şema dışı çıktıda güvenli hata fırlatılır; çağıran
 *   kullanıcıya uydurma içerik göstermez.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { ChatReply, IndependentAnswers, PhotoHint, PhotoSolution, ReviewItems } from "./schemas";
import { AiUnavailableError, chatSystem, hintSystem, similarSystem, solutionSystem } from "./prompts";
import type { AiProvider, Image, StudentContext, WebResult } from "./types";

export { AiUnavailableError };

const CHAT_MODEL = process.env.CITA_MODEL_CHAT || "claude-haiku-5-5";
const SOLVE_MODEL = process.env.CITA_MODEL_SOLVE || "claude-sonnet-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
/** Sunucu tarafı ret yedeğini destekleyen modeller (Haiku 5.5 desteklemez). */
const supportsFallback = (model: string) => !model.startsWith("claude-haiku");

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic" as const;
  private readonly apiKey: string | undefined;
  private _client: Anthropic | null = null;

  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    this.apiKey = apiKey;
  }

  /**
   * Kimlik: ANTHROPIC_API_KEY varsa o (canlı sunucu); yoksa SDK geliştirici makinesindeki
   * 'ant auth login' oturumunu kullanır (anahtar gerekmez). İkisi de yoksa istek
   * AuthenticationError verir; parse() bunu güvenli hataya çevirir, hak iade edilir.
   */
  private get client(): Anthropic {
    return (this._client ??= new Anthropic({ ...(this.apiKey ? { apiKey: this.apiKey } : {}), maxRetries: 2, timeout: 90_000 }));
  }

  /** Kimlik/erişim hatalarını güvenli hataya çevirir (kullanıcıya 'Çita şu an cevap veremiyor'). */
  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        console.error("[cita-ai] kimlik doğrulanamadı: ANTHROPIC_API_KEY ya da 'ant auth login' gerekli");
        throw new AiUnavailableError("Yapay zekâ kimliği yok");
      }
      if (e instanceof Error && /credential|api key|apiKey/i.test(e.message)) throw new AiUnavailableError("Yapay zekâ kimliği yok");
      throw e;
    }
  }

  private async parse<S extends z.ZodType>(
    schema: S,
    system: string,
    content: Anthropic.Beta.Messages.BetaContentBlockParam[] | string,
    history: { role: "user" | "assistant"; content: string }[] = [],
    effort: "low" | "medium" | "high" = "medium",
    model: string = SOLVE_MODEL
  ): Promise<z.infer<S>> {
    const response = await this.call(() => this.client.beta.messages.parse({
      model,
      max_tokens: 16000,
      ...(supportsFallback(model) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
      system,
      output_config: { effort, format: betaZodOutputFormat(schema) },
      messages: [...history.map((h) => ({ role: h.role, content: h.content })), { role: "user", content }],
    }));
    // Maliyet takibi için kullanım (kişisel veri yok).
    console.info("[cita-ai]", JSON.stringify({ model: response.model, in: response.usage.input_tokens, out: response.usage.output_tokens, cacheRead: response.usage.cache_read_input_tokens ?? 0 }));
    if (response.stop_reason === "refusal") throw new AiUnavailableError("Model bu isteği yanıtlamadı.");
    if (response.stop_reason === "max_tokens") throw new AiUnavailableError("Yanıt yarıda kesildi.");
    if (!response.parsed_output) throw new AiUnavailableError("Yapılandırılmış çıktı alınamadı.");
    return response.parsed_output as z.infer<S>;
  }

  async chat(ctx: StudentContext, message: string) {
    return this.parse(
      ChatReply,
      chatSystem(ctx),
      message,
      ctx.history.slice(-12),
      "medium",
      CHAT_MODEL
    );
  }

  private imageBlock(image: Image): Anthropic.Beta.Messages.BetaContentBlockParam {
    return { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } };
  }

  async photoHint(ctx: Pick<StudentContext, "track" | "focus">, image: Image) {
    return this.parse(
      PhotoHint,
      hintSystem(ctx),
      [this.imageBlock(image), { type: "text", text: "Bu soruda ipucu ver." }],
      [],
      "medium"
    );
  }

  async photoSolution(ctx: Pick<StudentContext, "track" | "focus">, image: Image | null, questionText: string) {
    const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
    if (image) content.push(this.imageBlock(image));
    content.push({ type: "text", text: `Soru metni:\n${questionText}\n\nAdım adım çöz ve sonucu kontrol et.` });
    return this.parse(
      PhotoSolution,
      solutionSystem(ctx),
      content,
      [],
      "high"
    );
  }

  async similarItems(input: { track: string; subject: string; topic: string | null; questionText: string; skill: string; errorType: string | null }) {
    return this.parse(
      ReviewItems,
      similarSystem(input.track),
      JSON.stringify(input),
      [],
      "high"
    );
  }

  async solveIndependently(items: { prompt: string; choices: string[] }[]) {
    const out = await this.parse(
      IndependentAnswers,
      "Her soruyu bağımsız olarak çöz ve yalnızca doğru şıkkın metnini, choices içindeki değerle birebir aynı biçimde, sırayla döndür.",
      JSON.stringify(items),
      [],
      "high"
    );
    return out.answers;
  }

  async webSearch(query: string): Promise<WebResult[]> {
    const response = await this.client.beta.messages.create({
      model: SOLVE_MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low" },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "TR" } }],
      messages: [{ role: "user", content: `Türkçe ücretsiz çalışma kaynağı ara: ${query}. Resmî (MEB/ÖSYM/EBA) ve eğitim sitelerini tercih et.` }],
    });
    // Yalnızca aracın gerçekten döndürdüğü sonuçları kullan (uydurma bağlantı yok).
    const results: WebResult[] = [];
    for (const block of response.content) {
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const r of block.content) {
          if (r.type === "web_search_result" && /^https?:\/\//.test(r.url)) results.push({ title: r.title, url: r.url });
        }
      }
    }
    const seen = new Set<string>();
    return results.filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true))).slice(0, 5);
  }
}
