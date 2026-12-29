export const PHOTO_BUCKET = "staff-photos";

/** The web address of a staff photo, or null. The file name is random, so nobody can guess it. */
export function photoUrl(path: string | null): string | null {
  return path && `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}
