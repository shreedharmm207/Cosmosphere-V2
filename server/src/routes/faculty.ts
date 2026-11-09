import { Hono } from 'hono';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/rbac.js';

export const facultyRouter = new Hono();

// Faculty members (general faculty, faculty coordinators, admins, super admins) can access
facultyRouter.use('*', requireAuth(), requireRole('super_admin', 'admin', 'faculty_coordinator', 'faculty'));

/**
 * 1. GET /api/v1/faculty/attendance-check
 * Fetches verified student attendees filtered by date, time range, event name, or student USN/name
 * Used by teachers to confirm if a student was absent from class because they were participating
 * in an authorized event/competition.
 */
facultyRouter.get('/attendance-check', async (c) => {
  const query = c.req.query();
  const db = getDb();

  const eventName = query.event_name ? query.event_name.trim().toLowerCase() : null;
  const date = query.date ? query.date.trim() : null; // YYYY-MM-DD
  const timeStart = query.time_start ? query.time_start.trim() : null; // HH:MM
  const timeEnd = query.time_end ? query.time_end.trim() : null; // HH:MM
  const semester = query.semester && query.semester !== 'all' ? Number(query.semester) : null;
  const section = query.section && query.section !== 'all' ? query.section.trim().toUpperCase() : null;
  const search = query.search ? query.search.trim().toLowerCase() : null;

  let sql = `
    SELECT 
      er.id as registration_id,
      er.usn,
      er.student_name,
      er.semester,
      er.section,
      er.department,
      er.attended,
      er.attended_at,
      er.status as registration_status,
      e.id as event_id,
      e.title as event_title,
      e.category as event_category,
      e.venue,
      e.start_time,
      e.end_time,
      u.full_name as verified_by_name
    FROM event_registrations er
    JOIN events e ON er.event_id = e.id
    LEFT JOIN users u ON er.verified_by = u.id
    WHERE er.attended = 1
  `;
  const params: any[] = [];

  if (eventName) {
    sql += ` AND LOWER(e.title) LIKE ?`;
    params.push(`%${eventName}%`);
  }

  if (date) {
    sql += ` AND (e.start_time LIKE ? OR substr(e.start_time, 1, 10) = ?)`;
    params.push(`${date}%`, date);
  }

  if (timeStart) {
    sql += ` AND time(e.start_time) >= time(?)`;
    params.push(timeStart);
  }

  if (timeEnd) {
    sql += ` AND time(e.end_time) <= time(?)`;
    params.push(timeEnd);
  }

  if (semester) {
    sql += ` AND er.semester = ?`;
    params.push(semester);
  }

  if (section) {
    sql += ` AND er.section = ?`;
    params.push(section);
  }

  if (search) {
    sql += ` AND (LOWER(er.student_name) LIKE ? OR LOWER(er.usn) LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  sql += ` ORDER BY e.start_time DESC, er.semester ASC, er.section ASC, er.student_name ASC`;

  try {
    const records = db.prepare(sql).all(...params) as any[];

    // Grouping by event for convenience
    const eventsMap = new Map<string, any>();
    for (const r of records) {
      if (!eventsMap.has(r.event_id)) {
        eventsMap.set(r.event_id, {
          event_id: r.event_id,
          event_title: r.event_title,
          event_category: r.event_category,
          venue: r.venue,
          start_time: r.start_time,
          end_time: r.end_time,
          participants_count: 0,
          attendees: [],
        });
      }
      const evt = eventsMap.get(r.event_id);
      evt.participants_count++;
      evt.attendees.push({
        registration_id: r.registration_id,
        usn: r.usn,
        student_name: r.student_name,
        semester: r.semester,
        section: r.section,
        attended_at: r.attended_at,
        verified_by_name: r.verified_by_name || 'COSMOS Official',
      });
    }

    return c.json({
      total_verified_absentees: records.length,
      records,
      grouped_by_event: Array.from(eventsMap.values()),
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to query student event attendance.', message: err.message }, 500);
  }
});

/**
 * 2. GET /api/v1/faculty/events/:id/report
 * Detailed comprehensive report for any event (metadata, attendance count, post-event report, certificates)
 */
facultyRouter.get('/events/:id/report', async (c) => {
  const eventId = c.req.param('id');
  const db = getDb();

  const event = db.prepare(`SELECT * FROM events WHERE id = ?`).get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event not found.' }, 404);
  }

  const attendees = db.prepare(`
    SELECT id, usn, student_name, semester, section, email, attended, attended_at
    FROM event_registrations
    WHERE event_id = ? AND attended = 1
    ORDER BY semester ASC, section ASC, student_name ASC
  `).all(eventId) as any[];

  const certificates = db.prepare(`
    SELECT certificate_ref, recipient_name, recipient_usn, type, title, issued_at
    FROM certificates
    WHERE event_id = ?
    ORDER BY issued_at DESC
  `).all(eventId) as any[];

  const coordinators = db.prepare(`
    SELECT ec.id, ec.role, u.full_name, u.usn, u.email
    FROM event_coordinators ec
    JOIN users u ON ec.user_id = u.id
    WHERE ec.event_id = ?
  `).all(eventId) as any[];

  return c.json({
    event,
    total_attended: attendees.length,
    attendees,
    certificates,
    coordinators,
  });
});
