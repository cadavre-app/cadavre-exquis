/**
 * Configuration from environment variables. See .env.example for documentation.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, '../../..');

/** Loads a .env file from the repository root without overriding real env vars. */
function loadDotEnv(): void {
  const file = resolve(REPO_ROOT, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    const key = m[1]!;
    let value = m[2]!;
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadDotEnv();

// Values pasted into a password manager easily carry stray spaces (a leading space in
// SMTP_URL made nodemailer reject it), so every value is trimmed.
const env: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(process.env).map(([k, v]) => [k, v?.trim()]),
);
const isProduction = env.NODE_ENV === 'production';

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

export interface OAuthProviderConfig {
  clientId: string;
  clientSecret: string;
}

export interface Config {
  isProduction: boolean;
  port: number;
  host: string;
  /** Public base URL of the app, used in emails, OAuth callbacks and share links. */
  publicUrl: string;
  /** Base URL for invite links (may be a short domain such as https://cadavre.app). */
  inviteBaseUrl: string;
  databaseUrl: string | null;
  dataDir: string;
  webDistDir: string;
  /**
   * Where users can get the source code of the running version (AGPL-3.0,
   * section 13). Shown in the app's settings. Set it when you run a modified version.
   */
  sourceUrl: string | null;
  /** Operator of this instance, named in the privacy policy as controller (GDPR Art. 13). */
  operator: { name: string; address: string; email: string } | null;
  /** Login emails that may open admin tools (e.g. the creature tuning page). Lower case. */
  adminEmails: string[];
  devLogin: boolean;
  devSeed: boolean;
  sweepIntervalMs: number;
  /** Max email login requests per IP in 10 minutes. */
  emailLoginLimit: number;
  smtp: { url: string; from: string; dkim: DkimConfig | null } | null;
  vapid: { publicKey: string; privateKey: string; subject: string } | null;
  vapidSubject: string;
  oauth: {
    google: OAuthProviderConfig | null;
    microsoft: (OAuthProviderConfig & { tenant: string }) | null;
    facebook: OAuthProviderConfig | null;
    apple: { clientId: string; teamId: string; keyId: string; privateKey: string } | null;
  };
}

/** DKIM signing options in the shape nodemailer expects. */
export interface DkimConfig {
  domainName: string;
  keySelector: string;
  privateKey: string;
}

/**
 * Accepts a private key as PEM (real or \\n-escaped line breaks) or as the bare
 * base64 body of a PKCS#8 key on one line, which is easier to keep in a
 * password manager or an env file.
 */
export function normalizePrivateKey(value: string): string {
  const key = value.trim().replace(/\\n/g, '\n');
  if (key.includes('-----BEGIN')) return key;
  const body = key.replace(/\s+/g, '');
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----\n`;
}

/** Domain of the address in a From header such as "Name <user@example.org>". */
export function domainOfAddress(from: string): string | null {
  const m = /@([^\s>]+)>?\s*$/.exec(from.trim());
  return m ? m[1]!.toLowerCase() : null;
}

/** DKIM config from DKIM_PRIVATE_KEY, DKIM_SELECTOR and DKIM_DOMAIN (default: domain of SMTP_FROM). */
export function dkimFromEnv(vars: NodeJS.ProcessEnv, smtpFrom: string): DkimConfig | null {
  if (!vars.DKIM_PRIVATE_KEY) return null;
  const domainName = vars.DKIM_DOMAIN || domainOfAddress(smtpFrom);
  if (!domainName) throw new Error('DKIM_PRIVATE_KEY is set, but no DKIM_DOMAIN and no domain in SMTP_FROM.');
  return {
    domainName,
    keySelector: vars.DKIM_SELECTOR || 'cadavre',
    privateKey: normalizePrivateKey(vars.DKIM_PRIVATE_KEY),
  };
}

function pair(id: string | undefined, secret: string | undefined): OAuthProviderConfig | null {
  return id && secret ? { clientId: id, clientSecret: secret } : null;
}

function smtpFromEnv(url: string, from: string): NonNullable<Config['smtp']> {
  return { url, from, dkim: dkimFromEnv(env, from) };
}

export function loadConfig(overrides: Partial<Config> = {}): Config {
  const port = Number(env.PORT ?? 3000);
  // In development the Vite dev server (5173) serves the app; with --serve-web or in
  // production the API server serves the built app itself.
  const servesWeb = isProduction || process.argv.includes('--serve-web');
  const publicUrl = (env.PUBLIC_URL ?? (servesWeb ? `http://localhost:${port}` : 'http://localhost:5173')).replace(
    /\/$/,
    '',
  );
  const config: Config = {
    isProduction,
    port,
    host: env.HOST ?? (isProduction ? '0.0.0.0' : '127.0.0.1'),
    publicUrl,
    inviteBaseUrl: (env.INVITE_BASE_URL ?? publicUrl).replace(/\/$/, ''),
    databaseUrl: env.DATABASE_URL || null,
    dataDir: resolve(REPO_ROOT, env.DATA_DIR ?? 'data'),
    webDistDir: resolve(REPO_ROOT, 'apps/web/dist'),
    sourceUrl: env.SOURCE_URL || null,
    adminEmails: (env.ADMIN_EMAILS ?? '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
    operator:
      env.OPERATOR_NAME && env.OPERATOR_EMAIL
        ? {
            name: env.OPERATOR_NAME,
            // Lines separated by "|" or "\n" so the address fits in one env var.
            address: (env.OPERATOR_ADDRESS ?? '').replace(/\\n|\|/g, '\n').trim(),
            email: env.OPERATOR_EMAIL.replace(/[,;]+$/, ''),
          }
        : null,
    devLogin: bool(env.DEV_LOGIN, !isProduction),
    devSeed: bool(env.DEV_SEED, !isProduction),
    sweepIntervalMs: Number(env.SWEEP_INTERVAL_MS ?? 5000),
    emailLoginLimit: Number(env.EMAIL_LOGIN_LIMIT ?? 10),
    smtp: env.SMTP_URL ? smtpFromEnv(env.SMTP_URL, env.SMTP_FROM ?? 'Cadavre Exquis <noreply@localhost>') : null,
    vapid:
      env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
        ? {
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY,
            subject: env.VAPID_SUBJECT ?? 'mailto:admin@localhost',
          }
        : null,
    vapidSubject: env.VAPID_SUBJECT ?? 'mailto:admin@localhost',
    oauth: {
      google: pair(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET),
      microsoft:
        env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET
          ? {
              clientId: env.MICROSOFT_CLIENT_ID,
              clientSecret: env.MICROSOFT_CLIENT_SECRET,
              tenant: env.MICROSOFT_TENANT ?? 'common',
            }
          : null,
      facebook: pair(env.FACEBOOK_CLIENT_ID, env.FACEBOOK_CLIENT_SECRET),
      apple:
        env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY
          ? {
              clientId: env.APPLE_CLIENT_ID,
              teamId: env.APPLE_TEAM_ID,
              keyId: env.APPLE_KEY_ID,
              privateKey: env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            }
          : null,
    },
    ...overrides,
  };
  if (config.isProduction && config.devLogin) {
    throw new Error('DEV_LOGIN must not be enabled in production.');
  }
  return config;
}
