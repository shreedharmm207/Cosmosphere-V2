import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const eventsRouter = new Hono();

const eventSchema = z.object({
  title: z.string().min(5),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  category: z.enum(['Workshop', 'Hackathon', 'Seminar', 'Technical Fest', 'Contest', 'Guest Lecture']),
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
