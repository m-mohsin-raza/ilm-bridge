// Reads one register photo with Gemini and prints what it found. Nothing is saved.
// It uses the made-up class in data/sample, so write those names in the register.
//
// Marks:       npm run scan:photo photo.jpg Maths Fractions 10 2026-12-18
// Attendance:  npm run scan:photo photo.jpg 2026-12-18

import { readFileSync } from "node:fs";
import path from "node:path";
import { scanDetails } from "../src/lib/register";
import { sampleClassList } from "../src/lib/sample-class";
import { readRegister } from "../src/lib/scan-data";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

async function main() {
  const [file, ...rest] = process.argv.slice(2);
  const details = scanDetails.safeParse(
    rest.length === 1
      ? { kind: "attendance", date: rest[0] }
      : { kind: "marks", subject: rest[0], topic: rest[1], total: Number(rest[2]), date: rest[3] },
  );
  const type = TYPES[path.extname(file ?? "").toLowerCase()];
  if (!details.success || !type) {
    console.error("Marks:       npm run scan:photo photo.jpg Maths Fractions 10 2026-12-18");
    console.error("Attendance:  npm run scan:photo photo.jpg 2026-12-18");
    process.exit(1);
  }

  const start = performance.now();
  const rows = await readRegister(details.data, { type, bytes: readFileSync(file) }, sampleClassList());
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  if (!rows) {
    console.log(`Could not read this photo (${seconds}s).`);
    return;
  }
  for (const r of rows) {
    console.log(`${String(r.rollNo).padStart(2)}  ${r.name.padEnd(18)} ${String(r.value ?? "-").padEnd(8)} ${r.unclear ? "Please check" : ""}`);
  }
  console.log(`\n${rows.filter((r) => !r.unclear).length} clear, ${rows.filter((r) => r.unclear).length} to check, ${seconds}s`);
}

main().catch((error) => {
  console.error("Failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
