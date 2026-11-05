import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/rbac.js';

export const notificationsRouter = new Hono();

// 1. GET RECENT NOTIFICATIONS / REMINDERS
notificationsRouter.get('/', async (c) => {
  const db = getDb();
  const category = c.req.query('category');

  let sql = `
    SELECT n.*, e.title as event_title, e.start_time as event_start, e.venue as event_venue
    FROM notifications n
    LEFT JOIN events e ON n.event_id = e.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (category && category !== 'All') {
    sql += ' AND n.category = ?';
    params.push(category);
  }

  sql += ' ORDER BY n.created_at DESC LIMIT 20';
  const notifications = db.prepare(sql).all(...params);

  return c.json({ notifications });
});

// 2. BROADCAST NOTIFICATION (Faculty Coordinators & Admin)
const broadcastSchema = z.object({
  title: z.string().min(3),
  message: z.string().min(5),
  category: z.enum(['general', 'event', 'cultural', 'sports', 'magazine']).default('general'),
  target_audience: z.string().default('all'),
  event_id: z.string().nullable().optional(),
});

notificationsRouter.post('/broadcast', requireAuth(), requireRole('super_admin', 'admin', 'faculty_coordinator'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();

  try {
    const body = await c.req.json();
    const parsed = broadcastSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const { title, message, category, target_audience, event_id } = parsed.data;
    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, message, category, target_audience, event_id || null, actor.id);

    return c.json({ message: 'Notification broadcasted to students successfully' }, 201);
  } catch (err: any) {
    return c.json({ error: 'Broadcast failed', message: err.message }, 500);
  }
});
