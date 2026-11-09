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

export async function handleRegistration(eventId: string, body: any, user?: any) {
  const db = getDb();

  const parsed = registerForEventSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400, data: { error: 'Validation failed', details: parsed.error.flatten() } };
  }

  const { student_name, usn, email, department, semester, section, phone } = parsed.data;

  // Use SQLite IMMEDIATE TRANSACTION for atomic race-free concurrency lock
  db.exec('BEGIN IMMEDIATE');

  try {
    // 1. Fetch Event with lock
    const event = db.prepare(`
      SELECT id, title, max_capacity, current_count, registration_deadline,
             is_registration_open, status, eligible_branches, eligible_semesters,
             is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name, upi_locked
      FROM events WHERE id = ?
    `).get(eventId) as any;

    if (!event) {
      db.exec('ROLLBACK');
      return { status: 404, data: { error: 'Event not found.' } };
    }

    if (event.status !== 'upcoming' && event.status !== 'ongoing') {
      db.exec('ROLLBACK');
      return { status: 400, data: { error: `Event is currently ${event.status}. Registrations are closed.` } };
    }

    // 2. Check Eligibility (Branch & Semester)
    try {
      const eligibleBranches: string[] = JSON.parse(event.eligible_branches || '["ALL"]');
      if (!eligibleBranches.includes('ALL') && !eligibleBranches.includes(department.toUpperCase())) {
        db.exec('ROLLBACK');
        return {
          status: 400,
          data: {
            error: `Department ${department} is not eligible for this event. Eligible branches: ${eligibleBranches.join(', ')}`,
          },
        };
      }

      const eligibleSemesters: number[] = JSON.parse(event.eligible_semesters || '[1,2,3,4,5,6,7,8]');
      if (!eligibleSemesters.includes(semester)) {
        db.exec('ROLLBACK');
        return {
          status: 400,
          data: {
            error: `Semester ${semester} is not eligible for this event. Eligible semesters: ${eligibleSemesters.join(', ')}`,
          },
        };
      }
    } catch {
      // ignore JSON parse issue and allow
    }

    if (event.is_registration_open !== 1) {
      db.exec('ROLLBACK');
      return { status: 400, data: { error: 'Registration for this event has been temporarily closed by coordinators.' } };
    }

    if (new Date(event.registration_deadline) < new Date()) {
      db.exec('ROLLBACK');
      return { status: 400, data: { error: 'The registration deadline for this event has passed.' } };
    }

    // 3. Check Duplicate Registration (USN + Event)
    const existingReg = db.prepare(`
      SELECT id, registration_ref, status, created_at
      FROM event_registrations
      WHERE event_id = ? AND usn = ?
    `).get(eventId, usn) as any;

    if (existingReg && existingReg.status === 'confirmed') {
      db.exec('ROLLBACK');
      return {
        status: 409,
        data: {
          error: `Student with USN ${usn} is already registered for this event.`,
          registration_ref: existingReg.registration_ref,
          status: existingReg.status,
        },
      };
    }

    // If already pending payment, return existing registration and payment info
    if (existingReg && existingReg.status === 'pending_payment') {
      const existingPayment = db.prepare('SELECT * FROM event_payments WHERE registration_id = ?').get(existingReg.id) as any;
      const amountInRupees = ((event.fee_amount || 0) / 100).toFixed(2);
      const eventPrefix = (event.id || '').replace('evt_', '').slice(-6);
      const note = `COSMOSPHERE-${eventPrefix}-${usn}`;
      const upiUri = `upi://pay?pa=${encodeURIComponent(event.coordinator_upi_id || '')}&pn=${encodeURIComponent(event.coordinator_upi_name || 'COSMOS Coordinator')}&am=${amountInRupees}&cu=INR&tn=${encodeURIComponent(note)}`;

      db.exec('COMMIT');
      return {
        status: 200,
        data: {
          message: 'Registration is pending UPI payment verification.',
          registration: {
            id: existingReg.id,
            event_id: eventId,
            event_title: event.title,
            registration_ref: existingReg.registration_ref,
            student_name,
            usn,
            status: 'pending_payment',
            registered_at: existingReg.created_at,
          },
          payment: existingPayment ? {
            id: existingPayment.id,
            amount_paise: existingPayment.amount,
            amount_in_rupees: (existingPayment.amount / 100).toFixed(2),
            target_upi_id: existingPayment.target_upi_id,
            coordinator_name: event.coordinator_upi_name,
            transaction_note: note,
            upi_uri: upiUri,
            payment_status: existingPayment.payment_status,
            transaction_ref: existingPayment.transaction_ref,
          } : null,
        },
      };
    }

    // 4. Atomic Capacity Enforcement
    if (event.current_count >= event.max_capacity) {
      db.exec('ROLLBACK');
      return {
        status: 422,
        data: {
          error: 'Event is fully booked. Maximum capacity has been reached.',
          capacity: event.max_capacity,
          current: event.current_count,
        },
      };
    }

    // 5. Generate Collision-Proof Reference Code and Persist
    const regId = existingReg ? existingReg.id : `reg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const randomCode = `${Date.now().toString().slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`;
    const registrationRef = existingReg ? existingReg.registration_ref : `REG-CSM-${randomCode}`;
    const userId = user ? user.id : null;
    const initialStatus = event.is_paid === 1 ? 'pending_payment' : 'confirmed';

    if (existingReg && existingReg.status === 'cancelled') {
      // Reactivate previously cancelled registration
      db.prepare(`
        UPDATE event_registrations
        SET user_id = ?, student_name = ?, email = ?, department = ?, semester = ?, section = ?, phone = ?, status = ?, created_at = datetime('now')
        WHERE id = ?
      `).run(userId, student_name, email, department, semester, section, phone, initialStatus, existingReg.id);
    } else {
      db.prepare(`
        INSERT INTO event_registrations (
          id, event_id, user_id, registration_ref, student_name, usn, email,
          department, semester, section, phone, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(regId, eventId, userId, registrationRef, student_name, usn, email, department, semester, section, phone, initialStatus);
    }

    // Increment count atomically
    db.prepare('UPDATE events SET current_count = current_count + 1 WHERE id = ?').run(eventId);

    // 6. Handle Paid Event Payment Initialization
    let paymentRecord: any = null;
    if (event.is_paid === 1) {
      const paymentId = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const amountPaise = event.fee_amount || 0;
      const targetUpi = event.coordinator_upi_id || '';
      
      db.prepare(`
        INSERT INTO event_payments (
          id, registration_id, event_id, user_id, amount, target_upi_id, payment_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', datetime('now'), datetime('now'))
      `).run(paymentId, regId, eventId, userId, amountPaise, targetUpi);

      const amountInRupees = (amountPaise / 100).toFixed(2);
      const eventPrefix = (event.id || '').replace('evt_', '').slice(-6);
      const note = `COSMOSPHERE-${eventPrefix}-${usn}`;
      const upiUri = `upi://pay?pa=${encodeURIComponent(targetUpi)}&pn=${encodeURIComponent(event.coordinator_upi_name || 'COSMOS Coordinator')}&am=${amountInRupees}&cu=INR&tn=${encodeURIComponent(note)}`;

      paymentRecord = {
        id: paymentId,
        amount_paise: amountPaise,
        amount_in_rupees: amountInRupees,
        target_upi_id: targetUpi,
        coordinator_name: event.coordinator_upi_name,
        transaction_note: note,
        upi_uri: upiUri,
        payment_status: 'PENDING',
      };
    }

    db.exec('COMMIT');

    if (event.is_paid === 1) {
      return {
        status: 201,
        data: {
          message: 'Registration initiated. Please complete the UPI payment and submit your 12-digit UTR reference.',
          registration: {
            id: regId,
            event_id: eventId,
            event_title: event.title,
            registration_ref: registrationRef,
            student_name,
            usn,
            status: 'pending_payment',
            registered_at: new Date().toISOString(),
          },
          payment: paymentRecord,
        },
      };
    }

    return {
      status: 201,
      data: {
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
      },
    };
  } catch (innerErr) {
    db.exec('ROLLBACK');
    throw innerErr;
  }
}

// 1. CONCURRENCY-SAFE EVENT REGISTRATION
registrationsRouter.post('/:eventId', async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user');
  try {
    const body = await c.req.json();
    const result = await handleRegistration(eventId, body, user);
    return c.json(result.data, result.status as any);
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

// 3. GET ATTENDEES FOR AN EVENT (Coordinator / Admin / Assigned Student Coordinator)
registrationsRouter.get('/event/:eventId', requireAuth(), async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user')!;
  const db = getDb();

  const isGlobalCoordinator = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  const isAssignedEventCoordinator = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isGlobalCoordinator && !isAssignedEventCoordinator) {
    return c.json({ error: 'Unauthorized: Event coordinator privileges required for this event.' }, 403);
  }

  const event = db.prepare('SELECT id, title, max_capacity, current_count FROM events WHERE id = ?').get(eventId);
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  const attendees = db.prepare(`
    SELECT id, registration_ref, student_name, usn, email, department, semester, section, phone, status, attended, attended_at, created_at
    FROM event_registrations
    WHERE event_id = ?
    ORDER BY created_at ASC
  `).all(eventId);

  return c.json({ event, attendees });
});

// 4. EXPORT ATTENDEES AS CSV (Coordinator / Admin / Assigned Student Coordinator)
registrationsRouter.get('/event/:eventId/export', requireAuth(), async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user')!;
  const db = getDb();

  const isGlobalCoordinator = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  const isAssignedEventCoordinator = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isGlobalCoordinator && !isAssignedEventCoordinator) {
    return c.json({ error: 'Unauthorized: Event coordinator privileges required.' }, 403);
  }

  const event = db.prepare('SELECT title FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  const attendees = db.prepare(`
    SELECT registration_ref, student_name, usn, email, department, semester, section, phone, status, attended, attended_at, created_at
    FROM event_registrations
    WHERE event_id = ?
    ORDER BY created_at ASC
  `).all(eventId) as any[];

  // Build CSV
  const headers = ['Registration Ref', 'Student Name', 'USN', 'Email', 'Department', 'Semester', 'Section', 'Phone', 'Status', 'Attended', 'Attendance Verified At', 'Registered At'];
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
    a.attended === 1 ? 'YES' : 'NO',
    `"${a.attended_at || ''}"`,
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

// 6. ATTENDANCE VERIFICATION & STAMPING (Faculty Coordinator, Admin, or Assigned Student Coordinator)
registrationsRouter.patch('/:id/attendance', requireAuth(), async (c) => {
  const regId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const reg = db.prepare('SELECT * FROM event_registrations WHERE id = ?').get(regId) as any;
  if (!reg) {
    return c.json({ error: 'Registration not found' }, 404);
  }

  const isGlobalCoordinator = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  const isAssignedEventCoordinator = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(reg.event_id, user.id);

  if (!isGlobalCoordinator && !isAssignedEventCoordinator) {
    return c.json({ error: 'Unauthorized: You are not authorized to verify attendance for this event.' }, 403);
  }

  const { attended } = await c.req.json();
  const willAttend = attended === true || attended === 1 || attended === '1';

  db.prepare(`
    UPDATE event_registrations
    SET attended = ?, attended_at = ?, verified_by = ?, status = ?
    WHERE id = ?
  `).run(
    willAttend ? 1 : 0,
    willAttend ? new Date().toISOString() : null,
    willAttend ? user.id : null,
    willAttend ? 'attended' : 'confirmed',
    regId
  );

  // If newly marked attended, automatically grant participation badge if student has user account
  if (willAttend && reg.user_id) {
    const event = db.prepare('SELECT category, title FROM events WHERE id = ?').get(reg.event_id) as any;
    let badgeCode = 'WORKSHOP_PRACTITIONER';
    if (event?.category === 'Hackathon') badgeCode = 'HACKATHON_PIONEER';
    else if (event?.category === 'Cultural') badgeCode = 'CULTURAL_VIRTUOSO';
    else if (event?.category === 'Sports') badgeCode = 'SPORTS_CHAMPION';

    const badge = db.prepare('SELECT id FROM badges WHERE code = ?').get(badgeCode) as any;
    if (badge) {
      db.prepare(`
        INSERT OR IGNORE INTO user_badges (id, user_id, badge_id, event_id, awarded_at)
        VALUES (?, ?, ?, ?, datetime('now'))
      `).run(`ub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`, reg.user_id, badge.id, reg.event_id);
    }
  }

  return c.json({
    message: willAttend ? `Attendance verified for ${reg.student_name} (${reg.usn})` : `Attendance revoked for ${reg.student_name}`,
    attended: willAttend ? 1 : 0,
  });
});

// 7. 1-CLICK INSTANT REGISTRATION FOR LOGGED-IN STUDENTS
registrationsRouter.post('/:eventId/quick', requireAuth(), async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user')!;
  const db = getDb();

  if (!user.usn) {
    return c.json({ error: 'Profile incomplete: USN is required for event registration.' }, 400);
  }

  const student_name = user.full_name;
  const usn = user.usn.trim().toUpperCase();
  const email = user.email;
  const department = user.department || 'CSE';
  const semester = Number((user as any).semester) || 6;
  const section = ((user as any).section || 'A').trim().toUpperCase();
  const phone = (user as any).phone || 'N/A';

  db.exec('BEGIN IMMEDIATE');
  try {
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
      return c.json({ error: 'Registration for this event is closed.' }, 400);
    }

    if (new Date(event.registration_deadline) < new Date()) {
      db.exec('ROLLBACK');
      return c.json({ error: 'Registration deadline has passed.' }, 400);
    }

    // Check duplicate
    const existingReg = db.prepare(`
      SELECT id, registration_ref, status FROM event_registrations WHERE event_id = ? AND usn = ?
    `).get(eventId, usn) as any;

    if (existingReg && existingReg.status === 'confirmed') {
      db.exec('ROLLBACK');
      return c.json({
        message: 'You are already registered for this event.',
        registration_ref: existingReg.registration_ref,
        alreadyRegistered: true,
      }, 200);
    }

    if (event.current_count >= event.max_capacity) {
      db.exec('ROLLBACK');
      return c.json({ error: 'Event is fully booked. Maximum capacity reached.' }, 422);
    }

    const regId = existingReg ? existingReg.id : `reg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const randomCode = `${Date.now().toString().slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`;
    const registrationRef = existingReg ? existingReg.registration_ref : `REG-CSM-${randomCode}`;

    if (existingReg && existingReg.status === 'cancelled') {
      db.prepare(`
        UPDATE event_registrations
        SET user_id = ?, student_name = ?, email = ?, department = ?, semester = ?, section = ?, phone = ?, status = 'confirmed', created_at = datetime('now')
        WHERE id = ?
      `).run(user.id, student_name, email, department, semester, section, phone, existingReg.id);
    } else {
      db.prepare(`
        INSERT INTO event_registrations (
          id, event_id, user_id, registration_ref, student_name, usn, email,
          department, semester, section, phone, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
      `).run(regId, eventId, user.id, registrationRef, student_name, usn, email, department, semester, section, phone);
    }

    db.prepare('UPDATE events SET current_count = current_count + 1 WHERE id = ?').run(eventId);
    db.exec('COMMIT');

    return c.json({
      message: '1-Click Registration successful! Pass confirmed.',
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
  } catch (err: any) {
    db.exec('ROLLBACK');
    return c.json({ error: '1-Click Registration failed', message: err.message }, 500);
  }
});
