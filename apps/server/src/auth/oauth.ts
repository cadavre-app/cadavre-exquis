/**
 * Social login with OAuth 2 / OpenID Connect (ADR 0007), using openid-client.
 * A provider is active only when its credentials are configured.
 *
 * Note: these flows need real provider credentials and could not be tested
 * end to end during development. Email link and development login are tested.
 */
import { createPrivateKey, createSign } from 'node:crypto';
import * as oidc from 'openid-client';
import type { Config } from '../config.js';

export type ProviderId = 'google' | 'apple' | 'microsoft' | 'facebook';

export interface ProviderInfo {
  id: ProviderId;
  name: string;
}

export interface OAuthProfile {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
}

const NAMES: Record<ProviderId, string> = {
  google: 'Google',
  apple: 'Apple',
  microsoft: 'Microsoft',
  facebook: 'Facebook',
};

/** Tenant id of personal Microsoft accounts ("consumers"). */
const MS_CONSUMERS_TENANT = '9188040d-6c67-4c5b-b112-36a304b66dad';

export function enabledProviders(config: Config): ProviderInfo[] {
  const ids: ProviderId[] = [];
  if (config.oauth.google) ids.push('google');
  if (config.oauth.apple) ids.push('apple');
  if (config.oauth.microsoft) ids.push('microsoft');
  if (config.oauth.facebook) ids.push('facebook');
  return ids.map((id) => ({ id, name: NAMES[id] }));
}

export function callbackUrl(config: Config, provider: ProviderId): string {
  return `${config.publicUrl}/api/auth/oauth/${provider}/callback`;
}

/** Apple's client secret is a short-lived ES256 JWT signed with the team's key. */
function appleClientSecret(cfg: NonNullable<Config['oauth']['apple']>): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'ES256', kid: cfg.keyId };
  const payload = { iss: cfg.teamId, iat: now, exp: now + 3600, aud: 'https://appleid.apple.com', sub: cfg.clientId };
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const input = `${enc(header)}.${enc(payload)}`;
  const signature = createSign('SHA256')
    .update(input)
    .sign({ key: createPrivateKey(cfg.privateKey), dsaEncoding: 'ieee-p1363' })
    .toString('base64url');
  return `${input}.${signature}`;
}

const cache = new Map<ProviderId, Promise<oidc.Configuration>>();

async function configuration(config: Config, provider: ProviderId): Promise<oidc.Configuration> {
  const cached = cache.get(provider);
  if (cached && provider !== 'apple') return cached;
  let p: Promise<oidc.Configuration>;
  switch (provider) {
    case 'google': {
      const c = config.oauth.google!;
      p = oidc.discovery(new URL('https://accounts.google.com'), c.clientId, c.clientSecret);
      break;
    }
    case 'microsoft': {
      const c = config.oauth.microsoft!;
      const tenant = c.tenant === 'consumers' ? MS_CONSUMERS_TENANT : c.tenant;
      p = oidc.discovery(new URL(`https://login.microsoftonline.com/${tenant}/v2.0`), c.clientId, c.clientSecret);
      break;
    }
    case 'apple': {
      const c = config.oauth.apple!;
      p = oidc.discovery(new URL('https://appleid.apple.com'), c.clientId, appleClientSecret(c));
      break;
    }
    case 'facebook': {
      const c = config.oauth.facebook!;
      p = Promise.resolve(
        new oidc.Configuration(
          {
            issuer: 'https://www.facebook.com',
            authorization_endpoint: 'https://www.facebook.com/v21.0/dialog/oauth',
            token_endpoint: 'https://graph.facebook.com/v21.0/oauth/access_token',
          },
          c.clientId,
          c.clientSecret,
        ),
      );
      break;
    }
  }
  cache.set(provider, p);
  p.catch(() => cache.delete(provider));
  return p;
}

export interface AuthStart {
  url: string;
  /** Stored in a short-lived cookie until the callback. */
  state: string;
  codeVerifier: string;
  nonce: string;
}

export async function startAuthorization(config: Config, provider: ProviderId): Promise<AuthStart> {
  const cfg = await configuration(config, provider);
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const params: Record<string, string> = {
    redirect_uri: callbackUrl(config, provider),
    state,
  };
  if (provider === 'facebook') {
    params.scope = 'public_profile email';
    params.code_challenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    params.code_challenge_method = 'S256';
  } else if (provider === 'apple') {
    params.scope = 'openid name email';
    params.response_mode = 'form_post';
    params.nonce = nonce;
  } else {
    params.scope = 'openid profile email';
    params.code_challenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    params.code_challenge_method = 'S256';
    params.nonce = nonce;
  }
  const url = oidc.buildAuthorizationUrl(cfg, params);
  return { url: url.href, state, codeVerifier, nonce };
}

/**
 * Exchanges the authorization code and returns the profile.
 * @param currentUrl the full callback URL (GET) or a Request (Apple's form_post).
 */
export async function finishAuthorization(
  config: Config,
  provider: ProviderId,
  currentUrl: URL | Request,
  checks: { state: string; codeVerifier: string; nonce: string },
  appleUser?: string,
): Promise<OAuthProfile> {
  const cfg = await configuration(config, provider);
  if (provider === 'facebook') {
    const tokens = await oidc.authorizationCodeGrant(cfg, currentUrl, {
      expectedState: checks.state,
      pkceCodeVerifier: checks.codeVerifier,
    });
    const res = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(tokens.access_token)}`,
    );
    if (!res.ok) throw new Error('Facebook profile request failed');
    const me = (await res.json()) as { id: string; name?: string; email?: string };
    return { subject: me.id, email: me.email ?? null, emailVerified: !!me.email, displayName: me.name ?? null };
  }

  const tokens = await oidc.authorizationCodeGrant(cfg, currentUrl, {
    expectedState: checks.state,
    expectedNonce: checks.nonce,
    pkceCodeVerifier: provider === 'apple' ? undefined : checks.codeVerifier,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  if (!claims) throw new Error('No ID token');
  let displayName = (claims.given_name as string | undefined) ?? (claims.name as string | undefined) ?? null;
  if (provider === 'apple' && appleUser) {
    try {
      const parsed = JSON.parse(appleUser) as { name?: { firstName?: string } };
      displayName = parsed.name?.firstName ?? displayName;
    } catch {
      // Apple sends the name only on the first login; ignore malformed data.
    }
  }
  const email = (claims.email as string | undefined) ?? (claims.preferred_username as string | undefined) ?? null;
  const verified = claims.email_verified === true || claims.email_verified === 'true' || provider === 'microsoft';
  return { subject: claims.sub, email, emailVerified: !!email && verified, displayName };
}
