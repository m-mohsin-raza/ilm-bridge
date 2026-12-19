import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { z } from "zod";

// Each model has its own free limit. The fast ones answer in about 5 seconds;
// the bigger ones are often busy on the free plan, so they are only the backup.
export const FAST_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
export const BACKUP_MODELS = ["gemini-3.8-flash", "gemini-3.7-flash"] as const;
const BUSY_WAIT_MS = 1_000;

type Options = { timeoutMs?: number; thinking?: ThinkingLevel };

/** Asks the models one after another (list a model twice to retry it) until one gives an answer that fits the schema, or throws. */
export async function askGemini<T>(schema: z.ZodType<T>, contents: Part[], models: readonly string[], options: Options = {}): Promise<T> {
  const { timeoutMs = 20_000, thinking = ThinkingLevel.LOW } = options;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY. Add it to .env.local, or to the Vercel project settings.");
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } } });

  let lastError: unknown;
  for (const model of models) {
    try {
      const { text } = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(schema),
          thinkingConfig: { thinkingLevel: thinking },
        },
      });
      return schema.parse(JSON.parse(text ?? ""));
    } catch (error) {
      lastError = error;
      // A wrong key fails the same way on every model.
      if (error instanceof ApiError && [401, 403].includes(error.status)) throw error;
      if (error instanceof ApiError && error.status === 503) await new Promise((done) => setTimeout(done, BUSY_WAIT_MS));
      console.error(`${model} did not answer:`, error instanceof Error ? error.message.slice(0, 200) : error);
    }
  }
  throw lastError;
}
