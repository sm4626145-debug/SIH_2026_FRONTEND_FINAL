import { z } from "zod";

export const academicRecognitionSchema = z
  .object({
    type: z.enum(["AWARD", "MEMBERSHIP", "PATENT"]),
    title: z.string().trim().min(2).max(191),
    organization: z.string().trim().max(191).nullable(),
    year: z.number().int().min(1900).max(2100),
    referenceNumber: z.string().trim().max(100).nullable(),
    status: z.string().trim().max(100).nullable(),
  })
  .superRefine((recognition, context) => {
    if (
      recognition.type !== "PATENT" &&
      !recognition.organization
    ) {
      context.addIssue({
        code: "custom",
        path: ["organization"],
        message: "An organization is required for awards and memberships.",
      });
    }

    if (recognition.type !== "PATENT" && recognition.status) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "Status is only used for patents.",
      });
    }
  });
