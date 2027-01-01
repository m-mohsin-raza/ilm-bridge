import { z } from "zod";

// What the class teacher writes on a report card.

export const YEAR = "year"; // the report card of the whole year. Otherwise "about" is the id of an exam.
export const MAX_REMARK = 300;
export type Remark = { body: string; teacherName: string; date: string };

/** An empty remark takes the old one off. */
export const remarkForm = z.object({
  about: z.union([z.literal(YEAR), z.guid()]),
  body: z.string().trim().max(MAX_REMARK, `Use ${MAX_REMARK} letters or fewer.`),
});
