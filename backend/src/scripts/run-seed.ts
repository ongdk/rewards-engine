import { pool } from '../db/index.js';
import { seed } from '../seed.js';

async function main(): Promise<void> {
  await seed();
  await pool.end();
}

main().catch((err) => {
  console.error('Seed failed', err);
  process.exit(1);
});
