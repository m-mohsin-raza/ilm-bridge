// Quick check that free Urdu text-to-speech works.
// Run: npx tsx scripts/test-urdu-voice.ts
// Output: scripts/output/urdu-test.mp3
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { mkdirSync } from "node:fs";
import path from "node:path";

const text =
  "السلام علیکم۔ علی آج اسکول سے غیر حاضر تھا۔ ریاضی کے ٹیسٹ میں اس کے بیس میں سے بارہ نمبر آئے ہیں۔";

async function main() {
  const outDir = path.join(process.cwd(), "scripts", "output");
  mkdirSync(outDir, { recursive: true });

  const tts = new MsEdgeTTS();
  // Urdu (Pakistan) voices: ur-PK-UzmaNeural (female), ur-PK-AsadNeural (male)
  await tts.setMetadata("ur-PK-UzmaNeural", OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioFilePath } = await tts.toFile(outDir, text);
  console.log("Saved:", audioFilePath);
  tts.close();
}

main().catch((err) => {
  console.error("Urdu voice test failed:", err);
  process.exit(1);
});
