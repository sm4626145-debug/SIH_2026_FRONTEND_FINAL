import { z } from "zod";

const packageLpaSchema = z.number().min(0.01).max(1000).nullable().optional();

export const academicPlacementReportSchema = z
  .object({
    reportingYear: z.number().int().min(2000).max(2100),
    department: z.string().trim().min(2).max(191),
    cohortSize: z.number().int().min(0).max(10_000_000),
    placedCount: z.number().int().min(0).max(10_000_000),
    averagePackageLpa: packageLpaSchema,
    highestPackageLpa: packageLpaSchema,
  })
  .superRefine((report, context) => {
    if (report.placedCount > report.cohortSize) {
      context.addIssue({
        code: "custom",
        path: ["placedCount"],
        message: "Placed count cannot exceed cohort size.",
      });
    }
    if (
      report.averagePackageLpa != null &&
      report.highestPackageLpa != null &&
      report.highestPackageLpa < report.averagePackageLpa
    ) {
      context.addIssue({
        code: "custom",
        path: ["highestPackageLpa"],
        message: "Highest package cannot be lower than average package.",
      });
    }
  });
