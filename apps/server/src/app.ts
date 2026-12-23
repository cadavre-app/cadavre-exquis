/**
 * Builds the Fastify application: database, plugins, routes, static web app.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { eq } from 'drizzle-orm';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { registerAuthRoutes } from './auth/routes.js';
import { randomToken } from './auth/tokens.js';
import type { Config } from './config.js';
import { type AppContext, type Clock, systemClock } from './context.js';
import { type DbHandle, openDatabase } from './db/client.js';
import { appKv } from './db/schema.js';
import { registerDevRoutes } from './dev/routes.js';
import { EventBus } from './events.js';
import { HttpError } from './http/errors.js';
import { registerGameRoutes } from './http/game-routes.js';
import { registerUnsubscribeRoutes } from './notify/unsubscribe.js';
import { createNotifier } from './notify/hub.js';
import { initPush } from './notify/push.js';

export interface BuildOptions {
  config: Config;
  clock?: Clock;
  /** 'memory' for tests; defaults to <dataDir>/pglite. */
  pgliteDir?: string;
  logger?: boolean | object;
}

export interface BuiltApp {
  app: FastifyInstance;
  ctx: AppContext;
  db: DbHandle;
}

async function cookieSecret(handle: DbHandle): Promise<string> {
  if (process.env.COOKIE_SECRET) return process.env.COOKIE_SECRET;
  const row = (await handle.db.select().from(appKv).where(eq(appKv.key, 'cookie_secret')))[0];
  if (row) return row.value;
  const secret = randomToken(32);
  await handle.db.insert(appKv).values({ key: 'cookie_secret', value: secret }).onConflictDoNothing();
  return secret;
}

export async function buildApp(options: BuildOptions): Promise<BuiltApp> {
  const { config } = options;
  const app = Fastify({
    logger:
      options.logger ??
      (config.isProduction
        ? // ISO 8601 / RFC 3339 timestamps in UTC ("2026-12-18T22:03:41.123Z") instead of epoch
          // milliseconds, so log lines can be read and sorted as they are. Wall-clock time on
          // purpose (not ctx.clock): logs record when something really happened.
          { timestamp: () => `,"time":"${new Date().toISOString()}"` }
        : { level: 'info', transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname,reqId', translateTime: 'HH:MM:ss' } } }),
    trustProxy: true,
  });
  // Request logs only in production; in development they drown out the useful lines.
  if (!config.isProduction) {
    app.addHook('onRoute', (route) => {
      if (!route.logLevel) route.logLevel = 'warn';
    });
  }

  const handle = await openDatabase(config.databaseUrl, options.pgliteDir ?? join(config.dataDir, 'pglite'), (err) =>
    app.log.warn({ err }, 'Idle database connection failed; it will be replaced'),
  );
  let ctx!: AppContext;
  const notifier = createNotifier(() => ctx);
  const secret = await cookieSecret(handle);
  ctx = { config, db: handle.db, clock: options.clock ?? systemClock, bus: new EventBus(), notifier, log: app.log, secret };
  await initPush(ctx);

  await app.register(fastifyCookie, { secret });
  await app.register(fastifyRateLimit, { global: false });

  // Apple posts its OAuth callback as a form.
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, body, done) =>
    done(null, body),
  );

  // CSRF protection: state-changing API calls must carry a custom header, which
  // browsers only send from our own origin (cross-site requests would need CORS).
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return;
    if (/^\/api\/auth\/oauth\/[a-z]+\/callback/.test(req.url)) return;
    // Unsubscribe links carry their own signed token and use no session cookie; mail
    // clients post to them directly (RFC 8058 one-click), without our header.
    if (/^\/api\/unsubscribe(\?|$)/.test(req.url)) return;
    if (req.headers['x-ce'] !== '1') {
      await reply.code(403).send({ error: 'missing_csrf_header' });
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      return reply.code(err.status).send({ error: err.code, message: err.message, ...err.extra });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: 'invalid_request', issues: err.issues });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) {
      return reply.code(status).send({ error: (err as { code?: string }).code ?? 'bad_request', message: (err as Error).message });
    }
    req.log.error({ err }, 'Unhandled error');
    return reply.code(500).send({ error: 'internal_error' });
  });

  app.get('/api/health', async () => ({ ok: true, db: handle.kind }));

  registerAuthRoutes(app, ctx);
  registerGameRoutes(app, ctx);
  registerUnsubscribeRoutes(app, ctx);
  if (config.devLogin) registerDevRoutes(app, ctx);

  // Serve the built web app (production / `npm start`).
  if (existsSync(join(config.webDistDir, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: config.webDistDir,
      wildcard: false,
      setHeaders: (res, path) => {
        if (path.endsWith('sw.js') || path.endsWith('.html') || path.endsWith('.webmanifest')) {
          res.header('cache-control', 'no-cache');
        } else if (path.includes('/assets/')) {
          res.header('cache-control', 'public, max-age=31536000, immutable');
        }
      },
    });
    app.get('/*', async (req, reply) => {
      const path = req.url.split('?')[0]!;
      if (path.startsWith('/api/')) return reply.code(404).send({ error: 'not_found' });
      const file = join(config.webDistDir, path);
      if (path !== '/' && file.startsWith(config.webDistDir) && existsSync(file) && !path.endsWith('/')) {
        return reply.sendFile(path.slice(1));
      }
      reply.header('cache-control', 'no-cache');
      return reply.sendFile('index.html');
    });
  }
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'not_found' }));

  app.addHook('onClose', async () => {
    await handle.close();
  });

  return { app, ctx, db: handle };
}
