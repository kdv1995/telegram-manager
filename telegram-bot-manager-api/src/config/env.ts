import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  CORS_ORIGIN: z
    .string()
    .min(1, 'CORS_ORIGIN is required')
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  AUTO_START_BOTS: z.coerce.boolean().default(false),
  WEBHOOK_BASE_URL: z.string().url().optional(),
  WEBHOOK_SECRET_TOKEN: z.string().min(10).optional(),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production' && !data.WEBHOOK_BASE_URL) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'WEBHOOK_BASE_URL is required in production to register Telegram webhooks',
      path: ['WEBHOOK_BASE_URL'],
    });
  }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map(({ path, message }) => `${path.join('.') || 'unknown'}: ${message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }

  return parsed.data;
}
