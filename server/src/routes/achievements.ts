import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const achievementsRouter = new Hono();

// 1. PUBLIC ACHIEVEMENTS & HIGHLIGHTS FEED (Accessible to everyone)
achievementsRouter.get('/', async (c) => {
  const db = getDb();
  const year = c.req.query('academic_year');
  const category = c.req.query('category');

  let sql = `
    SELECT a.*, m.title as magazine_title, m.volume as magazine_volume, m.issue_number as magazine_issue_number,
           e.title as event_title, e.category as event_category
    FROM achievements a
    LEFT JOIN magazine_issues m ON a.source_magazine_id = m.id
    LEFT JOIN events e ON a.source_event_id = e.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (year && year !== 'All') {
    sql += ' AND a.academic_year = ?';
    params.push(year);
  }

  if (category && category !== 'All') {
    sql += ' AND a.category = ?';
    params.push(category);
  }

  sql += ' ORDER BY a.created_at DESC';

  const achievements = db.prepare(sql).all(...params);
  return c.json({ achievements });
});

// 2. CREATE ACHIEVEMENT (Admin / Editors / Faculty Coordinators)
const createAchievementSchema = z.object({
  title: z.string().min(5),
  category: z.string().min(3),
  description: z.string().min(10),
  student_name: z.string().min(2),
  usn: z.string().optional(),
  academic_year: z.string().default('2025-2026'),
  source_magazine_id: z.string().nullable().optional(),
  source_event_id: z.string().nullable().optional(),
  image_url: z.string().optional(),
});

achievementsRouter.post('/', requireAuth(), requireRole('super_admin', 'admin', 'faculty_coordinator', 'editor'), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();

  try {
    const body = await c.req.json();
    const parsed = createAchievementSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const {
      title, category, description, student_name, usn,
      academic_year, source_magazine_id, source_event_id, image_url
    } = parsed.data;

    const id = `ach_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    db.prepare(`
      INSERT INTO achievements (
        id, title, category, description, student_name, usn, academic_year,
        source_magazine_id, source_event_id, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, title, category, description, student_name, usn || null, academic_year,
      source_magazine_id || null, source_event_id || null, image_url || null
    );

    recordAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'ACHIEVEMENT_PUBLISHED',
      entityType: 'achievement',
      entityId: id,
      details: { title, student_name, category },
    });

    const created = db.prepare('SELECT * FROM achievements WHERE id = ?').get(id);
    return c.json({ message: 'Achievement published to departmental showcase', achievement: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create achievement', message: err.message }, 500);
  }
});
