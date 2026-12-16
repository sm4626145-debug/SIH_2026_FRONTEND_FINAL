import { z } from "zod";

const optionalDate = z.iso.date().nullable();

export const academicResearchProjectSchema = z
  .object({
    title: z.string().trim().min(2).max(191),
    funder: z.string().trim().max(191).nullable(),
    fundingAmount: z.number().positive().max(999_999_999_999.99).nullable(),
    status: z.enum(["ACTIVE", "ON_HOLD", "COMPLETED"]),
    progress: z.number().int().min(0).max(100),
    startsAt: optionalDate,
    endsAt: optionalDate,
    teamSize: z.number().int().min(1).max(1000).nullable(),
  })
  .superRefine((project, context) => {
    if (project.startsAt && project.endsAt && project.endsAt < project.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "The end date must be on or after the start date.",
      });
    }
  });
