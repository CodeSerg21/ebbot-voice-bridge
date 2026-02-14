import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  TWILIO_ACCOUNT_SID: z.string().min(1),
  TWILIO_AUTH_TOKEN: z.string().min(1),
  TWILIO_PHONE_NUMBER: z.string().min(1),
  ELEVENLABS_API_KEY: z.string().min(1),
  ELEVENLABS_VOICE_ID_SV: z.string().min(1),
  ELEVENLABS_VOICE_ID_EN: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().min(1),
  MIDDLEWARE_URL: z.string().url().default('https://ebbot-voice-middleware.fly.dev'),
  MIDDLEWARE_API_KEY: z.string().min(1),
  TRANSFER_NUMBER: z.string().default('+46XXXXXXXXX'),
  PORT: z.coerce.number().default(3001),
  PUBLIC_URL: z.string().url().default('http://localhost:3001'),
});

export type Config = z.infer<typeof EnvSchema>;

function loadConfig(): Config {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment configuration:');
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }
  return result.data;
}

export const config = loadConfig();
