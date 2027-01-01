import { z } from "zod";

// What the school writes about itself: for report cards, and for its public page. The form and the server use the same rules.

/** Someone who runs the school, such as the owner or the principal. */
export type Manager = { name: string; role: string };
export type SchoolDetails = {
  name: string; about: string; address: string; timings: string;
  phone: string; otherPhone: string; email: string; website: string;
  head: string; managers: Manager[]; isPublic: boolean;
  admissionsOpen: boolean; // parents can send the admission form from the public page
};
export const NO_DETAILS: SchoolDetails = {
  name: "", about: "", address: "", timings: "", phone: "", otherPhone: "", email: "", website: "", head: "", managers: [], isPublic: false, admissionsOpen: false,
};
export const MOST_MANAGERS = 12;

const text = (max: number, what: string) => z.string().trim().max(max, `Use ${max} letters or fewer for the ${what}.`);
const phone = z.string().trim().regex(/^[\d\s+()-]*$/, "Use only numbers in the phone numbers.").max(30, "This phone number is too long.");

/** "school.edu.pk" becomes "https://school.edu.pk". Only web addresses, so a link can never run anything. */
const website = z.string().trim().transform((typed, context) => {
  if (!typed) return "";
  const address = /^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[\w.-]+:\d+/.test(typed) ? typed : `https://${typed}`;
  const url = URL.canParse(address) ? new URL(address) : null;
  if (url && /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username && url.href.length <= 200) return url.href;
  context.addIssue({ code: "custom", message: "Type a correct website, like www.school.edu.pk." });
  return z.NEVER;
});

export const schoolDetails = z.object({
  name: z.string().trim().min(2, "Type the school's name.").max(100, "Use 100 letters or fewer for the name."),
  about: text(600, "text about the school"),
  address: text(200, "address"),
  timings: text(100, "school hours"),
  phone,
  otherPhone: phone,
  email: z.union([z.literal(""), z.email().max(254)], "Type a correct email address, or leave it empty."),
  website,
  head: text(60, "principal"),
  managers: z
    .array(z.object({ name: text(60, "name"), role: text(60, "position") }))
    .max(MOST_MANAGERS)
    .transform((all) => all.filter((m) => m.name || m.role))
    .refine((all) => all.every((m) => m.name), "Type the name of everyone who manages the school, or remove the empty row."),
  isPublic: z.boolean(),
  admissionsOpen: z.boolean(),
});
