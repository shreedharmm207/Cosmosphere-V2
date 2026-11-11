import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';
import { UPLOAD_LIMITS } from '../config/uploadLimits.js';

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
adminRouter.get('/users', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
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

// 5. CO-CURRICULAR PARTICIPATION & ACHIEVEMENTS REPORTS (Year-wise, Section-wise, Student-wise, Date/Event verification)
adminRouter.get('/reports/participation', requireRole('super_admin', 'admin', 'faculty_coordinator', 'faculty'), async (c) => {
  const db = getDb();
  const semesterQuery = c.req.query('semester');
  const sectionQuery = c.req.query('section');
  const categoryQuery = c.req.query('category');
  const searchQuery = c.req.query('search');
  const dateQuery = c.req.query('date');
  const eventQuery = c.req.query('event');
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

  if (dateQuery && dateQuery.trim() && dateQuery !== 'All') {
    filterSql += ' AND substr(e.start_time, 1, 10) = ?';
    filterParams.push(dateQuery.trim());
  }

  if (eventQuery && eventQuery.trim() && eventQuery !== 'All') {
    filterSql += ' AND (e.id = ? OR e.title LIKE ?)';
    filterParams.push(eventQuery.trim(), `%${eventQuery.trim()}%`);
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

  const attendanceLogs = db.prepare(`
    SELECT 
      r.id, r.usn, r.student_name, r.semester, r.section,
      e.id as event_id, e.title as event_title, e.category as event_category,
      e.start_time as event_start, e.venue as event_venue,
      r.attended, r.attended_at
    FROM event_registrations r
    JOIN events e ON r.event_id = e.id
    ${filterSql}
    ORDER BY e.start_time DESC, r.student_name ASC
    LIMIT 200
  `).all(...filterParams) as any[];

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
    attendance_logs: attendanceLogs,
  });
});

// 6. HOD PROFILE UPDATE (HOD name can be changed, email is fixed)
adminRouter.patch('/hod-profile', requireRole('super_admin', 'admin'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();
  try {
    const { full_name, phone, bio } = await c.req.json();
    if (!full_name || !full_name.trim()) {
      return c.json({ error: 'HOD Name cannot be empty.' }, 400);
    }

    db.prepare(`
      UPDATE users 
      SET full_name = ?, phone = COALESCE(?, phone), bio = COALESCE(?, bio), updated_at = datetime('now')
      WHERE email = 'hod.cse@jnnce.ac.in' OR id = ?
    `).run(full_name.trim(), phone ? phone.trim() : null, bio ? bio.trim() : null, actor.id);

    const updated = db.prepare(`SELECT id, email, full_name, phone, bio, department FROM users WHERE email = 'hod.cse@jnnce.ac.in' OR id = ?`).get(actor.id);
    return c.json({ message: 'HOD Profile updated successfully.', hod: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update HOD profile', message: err.message }, 500);
  }
});

// 7. FACULTY MANAGEMENT (HOD gives COSMOS coordinator or general faculty access)
adminRouter.get('/faculty', requireRole('super_admin', 'admin', 'faculty_coordinator', 'faculty'), async (c) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.phone, u.department, u.bio, r.name as role_name
    FROM users u
    JOIN user_roles ur ON u.id = ur.user_id
    JOIN roles r ON ur.role_id = r.id
    WHERE r.name IN ('faculty', 'faculty_coordinator', 'admin')
    ORDER BY u.full_name ASC
  `).all() as any[];

  return c.json({ faculty: rows });
});

adminRouter.post('/faculty', requireRole('super_admin', 'admin'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();
  try {
    const { full_name, email, role, phone } = await c.req.json();
    if (!full_name || !email) {
      return c.json({ error: 'Full name and institutional email are required.' }, 400);
    }

    const assignedRole = role === 'faculty_coordinator' ? 'role_faculty_coordinator' : 'role_faculty';
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = full_name.trim();

    let existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail) as any;
    let userId = existing?.id;

    if (!existing) {
      userId = `usr_fac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const defaultPass = bcrypt.hashSync('CosmoFaculty2026!', 10);
      db.prepare(`
        INSERT INTO users (id, email, password_hash, full_name, department, phone, is_active, is_first_login_completed)
        VALUES (?, ?, ?, ?, 'CSE', ?, 1, 1)
      `).run(userId, cleanEmail, defaultPass, cleanName, phone ? phone.trim() : null);
    } else {
      db.prepare(`UPDATE users SET full_name = ?, phone = COALESCE(?, phone) WHERE id = ?`).run(cleanName, phone ? phone.trim() : null, userId);
    }

    // Set role
    db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(userId);
    db.prepare('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)').run(userId, assignedRole, actor.id);

    return c.json({
      message: `Faculty member ${cleanName} designated with ${role === 'faculty_coordinator' ? 'COSMOS Coordinator' : 'General Faculty'} privileges.`,
      faculty: { id: userId, email: cleanEmail, full_name: cleanName, role: role === 'faculty_coordinator' ? 'faculty_coordinator' : 'faculty' },
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to assign faculty member', message: err.message }, 500);
  }
});

adminRouter.patch('/faculty/:id/role', requireRole('super_admin', 'admin'), async (c) => {
  const facultyId = c.req.param('id');
  const actor = c.get('user')!;
  const db = getDb();
  try {
    const { role } = await c.req.json();
    const targetRole = role === 'faculty_coordinator' ? 'role_faculty_coordinator' : 'role_faculty';

    db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(facultyId);
    db.prepare('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)').run(facultyId, targetRole, actor.id);

    return c.json({ message: `Faculty role updated to ${role}.` });
  } catch (err: any) {
    return c.json({ error: 'Failed to update faculty role', message: err.message }, 500);
  }
});

adminRouter.patch('/faculty/:id', requireRole('super_admin', 'admin'), async (c) => {
  const facultyId = c.req.param('id');
  const db = getDb();
  try {
    const { full_name, email, phone, bio, department } = await c.req.json();
    const existing = db.prepare('SELECT id, email FROM users WHERE id = ?').get(facultyId) as any;
    if (!existing) {
      return c.json({ error: 'Faculty member not found.' }, 404);
    }

    db.prepare(`
      UPDATE users
      SET full_name = COALESCE(?, full_name),
          email = COALESCE(?, email),
          phone = COALESCE(?, phone),
          bio = COALESCE(?, bio),
          department = COALESCE(?, department),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      full_name ? full_name.trim() : null,
      email ? email.trim().toLowerCase() : null,
      phone !== undefined ? phone.trim() : null,
      bio !== undefined ? bio.trim() : null,
      department ? department.trim() : null,
      facultyId
    );

    const updated = db.prepare('SELECT id, email, full_name, department, phone, bio FROM users WHERE id = ?').get(facultyId);
    return c.json({ message: 'Faculty record updated successfully.', faculty: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update faculty member', message: err.message }, 500);
  }
});

adminRouter.delete('/faculty/:id', requireRole('super_admin', 'admin'), async (c) => {
  const facultyId = c.req.param('id');
  const actor = c.get('user')!;
  const db = getDb();
  try {
    if (facultyId === actor.id) {
      return c.json({ error: 'Cannot delete your own administrative account.' }, 400);
    }
    const target = db.prepare('SELECT id, email, full_name FROM users WHERE id = ?').get(facultyId) as any;
    if (!target) {
      return c.json({ error: 'Faculty member not found.' }, 404);
    }
    const roles = db.prepare(`SELECT r.name FROM user_roles ur JOIN roles r ON ur.role_id = r.id WHERE ur.user_id = ?`).all(facultyId) as any[];
    if (roles.some((r: any) => r.name === 'admin' || r.name === 'super_admin')) {
      return c.json({ error: 'Cannot delete department head or super admin account.' }, 403);
    }

    db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(facultyId);
    db.prepare('DELETE FROM users WHERE id = ?').run(facultyId);

    return c.json({ message: `Faculty member ${target.full_name} (${target.email}) deleted successfully.` });
  } catch (err: any) {
    return c.json({ error: 'Failed to delete faculty member', message: err.message }, 500);
  }
});

// 7b. BULK FACULTY UPLOAD (EXCEL / CSV IMPORT)
adminRouter.post('/faculty/bulk-upload', requireRole('super_admin', 'admin'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();
  try {
    const { faculty } = await c.req.json();
    if (!Array.isArray(faculty) || faculty.length === 0) {
      return c.json({ error: 'Please provide a non-empty array of faculty records.' }, 400);
    }
    if (faculty.length > UPLOAD_LIMITS.BULK_ROSTER.maxFacultyPerBatch) {
      return c.json({
        error: `Batch size (${faculty.length} faculty) exceeds maximum allowed limit of ${UPLOAD_LIMITS.BULK_ROSTER.maxFacultyPerBatch} faculty per upload.`
      }, 400);
    }

    let inserted = 0;
    let updated = 0;

    const findStmt = db.prepare('SELECT id, email, full_name FROM users WHERE LOWER(email) = ?');
    const insertStmt = db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, department, phone, bio, is_active, is_first_login_completed)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    const updateStmt = db.prepare(`
      UPDATE users
      SET full_name = ?, phone = COALESCE(?, phone), bio = COALESCE(?, bio), department = COALESCE(?, department), updated_at = datetime('now')
      WHERE id = ?
    `);
    const clearRolesStmt = db.prepare('DELETE FROM user_roles WHERE user_id = ?');
    const roleStmt = db.prepare('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)');

    const defaultPass = bcrypt.hashSync('CosmoFaculty2026!', 10);

    for (const f of faculty) {
      const name = (f.name || f.full_name || f.faculty_name || '').trim();
      const email = (f.email || '').trim().toLowerCase();
      const roleStr = String(f.role || f.role_name || '').toLowerCase();
      const role = roleStr.includes('coordinator') ? 'role_faculty_coordinator' : 'role_faculty';
      const phone = f.phone ? String(f.phone).trim() : null;
      const department = (f.department || f.dept || 'CSE').trim().toUpperCase();
      const bio = f.bio ? String(f.bio).trim() : null;

      if (!email || !name) continue;

      const existing = findStmt.get(email) as any;
      let userId: string;

      if (existing) {
        userId = existing.id;
        updateStmt.run(name, phone, bio, department, userId);
        updated++;
      } else {
        userId = `usr_fac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        insertStmt.run(userId, email, defaultPass, name, department, phone, bio);
        inserted++;
      }

      clearRolesStmt.run(userId);
      roleStmt.run(userId, role, actor.id);
    }

    return c.json({
      message: `Bulk faculty import completed successfully.`,
      stats: { total_processed: faculty.length, newly_added: inserted, updated },
    });
  } catch (err: any) {
    return c.json({ error: 'Bulk faculty upload failed', message: err.message }, 500);
  }
});

// 8. BULK STUDENT MANAGEMENT SECTIONWISE (EXCEL / CSV IMPORT)
adminRouter.post('/students/bulk-upload', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  try {
    const { students } = await c.req.json();
    if (!Array.isArray(students) || students.length === 0) {
      return c.json({ error: 'Please provide a non-empty array of student records.' }, 400);
    }
    if (students.length > UPLOAD_LIMITS.BULK_ROSTER.maxStudentsPerBatch) {
      return c.json({
        error: `Batch size (${students.length} students) exceeds maximum allowed limit of ${UPLOAD_LIMITS.BULK_ROSTER.maxStudentsPerBatch} students per upload.`
      }, 400);
    }

    let inserted = 0;
    let updated = 0;

    const findStmt = db.prepare('SELECT id, is_first_login_completed, email FROM users WHERE UPPER(usn) = ?');
    const insertStmt = db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, usn, department, semester, section, phone, bio, is_active, is_first_login_completed)
      VALUES (?, ?, ?, ?, ?, 'CSE', ?, ?, ?, ?, 1, ?)
    `);
    const updateStmt = db.prepare(`
      UPDATE users 
      SET full_name = ?, semester = ?, section = ?, phone = COALESCE(?, phone), bio = COALESCE(?, bio),
          email = CASE WHEN is_first_login_completed = 0 AND ? IS NOT NULL THEN ? ELSE email END,
          updated_at = datetime('now')
      WHERE id = ?
    `);
    const roleStmt = db.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)');

    for (const s of students) {
      const name = (s.name || s.student_name || s.full_name || '').trim();
      const usn = (s.usn || '').trim().toUpperCase();
      const sem = Number(s.semester || s.sem) || 1;
      const sec = (s.section || s.sec || 'A').trim().toUpperCase();
      const phone = s.phone ? String(s.phone).trim() : null;
      const bio = s.bio ? String(s.bio).trim() : null;
      const providedEmail = s.email && String(s.email).includes('@') ? String(s.email).trim().toLowerCase() : null;

      if (!usn || !name) continue;

      const existing = findStmt.get(usn) as any;
      if (existing) {
        updateStmt.run(name, sem, sec, phone, bio, providedEmail, providedEmail, existing.id);
        updated++;
      } else {
        const id = `usr_std_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const email = providedEmail || `temp_${usn.toLowerCase()}@jnnce.ac.in`;
        const firstLoginCompleted = providedEmail ? 1 : 0;
        // Temporary placeholder password (will be overwritten by student on first sign in with OTP)
        const tempPass = bcrypt.hashSync(`JnnceInit2026!`, 8);
        insertStmt.run(id, email, tempPass, name, usn, sem, sec, phone, bio, firstLoginCompleted);
        roleStmt.run(id, 'role_student');
        inserted++;
      }
    }

    return c.json({
      message: `Bulk student import completed successfully.`,
      stats: { total_processed: students.length, newly_added: inserted, updated },
    });
  } catch (err: any) {
    return c.json({ error: 'Bulk upload failed', message: err.message }, 500);
  }
});

// 9. SECTION-WIDE SEMESTER PROMOTION
adminRouter.post('/students/promote-section', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  try {
    const { current_semester, current_section, new_semester, new_section } = await c.req.json();
    if (!current_semester || !current_section || !new_semester) {
      return c.json({ error: 'Current semester, current section, and new semester are required.' }, 400);
    }

    const curSem = Number(current_semester);
    const curSec = String(current_section).trim().toUpperCase();
    const nSem = Number(new_semester);
    const nSec = new_section ? String(new_section).trim().toUpperCase() : curSec;

    const countBefore = (db.prepare(`
      SELECT COUNT(*) as count FROM users WHERE semester = ? AND UPPER(section) = ?
    `).get(curSem, curSec) as any).count;

    db.prepare(`
      UPDATE users 
      SET semester = ?, section = ?, updated_at = datetime('now')
      WHERE semester = ? AND UPPER(section) = ?
    `).run(nSem, nSec, curSem, curSec);

    return c.json({
      message: `Section promotion successful: Promoted ${countBefore} students from Semester ${curSem} (Sec ${curSec}) to Semester ${nSem} (Sec ${nSec}).`,
      promoted_count: countBefore,
    });
  } catch (err: any) {
    return c.json({ error: 'Promotion failed', message: err.message }, 500);
  }
});

// 10. EDIT INDIVIDUAL STUDENT
adminRouter.patch('/students/:id', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const studentId = c.req.param('id');
  const db = getDb();
  try {
    const { full_name, usn, semester, section, phone, email, bio } = await c.req.json();

    const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(studentId) as any;
    if (!existing) {
      return c.json({ error: 'Student not found.' }, 404);
    }

    db.prepare(`
      UPDATE users
      SET full_name = COALESCE(?, full_name),
          usn = COALESCE(?, usn),
          semester = COALESCE(?, semester),
          section = COALESCE(?, section),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          bio = COALESCE(?, bio),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      full_name ? full_name.trim() : null,
      usn ? usn.trim().toUpperCase() : null,
      semester ? Number(semester) : null,
      section ? section.trim().toUpperCase() : null,
      phone !== undefined ? phone.trim() : null,
      email !== undefined ? email.trim().toLowerCase() : null,
      bio !== undefined ? bio.trim() : null,
      studentId
    );

    const updated = db.prepare('SELECT id, full_name, usn, email, semester, section, phone, bio FROM users WHERE id = ?').get(studentId);
    return c.json({ message: 'Student record updated successfully.', student: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update student', message: err.message }, 500);
  }
});

// 10b. CREATE INDIVIDUAL STUDENT
adminRouter.post('/students', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  try {
    const { full_name, usn, semester, section, phone, email, bio } = await c.req.json();
    if (!full_name || !usn) {
      return c.json({ error: 'Student full name and USN are required.' }, 400);
    }
    const cleanUsn = usn.trim().toUpperCase();
    const cleanName = full_name.trim();

    const existing = db.prepare('SELECT id FROM users WHERE UPPER(usn) = ?').get(cleanUsn) as any;
    if (existing) {
      return c.json({ error: `Student with USN ${cleanUsn} already exists.` }, 409);
    }

    const id = `usr_std_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const studentEmail = email && email.trim() ? email.trim().toLowerCase() : `temp_${cleanUsn.toLowerCase()}@jnnce.ac.in`;
    const tempPass = bcrypt.hashSync('JnnceInit2026!', 8);
    const firstLogin = email && email.trim() ? 1 : 0;

    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, usn, department, semester, section, phone, bio, is_active, is_first_login_completed)
      VALUES (?, ?, ?, ?, ?, 'CSE', ?, ?, ?, ?, 1, ?)
    `).run(
      id, studentEmail, tempPass, cleanName, cleanUsn,
      semester ? Number(semester) : 1,
      section ? section.trim().toUpperCase() : 'A',
      phone ? phone.trim() : null,
      bio ? bio.trim() : null,
      firstLogin
    );

    db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').run(id, 'role_student');

    const created = db.prepare('SELECT id, full_name, usn, email, semester, section, phone, bio FROM users WHERE id = ?').get(id);
    return c.json({ message: 'Student created successfully.', student: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create student', message: err.message }, 500);
  }
});

// 10c. DELETE INDIVIDUAL STUDENT
adminRouter.delete('/students/:id', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const studentId = c.req.param('id');
  const db = getDb();
  try {
    const target = db.prepare('SELECT id, full_name, usn FROM users WHERE id = ?').get(studentId) as any;
    if (!target) {
      return c.json({ error: 'Student not found.' }, 404);
    }
    db.prepare('DELETE FROM event_registrations WHERE user_id = ?').run(studentId);
    db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(studentId);
    db.prepare('DELETE FROM users WHERE id = ?').run(studentId);

    return c.json({ message: `Student ${target.full_name} (${target.usn}) deleted successfully.` });
  } catch (err: any) {
    return c.json({ error: 'Failed to delete student', message: err.message }, 500);
  }
});

// 11. RESET STUDENT EMAIL (Contact COSMOS Coordinator workflow)
adminRouter.post('/students/:id/reset-email', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const studentId = c.req.param('id');
  const db = getDb();
  try {
    const { new_email } = await c.req.json();
    const student = db.prepare('SELECT id, usn, email FROM users WHERE id = ?').get(studentId) as any;
    if (!student) {
      return c.json({ error: 'Student not found.' }, 404);
    }

    if (new_email && new_email.trim()) {
      const cleanEmail = new_email.trim().toLowerCase();
      db.prepare(`
        UPDATE users 
        SET email = ?, is_first_login_completed = 1, updated_at = datetime('now')
        WHERE id = ?
      `).run(cleanEmail, studentId);
      return c.json({ message: `Student email updated to ${cleanEmail}.` });
    } else {
      // Reset back to placeholder so student can repeat First-Time Sign In with OTP
      const tempEmail = `temp_${student.usn.toLowerCase()}@jnnce.ac.in`;
      db.prepare(`
        UPDATE users 
        SET email = ?, is_first_login_completed = 0, otp_code = NULL, updated_at = datetime('now')
        WHERE id = ?
      `).run(tempEmail, studentId);
      return c.json({ message: `Student email access reset. The student can now activate with their new email via First-Time Sign In.` });
    }
  } catch (err: any) {
    return c.json({ error: 'Failed to reset email', message: err.message }, 500);
  }
});

// 12. STORAGE & SPACE RECLAMATION TELEMETRY
adminRouter.get('/maintenance/storage', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  try {
    const totalStudents = (db.prepare(`SELECT COUNT(*) as count FROM users u JOIN user_roles ur ON u.id = ur.user_id JOIN roles r ON ur.role_id = r.id WHERE r.name = 'student'`).get() as any)?.count || 0;
    const totalEvents = (db.prepare(`SELECT COUNT(*) as count FROM events`).get() as any)?.count || 0;
    const totalRegistrations = (db.prepare(`SELECT COUNT(*) as count FROM event_registrations`).get() as any)?.count || 0;
    const totalAttendanceLogs = (db.prepare(`SELECT COUNT(*) as count FROM attendance_logs`).get() as any)?.count || 0;

    const oldAttendance1Yr = (db.prepare(`SELECT COUNT(*) as count FROM attendance_logs WHERE verified_at < datetime('now', '-1 year')`).get() as any)?.count || 0;
    const oldAttendance2Yr = (db.prepare(`SELECT COUNT(*) as count FROM attendance_logs WHERE verified_at < datetime('now', '-2 year')`).get() as any)?.count || 0;

    const expiredOtps = (db.prepare(`SELECT COUNT(*) as count FROM users WHERE otp_code IS NOT NULL AND (otp_expires_at < datetime('now') OR otp_expires_at IS NULL)`).get() as any)?.count || 0;
    const totalAuditLogs = (db.prepare(`SELECT COUNT(*) as count FROM audit_logs`).get() as any)?.count || 0;
    const oldAuditLogs2Yr = (db.prepare(`SELECT COUNT(*) as count FROM audit_logs WHERE created_at < datetime('now', '-2 year')`).get() as any)?.count || 0;

    let dbSizeBytes = 0;
    try {
      const pageCount = (db.prepare(`PRAGMA page_count;`).get() as any)?.page_count || 0;
      const pageSize = (db.prepare(`PRAGMA page_size;`).get() as any)?.page_size || 4096;
      dbSizeBytes = pageCount * pageSize;
    } catch {
      dbSizeBytes = 0;
    }

    return c.json({
      telemetry: {
        total_students: totalStudents,
        total_events: totalEvents,
        total_registrations: totalRegistrations,
        total_attendance_logs: totalAttendanceLogs,
        attendance_logs_older_than_1_year: oldAttendance1Yr,
        attendance_logs_older_than_2_years: oldAttendance2Yr,
        expired_otps_count: expiredOtps,
        total_audit_logs: totalAuditLogs,
        audit_logs_older_than_2_years: oldAuditLogs2Yr,
        estimated_database_size_mb: Number((dbSizeBytes / (1024 * 1024)).toFixed(2)),
      }
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to retrieve storage telemetry', message: err.message }, 500);
  }
});

// 13. EXECUTE APPROVED DATA PURGE & VACUUM (Autonomous Space Recovery)
adminRouter.post('/maintenance/purge', requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const db = getDb();
  const actor = (c as any).user;
  try {
    const {
      purge_attendance_older_than_months,
      purge_expired_otps = true,
      purge_audit_logs_older_than_months,
      run_vacuum = true,
    } = await c.req.json();

    let purgedAttendance = 0;
    let purgedOtps = 0;
    let purgedAudits = 0;

    // Purge old raw GPS/device attendance logs while keeping registration status intact
    if (purge_attendance_older_than_months && Number(purge_attendance_older_than_months) > 0) {
      const months = Number(purge_attendance_older_than_months);
      const res = db.prepare(`
        DELETE FROM attendance_logs 
        WHERE verified_at < datetime('now', '-' || ? || ' months')
      `).run(months);
      purgedAttendance = Number(res.changes);
    }

    // Purge expired OTP codes and cleanup temporary activation tokens
    if (purge_expired_otps) {
      const res = db.prepare(`
        UPDATE users 
        SET otp_code = NULL, otp_expires_at = NULL 
        WHERE otp_code IS NOT NULL AND (otp_expires_at < datetime('now') OR otp_expires_at IS NULL)
      `).run();
      purgedOtps = Number(res.changes);
    }

    // Optional audit log pruning (only older than X months, e.g. 24 months)
    if (purge_audit_logs_older_than_months && Number(purge_audit_logs_older_than_months) >= 12) {
      const months = Number(purge_audit_logs_older_than_months);
      const res = db.prepare(`
        DELETE FROM audit_logs 
        WHERE created_at < datetime('now', '-' || ? || ' months')
      `).run(months);
      purgedAudits = Number(res.changes);
    }

    // Execute SQLite VACUUM to physically reclaim free pages from disk
    if (run_vacuum) {
      try {
        db.exec('VACUUM;');
      } catch (vacuumErr: any) {
        console.warn('[Maintenance] VACUUM skipped or warning:', vacuumErr.message);
      }
    }

    // Calculate new DB size
    let newDbSizeBytes = 0;
    try {
      const pageCount = (db.prepare(`PRAGMA page_count;`).get() as any)?.page_count || 0;
      const pageSize = (db.prepare(`PRAGMA page_size;`).get() as any)?.page_size || 4096;
      newDbSizeBytes = pageCount * pageSize;
    } catch {}

    // Record maintenance event in audit trail
    recordAudit({
      actorId: actor?.id || 'coord_system',
      actorEmail: actor?.email || 'admin@jnnce.ac.in',
      action: 'DATA_MAINTENANCE_PURGE',
      entityType: 'database',
      entityId: 'sqlite',
      details: {
        purged_attendance_rows: purgedAttendance,
        purged_expired_otps: purgedOtps,
        purged_audit_logs: purgedAudits,
        vacuum_executed: run_vacuum,
        new_size_mb: Number((newDbSizeBytes / (1024 * 1024)).toFixed(2)),
      },
    });

    return c.json({
      message: 'Autonomous data maintenance & space recovery completed successfully.',
      purged: {
        attendance_logs: purgedAttendance,
        expired_otps: purgedOtps,
        audit_logs: purgedAudits,
        vacuum_reclaimed: run_vacuum,
        current_db_size_mb: Number((newDbSizeBytes / (1024 * 1024)).toFixed(2)),
      }
    });
  } catch (err: any) {
    return c.json({ error: 'Maintenance purge failed', message: err.message }, 500);
  }
});
