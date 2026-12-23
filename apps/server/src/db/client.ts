/**
 * Database connection: PostgreSQL via DATABASE_URL, otherwise embedded PGlite
 * (ADR 0005). Both use the same schema and migrations.
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import pg from 'pg';
import * as schema from './schema.js';

export type Schema = typeof schema;
export type Db = PgDatabase<PgQueryResultHKT, Schema>;
export type Tx = PgTransaction<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;
/** Either the database or an open transaction. */
export type DbOrTx = Db | Tx;

const migrationsFolder = resolve(dirname(fileURLToPath(import.meta.url)), '../../drizzle');

export interface DbHandle {
  db: Db;
  kind: 'postgres' | 'pglite';
  close: () => Promise<void>;
}

/**
 * Opens the database and runs migrations.
 * @param pgliteDir directory for PGlite data, or 'memory' for an in-memory database (tests).
 * @param onPoolError called when an idle PostgreSQL connection fails (e.g. the database restarts).
 */
export async function openDatabase(
  databaseUrl: string | null,
  pgliteDir: string,
  onPoolError: (err: Error) => void = () => {},
): Promise<DbHandle> {
  if (databaseUrl) {
    const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
    // Without this listener an idle client error (e.g. the database restarting)
    // is an unhandled 'error' event and crashes the process. The pool drops the
    // broken client and opens a new connection on the next query.
    pool.on('error', onPoolError);
    const db = drizzlePg(pool, { schema });
    await migratePg(db, { migrationsFolder });
    return { db: db as unknown as Db, kind: 'postgres', close: () => pool.end() };
  }
  let client: PGlite;
  if (pgliteDir === 'memory') {
    client = new PGlite();
  } else {
    mkdirSync(pgliteDir, { recursive: true });
    client = new PGlite(pgliteDir);
  }
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder });
  return { db: db as unknown as Db, kind: 'pglite', close: () => client.close() };
}
