import { z } from "zod";

export const learningProgramSchema = z.object({
  title: z.string().trim().min(3).max(191),
  type: z.enum(["CERTIFICATION", "COURSE", "MENTORSHIP", "WORKSHOP"]),
  description: z.string().trim().min(20).max(3000),
  duration: z.string().trim().min(1).max(100),
  seats: z.number().int().min(1).max(100_000),
  skills: z
    .array(z.string().trim().min(1).max(80))
    .min(1)
    .max(50)
    .superRefine((skills, context) => {
      const seen = new Set<string>();
      skills.forEach((skill, index) => {
        const normalized = skill.toLowerCase();
        if (seen.has(normalized)) {
          context.addIssue({
            code: "custom",
            path: [index],
            message: "Each skill may only be added once per program.",
          });
        }
        seen.add(normalized);
      });
    }),
});
