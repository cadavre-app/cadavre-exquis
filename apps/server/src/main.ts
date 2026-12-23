/**
 * Server entry point.
 */
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { seedIfEmpty } from './dev/seed.js';
import { startSweeper } from './game/sweeper.js';

const config = loadConfig();
const { app, ctx, db } = await buildApp({ config });

if (config.devSeed) {
  await seedIfEmpty(ctx);
}

const stopSweeper = startSweeper(ctx);

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  stopSweeper();
  await app.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.port, host: config.host });
app.log.info(
  `Cadavre Exquis server ready on http://localhost:${config.port} (database: ${db.kind}${
    db.kind === 'pglite' ? `, ${config.dataDir}/pglite` : ''
  })`,
);
if (!config.isProduction) {
  app.log.info(`Open the app at ${config.publicUrl}`);
}
