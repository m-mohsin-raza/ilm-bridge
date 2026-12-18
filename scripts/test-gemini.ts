// Checks the Gemini API key: lists available Flash models and sends one short request.
// Run: npm run test:gemini

import { config } from "dotenv";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

config({ path: path.join(process.cwd(), ".env.local") });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY in .env.local");
  process.exit(1);
}

async function main() {
  const ai = new GoogleGenAI({ apiKey });

  const flash: string[] = [];
  const pager = await ai.models.list();
  for await (const m of pager) {
    const name = m.name?.replace("models/", "") ?? "";
    const canGenerate = m.supportedActions?.includes("generateContent");
    if (canGenerate && name.includes("flash") && !name.includes("tts") && !name.includes("image")) flash.push(name);
  }
  console.log("Flash models on this key:", flash.join(", ") || "(none found)");

  // Newest stable "gemini-X.Y-flash" first, then the lite versions; GEMINI_MODEL overrides.
  const version = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? "0");
  const stable = flash.filter((n) => /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n));
  const ordered = [
    ...stable.filter((n) => !n.includes("lite")).sort((a, b) => version(b) - version(a)),
    ...stable.filter((n) => n.includes("lite")).sort((a, b) => version(b) - version(a)),
  ];
  const candidates = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ordered;

  for (const model of candidates) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents:
          "Write one short, friendly sentence in Urdu script for a parent: their son Ali scored 3 out of 10 in a Fractions quiz.",
      });
      console.log(`Model used: ${model}  <- put this in .env.local as GEMINI_MODEL`);
      console.log("Reply:", res.text);
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  ${model} not usable: ${msg.slice(0, 120)}`);
    }
  }
  console.error("No Flash model worked with this key.");
  process.exit(1);
}

main().catch((err) => {
  console.error("Gemini test failed:", err?.message ?? err);
  process.exit(1);
});
