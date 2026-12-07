import { createPool, runMigrations } from './db.ts';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('missing required env var DATABASE_URL');

const pool = createPool(databaseUrl);
try {
  await runMigrations(pool);
  console.log('migrations applied');
} finally {
  await pool.end();
}
