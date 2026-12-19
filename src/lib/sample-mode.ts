/**
 * True only with `npm run dev` and no Supabase address in .env.local.
 * Screens can then be built with sample data and no keys.
 * Never true in a build, so the live site always needs a real login.
 */
export const sampleMode = process.env.NODE_ENV === "development" && !process.env.NEXT_PUBLIC_SUPABASE_URL;
