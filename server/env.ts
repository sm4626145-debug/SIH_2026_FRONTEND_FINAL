import "dotenv/config";
import { z } from "zod";

const webOriginsSchema = z
  .string()
  .transform((value) => value.split(",").map((origin) => origin.trim()))
  .pipe(z.array(z.string().url()).min(1));

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z.string().url().optional(),
  WEB_ORIGINS: webOriginsSchema.optional(),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
}).transform(({ WEB_ORIGIN, WEB_ORIGINS, ...environment }) => ({
  ...environment,
  WEB_ORIGINS: WEB_ORIGINS ?? [WEB_ORIGIN ?? "http://localhost:8443"],
}));

export const env = environmentSchema.parse(process.env);
