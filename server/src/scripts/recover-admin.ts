import { getDb } from '../db/connection.js';
import { runMigrations } from '../db/migrate.js';
import bcrypt from 'bcryptjs';

/**
 * CLI Tool for JNNCE CSE Institutional Administrative Access Recovery & Handover
 * Usage:
 *   npx tsx src/scripts/recover-admin.ts --email=new.hod@jnnce.ac.in --name="New HOD" --password="NewPassword123!"
 */

async function recoverAdmin() {
  const args = process.argv.slice(2);
  const getArg = (key: string): string | null => {
    const prefix = `--${key}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found ? found.substring(prefix.length) : null;
  };

  const email = getArg('email') || 'superadmin@jnnce.ac.in';
  const name = getArg('name') || 'Institutional Super Administrator';
  const password = getArg('password') || 'CosmoAdmin2026!';

  console.log(`=== COSMOSPHERE Institutional Admin Recovery Tool ===`);
  console.log(`Target Email: ${email}`);

  const db = getDb();
  runMigrations(db);

  const existing = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email) as any;

  let userId: string;

  if (existing) {
    userId = existing.id;
    console.log(`User ${email} already exists. Updating password and promoting to super_admin...`);
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);
    db.prepare(`UPDATE users SET password_hash = ?, is_active = 1, updated_at = datetime('now') WHERE id = ?`).run(hash, userId);
  } else {
    userId = `usr_rec_${Date.now()}`;
    console.log(`Creating new institutional account for ${email}...`);
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, department, is_active, auth_provider)
      VALUES (?, ?, ?, ?, 'CSE', 1, 'local')
    `).run(userId, email, hash, name);
  }

  // Grant role_super_admin
  db.prepare(`
    INSERT OR REPLACE INTO user_roles (user_id, role_id)
    VALUES (?, 'role_super_admin')
  `).run(userId);

  // Write audit trail
  db.prepare(`
    INSERT INTO audit_logs (id, actor_email, action, entity_type, entity_id, details)
    VALUES (?, ?, 'ADMIN_RECOVERY_CLI', 'user', ?, ?)
  `).run(
    `aud_cli_${Date.now()}`,
    'SYSTEM_CLI',
    userId,
    JSON.stringify({ note: 'Super Admin access recovered/provisioned via CLI tool', email })
  );

  console.log(`✓ Super Admin privileges successfully granted to: ${email}`);
  console.log(`You can now log in at the COSMOSPHERE portal.`);
}

recoverAdmin().catch((err) => {
  console.error('Error during admin recovery:', err);
  process.exit(1);
});
