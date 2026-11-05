import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const eventsRouter = new Hono();

const eventSchema = z.object({
  title: z.string().min(5),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  category: z.enum(['Workshop', 'Hackathon', 'Seminar', 'Technical Fest', 'Contest', 'Guest Lecture', 'Cultural', 'Sports']),
  description: z.string().min(20),
  banner_url: z.string().nullable().optional(),
  venue: z.string().min(3),
  start_time: z.string(),
  end_time: z.string(),
  registration_deadline: z.string(),
  max_capacity: z.number().int().positive(),
  eligible_branches: z.array(z.string()).default(['CSE', 'ISE', 'AIML', 'ECE', 'ALL']),
  eligible_semesters: z.array(z.number()).default([1, 2, 3, 4, 5, 6, 7, 8]),
  is_registration_open: z.boolean().default(true),
  status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled']).default('upcoming'),
});

// 1. LIST EVENTS
eventsRouter.get('/', async (c) => {
  const db = getDb();
  const category = c.req.query('category');
  const status = c.req.query('status');

  let sql = 'SELECT * FROM events WHERE 1=1';
  const params: any[] = [];

  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  sql += " AND (approval_status = 'approved' OR approval_status IS NULL)";
  sql += ' ORDER BY start_time ASC';

  const events = db.prepare(sql).all(...params);
  return c.json({ events });
});

// 2. GET SINGLE EVENT BY SLUG
eventsRouter.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = getDb();

  const event = db.prepare('SELECT * FROM events WHERE slug = ?').get(slug) as any;
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  // Calculate live registration remaining
  const remaining = Math.max(0, event.max_capacity - event.current_count);
  const isPastDeadline = new Date(event.registration_deadline) < new Date();

  return c.json({
    event: {
      ...event,
      seats_remaining: remaining,
      is_past_deadline: isPastDeadline,
      is_full: remaining <= 0,
    },
  });
});

// 3. CREATE EVENT (Coordinator / Admin)
eventsRouter.post('/', requireAuth(), requirePermission('events:write'), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const {
      title, slug, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      eligible_branches, eligible_semesters, is_registration_open, status
    } = parsed.data;

    const db = getDb();

    // Check slug uniqueness
    const existing = db.prepare('SELECT id FROM events WHERE slug = ?').get(slug);
    if (existing) {
      return c.json({ error: `An event with slug "${slug}" already exists.` }, 409);
    }

    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    db.prepare(`
      INSERT INTO events (
        id, title, slug, category, description, banner_url, venue,
        start_time, end_time, registration_deadline, max_capacity,
        current_count, eligible_branches, eligible_semesters,
        is_registration_open, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `).run(
      eventId, title, slug, category, description, banner_url || null, venue,
      start_time, end_time, registration_deadline, max_capacity,
      JSON.stringify(eligible_branches), JSON.stringify(eligible_semesters),
      is_registration_open ? 1 : 0, status, user.id
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_CREATED',
      entityType: 'event',
      entityId: eventId,
      details: { title, slug, max_capacity },
    });

    const created = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    return c.json({ message: 'Event created successfully', event: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create event', message: err.message }, 500);
  }
});

// 4. UPDATE EVENT
eventsRouter.put('/:id', requireAuth(), requirePermission('events:write'), async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user')!;
    const body = await c.req.json();
    const db = getDb();

    const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as any;
    if (!existing) {
      return c.json({ error: 'Event not found' }, 404);
    }

    const title = body.title !== undefined ? body.title : existing.title;
    const category = body.category !== undefined ? body.category : existing.category;
    const description = body.description !== undefined ? body.description : existing.description;
    const banner_url = body.banner_url !== undefined ? body.banner_url : existing.banner_url;
    const venue = body.venue !== undefined ? body.venue : existing.venue;
    const start_time = body.start_time !== undefined ? body.start_time : existing.start_time;
    const end_time = body.end_time !== undefined ? body.end_time : existing.end_time;
    const registration_deadline = body.registration_deadline !== undefined ? body.registration_deadline : existing.registration_deadline;
    const max_capacity = body.max_capacity !== undefined ? body.max_capacity : existing.max_capacity;
    const is_registration_open = body.is_registration_open !== undefined ? (body.is_registration_open ? 1 : 0) : existing.is_registration_open;
    const status = body.status !== undefined ? body.status : existing.status;

    db.prepare(`
      UPDATE events
      SET title = ?, category = ?, description = ?, banner_url = ?, venue = ?,
          start_time = ?, end_time = ?, registration_deadline = ?, max_capacity = ?,
          is_registration_open = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      title, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      is_registration_open, status, id
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_UPDATED',
      entityType: 'event',
      entityId: id,
      details: { title, max_capacity, status },
    });

    const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    return c.json({ message: 'Event updated successfully', event: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update event', message: err.message }, 500);
  }
});

// 5. PROPOSE EVENT (Students & Faculty)
eventsRouter.post('/propose', requireAuth(), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const {
      title, slug, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      eligible_branches, eligible_semesters, is_registration_open
    } = parsed.data;

    const db = getDb();
    const existing = db.prepare('SELECT id FROM events WHERE slug = ?').get(slug);
    if (existing) {
      return c.json({ error: `An event with slug "${slug}" already exists.` }, 409);
    }

    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const isDirectApproved = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
    const approvalStatus = isDirectApproved ? 'approved' : 'pending_approval';

    db.prepare(`
      INSERT INTO events (
        id, title, slug, category, description, banner_url, venue,
        start_time, end_time, registration_deadline, max_capacity,
        current_count, eligible_branches, eligible_semesters, is_registration_open,
        status, created_by, proposed_by, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'upcoming', ?, ?, ?)
    `).run(
      eventId, title, slug, category, description, banner_url || null, venue,
      start_time, end_time, registration_deadline, max_capacity,
      JSON.stringify(eligible_branches), JSON.stringify(eligible_semesters),
      is_registration_open ? 1 : 0, user.id, user.id, approvalStatus
    );

    // If proposed by a student, automatically assign them as a student coordinator candidate
    if (!isDirectApproved) {
      db.prepare(`
        INSERT OR IGNORE INTO event_coordinators (id, event_id, user_id, role, assigned_by)
        VALUES (?, ?, ?, 'student_coordinator', ?)
      `).run(`coord_${Date.now()}`, eventId, user.id, user.id);
    }

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: isDirectApproved ? 'EVENT_CREATED' : 'EVENT_PROPOSED',
      entityType: 'event',
      entityId: eventId,
      details: { title, slug, approvalStatus },
    });

    const created = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    return c.json({
      message: isDirectApproved ? 'Event created successfully' : 'Event proposal submitted for faculty coordinator review',
      event: created,
    }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to propose event', message: err.message }, 500);
  }
});

// 6. LIST PENDING PROPOSALS (Faculty Coordinators & Admin)
eventsRouter.get('/proposals/pending', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  const isCoordinatorOrAdmin = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  if (!isCoordinatorOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required.' }, 403);
  }

  const proposals = db.prepare(`
    SELECT e.*, u.full_name as proposer_name, u.email as proposer_email, u.usn as proposer_usn
    FROM events e
    LEFT JOIN users u ON e.proposed_by = u.id
    WHERE e.approval_status = 'pending_approval'
    ORDER BY e.created_at DESC
  `).all();

  return c.json({ proposals });
});

// 7. APPROVE OR REJECT PROPOSAL (Faculty Coordinators & Admin)
eventsRouter.patch('/:id/approval', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const eventId = c.req.param('id');
  const db = getDb();

  const isCoordinatorOrAdmin = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  if (!isCoordinatorOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required.' }, 403);
  }

  const { decision, reason } = await c.req.json();
  if (decision !== 'approved' && decision !== 'rejected') {
    return c.json({ error: "Decision must be 'approved' or 'rejected'" }, 400);
  }

  const event = db.prepare('SELECT id, title, proposed_by FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event proposal not found' }, 404);
  }

  db.prepare(`
    UPDATE events
    SET approval_status = ?, rejection_reason = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(decision, reason || null, decision === 'approved' ? 'upcoming' : 'cancelled', eventId);

  // If approved, create a notification
  if (decision === 'approved') {
    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, 'event', 'all', ?, ?)
    `).run(
      `notif_${Date.now()}`,
      `New Approved Event: ${event.title}`,
      `Student-proposed event "${event.title}" has been approved by faculty coordinators and is now open for registrations!`,
      eventId,
      user.id
    );
  }

  recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: `EVENT_PROPOSAL_${decision.toUpperCase()}`,
    entityType: 'event',
    entityId: eventId,
    details: { decision, reason },
  });

  return c.json({ message: `Event proposal ${decision} successfully` });
});

// 8. GET EVENT COORDINATORS
eventsRouter.get('/:id/coordinators', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const db = getDb();

  const coordinators = db.prepare(`
    SELECT ec.id, ec.role, ec.created_at, u.id as user_id, u.full_name, u.email, u.usn, u.department, u.phone
    FROM event_coordinators ec
    JOIN users u ON ec.user_id = u.id
    WHERE ec.event_id = ?
    ORDER BY ec.created_at ASC
  `).all(eventId);

  return c.json({ coordinators });
});

// 9. DELEGATE STUDENT COORDINATOR ACCESS (Faculty Coordinator or Admin)
eventsRouter.post('/:id/coordinators', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const eventId = c.req.param('id');
  const db = getDb();

  const isFacultyOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
  if (!isFacultyOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required to delegate access.' }, 403);
  }

  const { user_id, usn_or_email, role = 'student_coordinator' } = await c.req.json();
  let targetUser: any = null;

  if (user_id) {
    targetUser = db.prepare('SELECT id, full_name, email, usn FROM users WHERE id = ?').get(user_id);
  } else if (usn_or_email) {
    const q = usn_or_email.trim();
    targetUser = db.prepare('SELECT id, full_name, email, usn FROM users WHERE email = ? OR usn = ?').get(q, q.toUpperCase());
  }

  if (!targetUser) {
    return c.json({ error: 'Target student not found. Verify email or USN.' }, 404);
  }

  const coordId = `coord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  db.prepare(`
    INSERT OR REPLACE INTO event_coordinators (id, event_id, user_id, role, assigned_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(coordId, eventId, targetUser.id, role, actor.id);

  recordAudit({
    actorId: actor.id,
    actorEmail: actor.email,
    action: 'EVENT_COORDINATOR_DELEGATED',
    entityType: 'event_coordinators',
    entityId: eventId,
    details: { assignedStudent: targetUser.full_name, role },
  });

  return c.json({
    message: `Granted event coordinator privileges to ${targetUser.full_name}`,
    coordinator: { id: coordId, user: targetUser, role },
  });
});

// 10. REMOVE EVENT COORDINATOR
eventsRouter.delete('/:id/coordinators/:userId', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const eventId = c.req.param('id');
  const targetUserId = c.req.param('userId');
  const db = getDb();

  const isFacultyOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
  if (!isFacultyOrAdmin) {
    return c.json({ error: 'Unauthorized' }, 403);
  }

  db.prepare('DELETE FROM event_coordinators WHERE event_id = ? AND user_id = ?').run(eventId, targetUserId);
  return c.json({ message: 'Event coordinator privileges revoked.' });
});
