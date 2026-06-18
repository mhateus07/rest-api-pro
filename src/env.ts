import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(3333),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  JWT_SECRET: z.string().min(20),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().url().optional(),
});

export const env = envSchema.parse(process.env);
