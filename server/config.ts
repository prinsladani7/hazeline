import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral fallback secret for dev/test if TOKEN_SIGNING_SECRET is not set
const ephemeralSecret = crypto.randomBytes(32).toString('hex');

export const serverConfig = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  cacheTtlSeconds: Math.max(
    60,
    Number(process.env.AIR_QUALITY_CACHE_TTL ?? 600),
  ),
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY?.trim() || '',
  supabaseKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    '',
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  adminToken: process.env.HAZELINE_ADMIN_TOKEN?.trim() || '',
  apiAccessToken: process.env.HAZELINE_API_TOKEN?.trim() || '',
  webhookSecret: process.env.WEBHOOK_SECRET?.trim() || '',
  tokenSigningSecret:
    process.env.TOKEN_SIGNING_SECRET?.trim() || ephemeralSecret,
  backupRetentionDays: Math.max(
    1,
    Number(process.env.BACKUP_RETENTION_DAYS ?? 14),
  ),
};
