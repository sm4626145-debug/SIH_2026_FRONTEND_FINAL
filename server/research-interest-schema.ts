import { z } from "zod";

export const researchInterestSchema = z.object({
  message: z.string().trim().min(10).max(2000),
});

export const researchInterestDecisionSchema = z.object({
  status: z.enum(["ACCEPTED", "DECLINED"]),
});
