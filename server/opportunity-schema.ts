import { z } from "zod";

const deadlineSchema = z
  .iso
  .date()
  .nullable()
  .optional()
  .refine(
    (value) => !value || value >= new Date().toISOString().slice(0, 10),
    "The deadline cannot be in the past.",
  );

export const opportunitySchema = z.object({
  title: z.string().trim().min(3).max(191),
  kind: z.enum([
    "INTERNSHIP",
    "FULL_TIME",
    "APPRENTICESHIP",
    "PROJECT",
    "FDP",
    "FACULTY_INTERNSHIP",
    "CONSULTANCY",
    "RESEARCH",
  ]),
  description: z.string().trim().min(20).max(10000),
  duration: z.string().trim().max(100).nullable().optional(),
  stipend: z.string().trim().max(100).nullable().optional(),
  location: z.string().trim().max(191).nullable().optional(),
  deadline: deadlineSchema,
  seats: z.number().int().min(1).max(100_000).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
});
