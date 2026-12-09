import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { startEmbeddedPostgres } from '../src/db/embedded.js';

let db;
let dir;

export async function setup({ provide }) {
  dir = await mkdtemp(path.join(os.tmpdir(), 'bookworm-test-'));
  db = await startEmbeddedPostgres({ dir, persistent: false });
  provide('databaseUrl', db.connectionString);
}

export async function teardown() {
  await db?.stop();
  if (dir) await rm(dir, { recursive: true, force: true });
}
