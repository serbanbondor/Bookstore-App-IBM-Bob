import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedPostgres } from './db/embedded.js';
import { start } from './server.js';
import { logger } from './logger.js';

// Local development: use DATABASE_URL if given, otherwise an embedded PostgreSQL bound to 127.0.0.1.
let databaseUrl = process.env.DATABASE_URL;
let embedded;
if (!databaseUrl) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.pgdata');
  embedded = await startEmbeddedPostgres({ dir });
  databaseUrl = embedded.connectionString;
  logger.info('embedded PostgreSQL started (127.0.0.1)');
}
const { server, pool } = await start({ databaseUrl, seed: true });
const stop = async () => {
  server.close();
  await pool.end().catch(() => {});
  await embedded?.stop().catch(() => {});
  process.exit(0);
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
