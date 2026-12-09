import { config } from './config.js';
import { createApp } from './app.js';
import { createPool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { seedCatalogue, seedDemoUser } from './db/seed.js';
import { logger } from './logger.js';

export async function start({ databaseUrl = config.databaseUrl, seed = false } = {}) {
  const pool = createPool(databaseUrl);
  await runMigrations(pool);
  if (seed) {
    await seedCatalogue(pool);
    await seedDemoUser(pool, config.demoUserPassword);
  }
  const app = createApp(pool);
  const server = app.listen(config.port, config.host, () => {
    logger.info({ host: config.host, port: config.port }, 'API listening');
  });
  const shutdown = () => server.close(() => pool.end());
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  return { server, pool };
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!config.databaseUrl) {
    logger.error('DATABASE_URL is required (use `npm run dev` for a local embedded PostgreSQL)');
    process.exit(1);
  }
  await start();
}
