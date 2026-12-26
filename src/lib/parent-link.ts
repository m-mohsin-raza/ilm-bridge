import "server-only";
import { randomBytes } from "node:crypto";

const LINK_HOURS = 48; // how long a phone that was never used before can open the link

export const newLinkEnd = () => new Date(Date.now() + LINK_HOURS * 60 * 60 * 1000).toISOString();

/** A new link that can be opened for 48 hours. Save it to the student to stop the old one. */
export const newLink = () => ({ parent_token: randomBytes(12).toString("hex"), link_expires_at: newLinkEnd(), link_tries: 0 });
