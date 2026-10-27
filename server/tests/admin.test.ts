import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '../src/index.js';
import { setupTestDatabase } from './setup.js';
import { getDb } from '../src/db/connection.js';

describe('COSMOSPHERE Administrative Governance & Audit Suite', () => {
  let superAdminToken: string;

  beforeAll(async () => {
    setupTestDatabase();

    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@jnnce.ac.in',
        password: 'CosmoAdmin2026!',
      }),
    });
    const data = await res.json();
    superAdminToken = data.token;
  });

  it('Super Admin can fetch complete departmental statistics', async () => {
    const res = await app.request('/api/v1/admin/stats', {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });

    expect(res.status).toBe(200);
    const { stats } = await res.json();
    expect(stats.issues.total).toBeGreaterThan(0);
    expect(stats.articles.total).toBeGreaterThan(0);
    expect(stats.events.total).toBeGreaterThan(0);
    expect(stats.users.total).toBeGreaterThan(0);
  });

  it('Super Admin can assign new roles and creates immutable audit record', async () => {
    const db = getDb();

    // Assign editor role to student
    const res = await app.request('/api/v1/admin/users/usr_student/roles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        roles: ['student', 'editor'],
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.roles).toContain('editor');

    // Verify Audit Log record exists
    const auditRecord = db.prepare(`
      SELECT * FROM audit_logs
      WHERE action = 'USER_ROLES_MODIFIED' AND entity_id = 'usr_student'
      ORDER BY created_at DESC LIMIT 1
    `).get() as any;

    expect(auditRecord).toBeDefined();
    expect(auditRecord.actor_email).toBe('superadmin@jnnce.ac.in');
    expect(auditRecord.details).toContain('editor');
  });

  it('Super Admin can read the audit log history', async () => {
    const res = await app.request('/api/v1/audit', {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.auditLogs)).toBe(true);
    expect(data.auditLogs.length).toBeGreaterThan(0);
  });
});
