import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import EmbeddedPostgres from 'embedded-postgres';

async function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

/**
 * Starts a local PostgreSQL server (bound to loopback) for development and tests.
 * The superuser password is randomly generated and kept in a 0600 file next to the data directory.
 */
export async function startEmbeddedPostgres({ dir, persistent = true, port, database = 'bookworm' }) {
  await mkdir(dir, { recursive: true });
  const secretFile = path.join(dir, '.dev-secret');
  const dataDir = path.join(dir, 'data');
  const alreadyInitialised = existsSync(path.join(dataDir, 'PG_VERSION'));

  let password;
  if (alreadyInitialised && existsSync(secretFile)) {
    const saved = JSON.parse(await readFile(secretFile, 'utf8'));
    password = saved.password;
    port ??= saved.port;
  } else {
    password = randomBytes(24).toString('base64url');
  }
  port ??= await freePort();

  const server = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'bookworm',
    password,
    port,
    authMethod: 'scram-sha-256',
    persistent,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    onLog: () => {},
    onError: () => {},
  });

  if (!alreadyInitialised) {
    await server.initialise();
    await writeFile(secretFile, JSON.stringify({ password, port }), { mode: 0o600 });
  }
  await server.start();
  if (!alreadyInitialised) await server.createDatabase(database);

  return {
    connectionString: `postgres://bookworm:${encodeURIComponent(password)}@127.0.0.1:${port}/${database}`,
    stop: () => server.stop(),
  };
}
