/**
 * Sessions (ADR 0007): a random token in an HttpOnly cookie or a bearer
 * header; only its SHA-256 hash is stored.
 */
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { toLocale } from '@cadavre/contract';
import type { AppContext } from '../context.js';
import { identities, sessions, users } from '../db/schema.js';
import { unauthorized } from '../http/errors.js';
import { randomToken, sha256 } from './tokens.js';

export const SESSION_COOKIE = 'ce_session';
const SESSION_DAYS = 180;

export type User = typeof users.$inferSelect;

export async function createSession(ctx: AppContext, userId: string): Promise<string> {
  const token = randomToken();
  const expiresAt = new Date(ctx.clock.now().getTime() + SESSION_DAYS * 86400_000);
  await ctx.db.insert(sessions).values({ id: sha256(token), userId, expiresAt });
  return token;
}

export function setSessionCookie(ctx: AppContext, reply: FastifyReply, token: string): void {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: ctx.config.publicUrl.startsWith('https://'),
    maxAge: SESSION_DAYS * 86400,
  });
}

export function sessionToken(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim() || null;
  return req.cookies[SESSION_COOKIE] ?? null;
}

export async function userFromRequest(ctx: AppContext, req: FastifyRequest): Promise<User | null> {
  const token = sessionToken(req);
  if (!token) return null;
  const rows = await ctx.db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, ctx.clock.now()), isNull(users.deletedAt)))
    .limit(1);
  return rows[0]?.user ?? null;
}

export async function requireUser(ctx: AppContext, req: FastifyRequest): Promise<User> {
  const user = await userFromRequest(ctx, req);
  if (!user) throw unauthorized();
  return user;
}

export async function destroySession(ctx: AppContext, req: FastifyRequest): Promise<void> {
  const token = sessionToken(req);
  if (token) await ctx.db.delete(sessions).where(eq(sessions.id, sha256(token)));
}

export interface IdentityInput {
  provider: string;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  locale?: string;
}

/**
 * Finds the user for an identity, or creates one. A verified email links a
 * new identity to an existing user with the same email.
 */
export async function findOrCreateUser(ctx: AppContext, input: IdentityInput): Promise<User> {
  const existing = await ctx.db
    .select({ user: users })
    .from(identities)
    .innerJoin(users, eq(users.id, identities.userId))
    .where(and(eq(identities.provider, input.provider), eq(identities.subject, input.subject)))
    .limit(1);
  if (existing[0]) return existing[0].user;

  const email = input.email?.toLowerCase() ?? null;
  return ctx.db.transaction(async (tx) => {
    let user: User | undefined;
    if (email && input.emailVerified) {
      user = (await tx.select().from(users).where(eq(users.email, email)).limit(1))[0];
    }
    if (!user) {
      const fallbackName = email ? email.split('@')[0]! : 'Player';
      const name = (input.displayName?.trim() || fallbackName).slice(0, 60);
      user = (
        await tx
          .insert(users)
          .values({
            displayName: name,
            email: input.emailVerified ? email : null,
            locale: toLocale(input.locale),
          })
          .returning()
      )[0]!;
    }
    await tx.insert(identities).values({
      userId: user.id,
      provider: input.provider,
      subject: input.subject,
      email,
    });
    return user;
  });
}
