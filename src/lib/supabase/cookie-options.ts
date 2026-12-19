/** Login cookies: page scripts cannot read them, and the live site sends them over HTTPS only. */
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
