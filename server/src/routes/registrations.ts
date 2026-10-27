import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const registrationsRouter = new Hono();

const registerForEventSchema = z.object({
  student_name: z.string().min(2),
  usn: z.string().min(5).max(15).transform((v) => v.trim().toUpperCase()),
  email: z.string().email(),
  department: z.string().default('CSE'),
  semester: z.number().int().min(1).max(8),
  section: z.string().min(1).max(2).transform((v) => v.trim().toUpperCase()),
  phone: z.string().min(10).max(15),
});

// 1. CONCURRENCY-SAFE EVENT REGISTRATION
registrationsRouter.post('/:eventId', async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user'); // Optional: can register if logged in or guest
  const db = getDb();

  try {
    const body = await c.req.json();
    const parsed = registerForEventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const { student_name, usn, email, department, semester, section, phone } = parsed.data;

    // Use SQLite IMMEDIATE TRANSACTION for atomic race-free concurrency lock
    db.exec('BEGIN IMMEDIATE');

    try {
      // 1. Fetch Event with lock
      const event = db.prepare(`
        SELECT id, title, max_capacity, current_count, registration_deadline,
               is_registration_open, status, eligible_branches, eligible_semesters
        FROM events WHERE id = ?
      `).get(eventId) as any;

      if (!event) {
        db.exec('ROLLBACK');
        return c.json({ error: 'Event not found.' }, 404);
      }

      if (event.status !== 'upcoming' && event.status !== 'ongoing') {
        db.exec('ROLLBACK');
        return c.json({ error: `Event is currently ${event.status}. Registrations are closed.` }, 400);
      }

      if (event.is_registration_open !== 1) {
        db.exec('ROLLBACK');
        return c.json({ error: 'Registration for this event has been temporarily closed by coordinators.' }, 400);
      }

      if (new Date(event.registration_deadline) < new Date()) {
        db.exec('ROLLBACK');
        return c.json({ error: 'The registration deadline for this event has passed.' }, 400);
      }

      // 2. Check Eligibility (Branch & Semester)
      try {
        const eligibleBranches: string[] = JSON.parse(event.eligible_branches || '["ALL"]');
        if (!eligibleBranches.includes('ALL') && !eligibleBranches.includes(department.toUpperCase())) {
          db.exec('ROLLBACK');
          return c.json({
            error: `Department ${department} is not eligible for this event. Eligible branches: ${eligibleBranches.join(', ')}`,
          }, 400);
        }

        const eligibleSemesters: number[] = JSON.parse(event.eligible_semesters || '[1,2,3,4,5,6,7,8]');
        if (!eligibleSemesters.includes(semester)) {
          db.exec('ROLLBACK');
          return c.json({
            error: `Semester ${semester} is not eligible for this event. Eligible semesters: ${eligibleSemesters.join(', ')}`,
          }, 400);
        }
      } catch {
        // ignore JSON parse issue and allow
      }

      // 3. Check Duplicate Registration (USN + Event)
      const existingReg = db.prepare(`
        SELECT id, registration_ref, status
        FROM event_registrations
        WHERE event_id = ? AND usn = ?
      `).get(eventId, usn) as any;

      if (existingReg && existingReg.status === 'confirmed') {
        db.exec('ROLLBACK');
        return c.json({
          error: `Student with USN ${usn} is already registered for this event.`,
          registration_ref: existingReg.registration_ref,
          status: existingReg.status,
        }, 409);
      }

      // 4. Atomic Capacity Enforcement
      if (event.current_count >= event.max_capacity) {
        db.exec('ROLLBACK');
        return c.json({
          error: 'Event is fully booked. Maximum capacity has been reached.',
          capacity: event.max_capacity,
          current: event.current_count,
        }, 422);
      }

      // 5. Generate Collision-Proof Reference Code and Persist
      const regId = existingReg ? existingReg.id : `reg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const randomCode = `${Date.now().toString().slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`;
      const registrationRef = existingReg ? existingReg.registration_ref : `REG-CSM-${randomCode}`;
      const userId = user ? user.id : null;

      if (existingReg && existingReg.status === 'cancelled') {
        // Reactivate previously cancelled registration
        db.prepare(`
          UPDATE event_registrations
          SET user_id = ?, student_name = ?, email = ?, department = ?, semester = ?, section = ?, phone = ?, status = 'confirmed', created_at = datetime('now')
          WHERE id = ?
        `).run(userId, student_name, email, department, semester, section, phone, existingReg.id);
      } else {
        db.prepare(`
          INSERT INTO event_registrations (
            id, event_id, user_id, registration_ref, student_name, usn, email,
            department, semester, section, phone, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
        `).run(regId, eventId, userId, registrationRef, student_name, usn, email, department, semester, section, phone);
      }

      // Increment count atomically
      db.prepare('UPDATE events SET current_count = current_count + 1 WHERE id = ?').run(eventId);

      db.exec('COMMIT');

      return c.json({
        message: 'Registration confirmed successfully!',
        registration: {
          id: regId,
          event_id: eventId,
          event_title: event.title,
          registration_ref: registrationRef,
          student_name,
          usn,
          status: 'confirmed',
          registered_at: new Date().toISOString(),
        },
      }, 201);
    } catch (innerErr) {
      db.exec('ROLLBACK');
      throw innerErr;
    }
  } catch (err: any) {
    return c.json({ error: 'Failed to process registration', message: err.message }, 500);
  }
});

// 2. GET CURRENT USER'S REGISTRATIONS
registrationsRouter.get('/my', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  let registrations: any[] = [];
  if (user.usn) {
    registrations = db.prepare(`
      SELECT r.*, e.title as event_title, e.start_time, e.venue, e.category, e.slug as event_slug
      FROM event_registrations r
      JOIN events e ON r.event_id = e.id
      WHERE r.user_id = ? OR r.usn = ?
      ORDER BY r.created_at DESC
    `).all(user.id, user.usn);
  } else {
    registrations = db.prepare(`
      SELECT r.*, e.title as event_title, e.start_time, e.venue, e.category, e.slug as event_slug
      FROM event_registrations r
      JOIN events e ON r.event_id = e.id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `).all(user.id);
  }

  return c.json({ registrations });
});

// 3. GET ATTENDEES FOR AN EVENT (Coordinator / Admin)
registrationsRouter.get('/event/:eventId', requireAuth(), requirePermission('events:read'), async (c) => {
  const eventId = c.req.param('eventId');
  const db = getDb();

  const event = db.prepare('SELECT id, title, max_capacity, current_count FROM events WHERE id = ?').get(eventId);
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  const attendees = db.prepare(`
    SELECT id, registration_ref, student_name, usn, email, department, semester, section, phone, status, created_at
    FROM event_registrations
    WHERE event_id = ?
    ORDER BY created_at ASC
  `).all(eventId);

  return c.json({ event, attendees });
});

// 4. EXPORT ATTENDEES AS CSV (Coordinator / Admin)
registrationsRouter.get('/event/:eventId/export', requireAuth(), requirePermission('events:export'), async (c) => {
  const eventId = c.req.param('eventId');
  const db = getDb();

  const event = db.prepare('SELECT title FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  const attendees = db.prepare(`
    SELECT registration_ref, student_name, usn, email, department, semester, section, phone, status, created_at
    FROM event_registrations
    WHERE event_id = ?
    ORDER BY created_at ASC
  `).all(eventId) as any[];

  // Build CSV
  const headers = ['Registration Ref', 'Student Name', 'USN', 'Email', 'Department', 'Semester', 'Section', 'Phone', 'Status', 'Registered At'];
  const rows = attendees.map((a) => [
    `"${a.registration_ref}"`,
    `"${a.student_name.replace(/"/g, '""')}"`,
    `"${a.usn}"`,
    `"${a.email}"`,
    `"${a.department}"`,
    a.semester,
    `"${a.section}"`,
    `"${a.phone}"`,
    `"${a.status}"`,
    `"${a.created_at}"`,
  ].join(','));

  const csvContent = [headers.join(','), ...rows].join('\n');
  const safeTitle = event.title.replace(/[^a-zA-Z0-9_-]/g, '_');

  c.header('Content-Type', 'text/csv; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename="${safeTitle}_attendees.csv"`);
  return c.text(csvContent);
});

// 5. CANCEL REGISTRATION
registrationsRouter.patch('/:id/cancel', requireAuth(), async (c) => {
  const regId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  db.exec('BEGIN IMMEDIATE');
  try {
    const reg = db.prepare('SELECT * FROM event_registrations WHERE id = ?').get(regId) as any;
    if (!reg) {
      db.exec('ROLLBACK');
      return c.json({ error: 'Registration record not found' }, 404);
    }

    const canCancel = reg.user_id === user.id || reg.usn === user.usn || user.roles.includes('super_admin') || user.roles.includes('faculty_coordinator');
    if (!canCancel) {
      db.exec('ROLLBACK');
      return c.json({ error: 'Forbidden. You cannot cancel this registration.' }, 403);
    }

    if (reg.status === 'cancelled') {
      db.exec('ROLLBACK');
      return c.json({ error: 'Registration is already cancelled.' }, 400);
    }

    // Update status to cancelled
    db.prepare("UPDATE event_registrations SET status = 'cancelled' WHERE id = ?").run(regId);

    // Atomically decrement event count
    db.prepare('UPDATE events SET current_count = MAX(0, current_count - 1) WHERE id = ?').run(reg.event_id);

    db.exec('COMMIT');

    // Record audit if cancelled by coordinator or admin
    if (user.id !== reg.user_id && (user.roles.includes('super_admin') || user.roles.includes('faculty_coordinator'))) {
      recordAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'REGISTRATION_CANCELLED_BY_COORDINATOR',
        entityType: 'event_registration',
        entityId: regId,
        details: { eventId: reg.event_id, studentUsn: reg.usn, studentName: reg.student_name },
      });
    }
    return c.json({ message: 'Registration cancelled successfully.' });
  } catch (err: any) {
    db.exec('ROLLBACK');
    return c.json({ error: 'Cancellation failed', message: err.message }, 500);
  }
});
