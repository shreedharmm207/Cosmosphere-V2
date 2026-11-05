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

// 5. CO-CURRICULAR PARTICIPATION & ACHIEVEMENTS REPORTS (Year-wise, Section-wise, Student-wise)
adminRouter.get('/reports/participation', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  const semesterQuery = c.req.query('semester');
  const sectionQuery = c.req.query('section');
  const categoryQuery = c.req.query('category');
  const searchQuery = c.req.query('search');
  const format = c.req.query('format');

  let filterSql = 'WHERE 1=1';
  const filterParams: any[] = [];

  if (semesterQuery && semesterQuery !== 'All') {
    filterSql += ' AND r.semester = ?';
    filterParams.push(Number(semesterQuery));
  }

  if (sectionQuery && sectionQuery !== 'All') {
    filterSql += ' AND r.section = ?';
    filterParams.push(sectionQuery.trim().toUpperCase());
  }

  if (categoryQuery && categoryQuery !== 'All') {
    filterSql += ' AND e.category = ?';
    filterParams.push(categoryQuery);
  }

  if (searchQuery && searchQuery.trim()) {
    filterSql += ' AND (r.student_name LIKE ? OR r.usn LIKE ? OR e.title LIKE ?)';
    const term = `%${searchQuery.trim()}%`;
    filterParams.push(term, term, term);
  }

  // Summary Metrics
  const summaryStmt = db.prepare(`
    SELECT 
      COUNT(r.id) as total_registrations,
      COUNT(DISTINCT r.usn) as unique_students,
      SUM(CASE WHEN r.attended = 1 THEN 1 ELSE 0 END) as total_attended,
      COUNT(DISTINCT r.event_id) as total_events
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
  `);
  const summary = summaryStmt.get(...filterParams) as any;

  // Breakdown by Semester (Year-wise: 1st yr: 1-2, 2nd yr: 3-4, 3rd yr: 5-6, 4th yr: 7-8)
  const bySemester = db.prepare(`
    SELECT 
      r.semester,
      COUNT(r.id) as registrations,
      SUM(CASE WHEN r.attended = 1 THEN 1 ELSE 0 END) as attended,
      COUNT(DISTINCT r.usn) as student_count
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
    GROUP BY r.semester
    ORDER BY r.semester ASC
  `).all(...filterParams) as any[];

  // Breakdown by Section
  const bySection = db.prepare(`
    SELECT 
      r.section,
      COUNT(r.id) as registrations,
      SUM(CASE WHEN r.attended = 1 THEN 1 ELSE 0 END) as attended,
      COUNT(DISTINCT r.usn) as student_count
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
    GROUP BY r.section
    ORDER BY r.section ASC
  `).all(...filterParams) as any[];

  // Breakdown by Event Category (Hackathon, Workshop, Cultural, Sports, etc.)
  const byCategory = db.prepare(`
    SELECT 
      e.category,
      COUNT(r.id) as registrations,
      SUM(CASE WHEN r.attended = 1 THEN 1 ELSE 0 END) as attended,
      COUNT(DISTINCT r.usn) as student_count
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
    GROUP BY e.category
    ORDER BY registrations DESC
  `).all(...filterParams) as any[];

  // Student-level Roster / Scorecard
  const studentRoster = db.prepare(`
    SELECT 
      r.usn,
      r.student_name,
      r.department,
      r.semester,
      r.section,
      COUNT(r.id) as total_registered,
      SUM(CASE WHEN r.attended = 1 THEN 1 ELSE 0 END) as total_attended,
      (SELECT COUNT(*) FROM certificates c WHERE c.recipient_usn = r.usn) as certificates_count,
      (SELECT COUNT(*) FROM user_badges ub JOIN users u ON ub.user_id = u.id WHERE u.usn = r.usn) as badges_count
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
    GROUP BY r.usn, r.student_name, r.department, r.semester, r.section
    ORDER BY total_attended DESC, total_registered DESC
  `).all(...filterParams) as any[];

  // CSV Export support
  if (format === 'csv') {
    const headers = ['USN', 'Student Name', 'Department', 'Semester', 'Section', 'Events Registered', 'Events Attended', 'Attendance %', 'Certificates Earned', 'Badges Earned'];
    const rows = studentRoster.map((s) => {
      const rate = s.total_registered > 0 ? Math.round((s.total_attended / s.total_registered) * 100) : 0;
      return [
        `"${s.usn}"`,
        `"${s.student_name.replace(/"/g, '""')}"`,
        `"${s.department}"`,
        s.semester,
        `"${s.section}"`,
        s.total_registered,
        s.total_attended,
        `"${rate}%"`,
        s.certificates_count,
        s.badges_count,
      ].join(',');
    });

    const csvData = [headers.join(','), ...rows].join('\n');
    c.header('Content-Type', 'text/csv; charset=utf-8');
    c.header('Content-Disposition', 'attachment; filename="cocurricular_participation_report.csv"');
    return c.text(csvData);
  }

  return c.json({
    summary: {
      total_registrations: summary?.total_registrations || 0,
      unique_students: summary?.unique_students || 0,
      total_attended: summary?.total_attended || 0,
      total_events: summary?.total_events || 0,
      overall_attendance_rate: summary?.total_registrations > 0
        ? Math.round((summary.total_attended / summary.total_registrations) * 100)
        : 0,
    },
    by_semester: bySemester,
    by_section: bySection,
    by_category: byCategory,
    student_roster: studentRoster,
  });
});
