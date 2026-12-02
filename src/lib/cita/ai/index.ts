import "server-only";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { TestProvider } from "./test-provider";
import type { AiProvider } from "./types";

let cached: AiProvider | null = null;

/** CITA_AI_PROVIDER=anthropic → Claude; gemini → Gemini (ücretsiz katman, geliştirme); aksi hâlde açıkça işaretli test sağlayıcısı. */
export function aiProvider(): AiProvider {
  if (cached) return cached;
  const p = process.env.CITA_AI_PROVIDER;
  cached = p === "anthropic" ? new AnthropicProvider() : p === "gemini" ? new GeminiProvider() : new TestProvider();
  return cached;
}

export { AiUnavailableError } from "./prompts";
export type { AiProvider, StudentContext, Image, WebResult } from "./types";
