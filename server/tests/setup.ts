import { getDb, closeDb } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedDatabase } from '../src/db/seed.js';

export function setupTestDatabase() {
  const db = getDb();
  runMigrations(db);
  seedDatabase(db);
  return db;
}
