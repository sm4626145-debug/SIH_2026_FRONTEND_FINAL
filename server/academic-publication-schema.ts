import { z } from "zod";

export const academicPublicationSchema = z.object({
  title: z.string().trim().min(2).max(191),
  venue: z.string().trim().min(2).max(191),
  year: z.number().int().min(1900).max(2100),
  citations: z.number().int().min(0).max(10_000_000),
  status: z.enum(["PUBLISHED", "UNDER_REVIEW", "PREPRINT"]),
});
