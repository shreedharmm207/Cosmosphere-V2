import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const adminRouter = new Hono();

// Apply auth to all admin endpoints
adminRouter.use('*', requireAuth());

// 1. OVERVIEW STATS
adminRouter.get('/stats', requireRole('super_admin', 'admin', 'faculty_coordinator', 'editor'), async (c) => {
  const db = getDb();

  const totalIssues = (db.prepare('SELECT COUNT(*) as count FROM magazine_issues').get() as any).count;
  const publishedIssues = (db.prepare("SELECT COUNT(*) as count FROM magazine_issues WHERE status = 'published'").get() as any).count;
  const totalArticles = (db.prepare('SELECT COUNT(*) as count FROM articles').get() as any).count;
  const publishedArticles = (db.prepare("SELECT COUNT(*) as count FROM articles WHERE status = 'published'").get() as any).count;
  const totalEvents = (db.prepare('SELECT COUNT(*) as count FROM events').get() as any).count;
  const upcomingEvents = (db.prepare("SELECT COUNT(*) as count FROM events WHERE status = 'upcoming'").get() as any).count;
  const totalRegistrations = (db.prepare('SELECT COUNT(*) as count FROM event_registrations').get() as any).count;
  const totalUsers = (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;

  return c.json({
    stats: {
      issues: { total: totalIssues, published: publishedIssues },
      articles: { total: totalArticles, published: publishedArticles },
      events: { total: totalEvents, upcoming: upcomingEvents },
      registrations: { total: totalRegistrations },
      users: { total: totalUsers },
    },
  });
});

// 2. LIST USERS WITH ROLES
adminRouter.get('/users', requirePermission('users:read'), async (c) => {
  const db = getDb();

  const users = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.usn, u.department, u.semester, u.section, u.is_active, u.created_at
    FROM users u
    ORDER BY u.created_at DESC
  `).all() as any[];

  // Attach roles to each user
  const userRolesMap = new Map<string, string[]>();
  const roleRows = db.prepare(`
    SELECT ur.user_id, r.name as role_name
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
  `).all() as Array<{ user_id: string; role_name: string }>;

  for (const r of roleRows) {
    if (!userRolesMap.has(r.user_id)) {
      userRolesMap.set(r.user_id, []);
    }
    userRolesMap.get(r.user_id)!.push(r.role_name);
  }

  const enrichedUsers = users.map((u) => ({
    ...u,
    roles: userRolesMap.get(u.id) || ['guest'],
  }));

  const allRoles = db.prepare('SELECT id, name, description FROM roles').all();

  return c.json({ users: enrichedUsers, availableRoles: allRoles });
});

// 3. ASSIGN / MODIFY USER ROLES
const assignRoleSchema = z.object({
  roles: z.array(z.string()).min(1),
});

adminRouter.post('/users/:id/roles', requireRole('super_admin', 'admin'), async (c) => {
  const targetUserId = c.req.param('id');
  const actor = c.get('user')!;
  const db = getDb();

  try {
    const body = await c.req.json();
    const parsed = assignRoleSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const targetUser = db.prepare('SELECT id, email, full_name FROM users WHERE id = ?').get(targetUserId) as any;
    if (!targetUser) {
      return c.json({ error: 'Target user not found' }, 404);
    }

    const requestedRoles = parsed.data.roles;

    // Fetch target user's current roles
    const currentRolesStmt = db.prepare(`
      SELECT r.name FROM user_roles ur JOIN roles r ON ur.role_id = r.id WHERE ur.user_id = ?
    `);
    const currentRoleNames = (currentRolesStmt.all(targetUserId) as Array<{ name: string }>).map((r) => r.name);
    const targetIsSuperAdmin = currentRoleNames.includes('super_admin');

    // Safety 1: Only super_admin can modify a super_admin user or grant super_admin
    if ((targetIsSuperAdmin || requestedRoles.includes('super_admin')) && !actor.roles.includes('super_admin')) {
      return c.json({ error: 'Forbidden: Only a Super Admin can manage Super Admin roles or accounts.' }, 403);
    }

    // Safety 2: Prevent locking out the system by revoking the last super_admin
    if (targetIsSuperAdmin && !requestedRoles.includes('super_admin')) {
      const superAdminCount = (db.prepare(`
        SELECT COUNT(DISTINCT user_id) as count FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id WHERE r.name = 'super_admin'
      `).get() as any).count;

      if (superAdminCount <= 1) {
        return c.json({ error: 'Cannot revoke super_admin: System must retain at least one active Super Admin.' }, 400);
      }
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      // Clear existing roles
      db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(targetUserId);

      // Map role name to role id and insert
      const insertStmt = db.prepare(`
        INSERT INTO user_roles (user_id, role_id, assigned_by)
        SELECT ?, id, ? FROM roles WHERE name = ?
      `);

      for (const roleName of requestedRoles) {
        insertStmt.run(targetUserId, actor.id, roleName);
      }

      db.exec('COMMIT');

      // Record immutable audit entry
      recordAudit({
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'USER_ROLES_MODIFIED',
        entityType: 'user',
        entityId: targetUserId,
        details: { targetEmail: targetUser.email, newRoles: requestedRoles },
      });

      return c.json({
        message: `Updated roles for ${targetUser.full_name} (${targetUser.email})`,
        roles: requestedRoles,
      });
    } catch (innerErr) {
      db.exec('ROLLBACK');
      throw innerErr;
    }
  } catch (err: any) {
    return c.json({ error: 'Failed to assign roles', message: err.message }, 500);
  }
});

// 4. PLATFORM SETTINGS
adminRouter.get('/settings', async (c) => {
  const db = getDb();
  const settings = db.prepare('SELECT key, value, description FROM platform_settings').all();
  return c.json({ settings });
});

adminRouter.put('/settings', requireRole('super_admin', 'admin'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();
  const body = await c.req.json();

  if (typeof body !== 'object' || body === null) {
    return c.json({ error: 'Invalid settings payload' }, 400);
  }

  const upsertStmt = db.prepare(`
    INSERT INTO platform_settings (key, value, updated_by, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `);

  for (const [key, val] of Object.entries(body)) {
    upsertStmt.run(key, String(val), actor.id);
  }

  recordAudit({
    actorId: actor.id,
    actorEmail: actor.email,
    action: 'SETTINGS_UPDATED',
    entityType: 'platform_settings',
    details: body,
  });

  const updatedSettings = db.prepare('SELECT key, value, description FROM platform_settings').all();
  return c.json({ message: 'Settings saved successfully', settings: updatedSettings });
});
