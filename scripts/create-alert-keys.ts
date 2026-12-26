// Makes the two keys for free phone alerts and keeps them in .env.local (never committed). Safe to re-run.
// Use the same two keys on Vercel. New keys turn alerts off on every phone. Run: npm run alerts:keys

import { config } from "dotenv";
import { appendFileSync, readFileSync } from "node:fs";
import { generateVAPIDKeys } from "web-push";

config({ path: ".env.local", quiet: true });

if (process.env.ALERT_PUBLIC_KEY && process.env.ALERT_PRIVATE_KEY) {
  console.log("The alert keys are already in .env.local.");
} else {
  const { publicKey, privateKey } = generateVAPIDKeys();
  const text = readFileSync(".env.local", "utf8");
  appendFileSync(".env.local", `${text.endsWith("\n") ? "" : "\n"}ALERT_PUBLIC_KEY=${publicKey}\nALERT_PRIVATE_KEY=${privateKey}\n`);
  console.log("Saved ALERT_PUBLIC_KEY and ALERT_PRIVATE_KEY in .env.local. Add the same two to Vercel.");
}
