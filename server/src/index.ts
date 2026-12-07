import { loadConfig } from './config.ts';
import { createPool, runMigrations } from './db.ts';
import { buildApp } from './app.ts';
import { countUsers, createUser, hashPassword } from './users.ts';

const config = loadConfig();

const pool = createPool(config.databaseUrl);

await runMigrations(pool);

// First run: create the bootstrap account.
if ((await countUsers(pool)) === 0) {
  const created = await createUser(
    pool,
    config.bootstrapUser,
    await hashPassword(config.bootstrapPassword),
  );
  console.log(`bootstrap account "${created.username}" created`);
}

const app = await buildApp(config, pool);
await app.listen({ port: config.port, host: config.host });
app.log.info({ host: config.host, port: config.port }, 'vault-server listening');

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await pool.end();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
