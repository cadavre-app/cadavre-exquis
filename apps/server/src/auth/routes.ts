/**
 * Authentication routes: email link, social login, development login, logout.
 */
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  type AuthProviders,
  type DevUser,
  type EmailLoginResponse,
  type Me,
  deleteAccountRequest,
  devLoginRequest,
  emailLoginRequest,
  toLocale,
  updateMeRequest,
  verifyEmailRequest,
} from '@cadavre/contract';
import type { AppContext } from '../context.js';
import { deleteAccount, exportAccount } from './account.js';
import { groups, identities, loginTokens, memberships, users } from '../db/schema.js';
import { HttpError, badRequest, forbidden, notFound } from '../http/errors.js';
import { sendEmail } from '../notify/email.js';
import { loginEmail } from '../notify/texts.js';
import { type ProviderId, enabledProviders, finishAuthorization, startAuthorization } from './oauth.js';
import { createSession, destroySession, findOrCreateUser, requireUser, setSessionCookie } from './sessions.js';
import { randomToken, sha256 } from './tokens.js';

// Long enough for slow mail delivery and opening the link later on another device; still single-use.
const LOGIN_TOKEN_MS = 12 * 60 * 60_000;
const OAUTH_COOKIE = 'ce_oauth';

/** Only allow relative in-app redirects. */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  return value;
}

export async function meOf(ctx: AppContext, userId: string): Promise<Me> {
  const user = (await ctx.db.select().from(users).where(eq(users.id, userId)))[0]!;
  const ids = await ctx.db.select({ provider: identities.provider }).from(identities).where(eq(identities.userId, userId));
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    locale: toLocale(user.locale),
    providers: ids.map((i) => i.provider),
    emailNotifications: user.emailNotifications,
    isAdmin: ctx.config.devLogin || (!!user.email && ctx.config.adminEmails.includes(user.email.toLowerCase())),
  };
}

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/me', async (req) => {
    const user = await requireUser(ctx, req);
    return meOf(ctx, user.id);
  });

  app.patch('/api/me', async (req) => {
    const user = await requireUser(ctx, req);
    const input = updateMeRequest.parse(req.body);
    await ctx.db.update(users).set(input).where(eq(users.id, user.id));
    return meOf(ctx, user.id);
  });

  // ------------------------------------------------------------ own data (ADR 0015)

  app.get('/api/me/export', async (req, reply) => {
    const user = await requireUser(ctx, req);
    const data = await exportAccount(ctx, user.id);
    reply.header('content-disposition', 'attachment; filename="cadavre-exquis-data.json"');
    reply.header('cache-control', 'no-store');
    return data;
  });

  app.post('/api/me/delete', async (req, reply) => {
    const user = await requireUser(ctx, req);
    deleteAccountRequest.parse(req.body);
    await deleteAccount(ctx, user.id);
    reply.clearCookie('ce_session', { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/providers', async (): Promise<AuthProviders> => ({
    oauth: enabledProviders(ctx.config),
    email: true,
    devLogin: ctx.config.devLogin,
    sourceUrl: ctx.config.sourceUrl,
    operator: ctx.config.operator,
  }));

  app.post('/api/auth/logout', async (req, reply) => {
    await destroySession(ctx, req);
    reply.clearCookie('ce_session', { path: '/' });
    return { ok: true };
  });

  // ------------------------------------------------------------ email link

  app.post(
    '/api/auth/email',
    { config: { rateLimit: { max: ctx.config.emailLoginLimit, timeWindow: '10 minutes' } } },
    async (req): Promise<EmailLoginResponse> => {
      const input = emailLoginRequest.parse(req.body);
      const email = input.email.toLowerCase();
      const token = randomToken();
      const locale = input.locale ?? 'de';
      await ctx.db.insert(loginTokens).values({
        tokenHash: sha256(token),
        email,
        locale,
        expiresAt: new Date(ctx.clock.now().getTime() + LOGIN_TOKEN_MS),
      });
      const redirect = safeRedirect(input.redirect);
      const link = `${ctx.config.publicUrl}/auth/verify?token=${encodeURIComponent(token)}&redirect=${encodeURIComponent(redirect)}`;
      const mail = loginEmail(locale, link);
      try {
        await sendEmail(ctx, email, mail.subject, mail.text);
      } catch (err) {
        // E.g. the SMTP relay rejects the message: tell the person instead of a generic server error.
        req.log.error({ err }, 'Sign-in email could not be sent');
        throw new HttpError(503, 'email_failed');
      }
      // The link is returned to the browser only in local development; never in production.
      return !ctx.config.smtp && ctx.config.devLogin ? { ok: true, devLink: link } : { ok: true };
    },
  );

  app.post('/api/auth/email/verify', async (req, reply) => {
    const { token } = verifyEmailRequest.parse(req.body);
    const now = ctx.clock.now();
    const used = await ctx.db
      .update(loginTokens)
      .set({ usedAt: now })
      .where(and(eq(loginTokens.tokenHash, sha256(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, now)))
      .returning();
    const row = used[0];
    if (!row) throw badRequest('invalid_or_expired_link');
    const user = await findOrCreateUser(ctx, {
      provider: 'email',
      subject: row.email,
      email: row.email,
      emailVerified: true,
      displayName: null,
      locale: row.locale,
    });
    const session = await createSession(ctx, user.id);
    setSessionCookie(ctx, reply, session);
    return meOf(ctx, user.id);
  });

  // ------------------------------------------------------------ social login

  const providerOf = (req: FastifyRequest): ProviderId => {
    const id = (req.params as { provider: string }).provider as ProviderId;
    if (!enabledProviders(ctx.config).some((p) => p.id === id)) throw notFound('provider_not_configured');
    return id;
  };

  app.get('/api/auth/oauth/:provider', async (req, reply) => {
    const provider = providerOf(req);
    const start = await startAuthorization(ctx.config, provider);
    const redirect = safeRedirect((req.query as { redirect?: string }).redirect);
    const secure = ctx.config.publicUrl.startsWith('https://');
    reply.setCookie(
      OAUTH_COOKIE,
      JSON.stringify({ p: provider, s: start.state, v: start.codeVerifier, n: start.nonce, r: redirect }),
      {
        path: '/api/auth/oauth',
        httpOnly: true,
        // Apple posts the callback cross-site (form_post), which needs SameSite=None.
        sameSite: provider === 'apple' && secure ? 'none' : 'lax',
        secure,
        maxAge: 600,
        signed: true,
      },
    );
    return reply.redirect(start.url);
  });

  const callback = async (req: FastifyRequest, reply: FastifyReply) => {
    const provider = providerOf(req);
    const raw = req.cookies[OAUTH_COOKIE];
    const unsigned = raw ? req.unsignCookie(raw) : null;
    if (!unsigned?.valid || !unsigned.value) return reply.redirect('/login?error=oauth_state');
    const saved = JSON.parse(unsigned.value) as { p: string; s: string; v: string; n: string; r: string };
    if (saved.p !== provider) return reply.redirect('/login?error=oauth_state');
    reply.clearCookie(OAUTH_COOKIE, { path: '/api/auth/oauth' });

    const url = new URL(`${ctx.config.publicUrl}${req.url}`);
    let current: URL | Request = url;
    let appleUser: string | undefined;
    if (req.method === 'POST') {
      const form = new URLSearchParams(typeof req.body === 'string' ? req.body : '');
      appleUser = form.get('user') ?? undefined;
      current = new Request(url.href, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
    }
    try {
      const profile = await finishAuthorization(
        ctx.config,
        provider,
        current,
        { state: saved.s, codeVerifier: saved.v, nonce: saved.n },
        appleUser,
      );
      const user = await findOrCreateUser(ctx, { provider, ...profile });
      const session = await createSession(ctx, user.id);
      setSessionCookie(ctx, reply, session);
      return reply.redirect(safeRedirect(saved.r));
    } catch (err) {
      ctx.log.warn({ err, provider }, 'OAuth login failed');
      return reply.redirect('/login?error=oauth_failed');
    }
  };
  app.get('/api/auth/oauth/:provider/callback', callback);
  app.post('/api/auth/oauth/:provider/callback', callback);

  // ------------------------------------------------------------ development login

  app.get('/api/dev/users', async (): Promise<DevUser[]> => {
    if (!ctx.config.devLogin) throw forbidden('dev_login_disabled');
    const rows = await ctx.db
      .select({ id: users.id, displayName: users.displayName, isDemo: users.isDemo, groupName: groups.name })
      .from(users)
      .leftJoin(memberships, eq(memberships.userId, users.id))
      .leftJoin(groups, eq(groups.id, memberships.groupId))
      .orderBy(users.createdAt);
    const map = new Map<string, DevUser>();
    for (const r of rows) {
      const u = map.get(r.id) ?? { id: r.id, displayName: r.displayName, isDemo: r.isDemo, memberships: [] };
      if (r.groupName) u.memberships.push(r.groupName);
      map.set(r.id, u);
    }
    return [...map.values()];
  });

  app.post('/api/dev/login', async (req, reply) => {
    if (!ctx.config.devLogin) throw forbidden('dev_login_disabled');
    const { userId } = devLoginRequest.parse(req.body);
    const user = (await ctx.db.select().from(users).where(eq(users.id, userId)))[0];
    if (!user) throw notFound();
    const session = await createSession(ctx, user.id);
    setSessionCookie(ctx, reply, session);
    return meOf(ctx, user.id);
  });
}
