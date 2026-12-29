import "server-only";

export const WRONG_PHOTO = { ok: false, error: "This photo cannot be used. Choose another one." } as const;
const MOST_BYTES = 500_000; // the browser makes it much smaller

/** The photo of a person from a form. null: no photo. "wrong": not a small JPEG. */
export async function checkPhoto(input: FormData): Promise<File | null | "wrong"> {
  const photo = input.get("photo");
  if (photo === null) return null;
  if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size > MOST_BYTES) return "wrong";
  const [a, b, c] = new Uint8Array(await photo.slice(0, 3).arrayBuffer()); // how every JPEG starts
  return a === 0xff && b === 0xd8 && c === 0xff ? photo : "wrong";
}
