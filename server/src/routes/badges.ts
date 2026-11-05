import { Hono } from 'hono';
import { getDb } from '../db/connection.js';
import { requireAuth } from '../middleware/rbac.js';

export const badgesRouter = new Hono();

// 1. GET ALL PLATFORM BADGES
badgesRouter.get('/', async (c) => {
  const db = getDb();
  const badges = db.prepare('SELECT * FROM badges ORDER BY category ASC').all();
  return c.json({ badges });
});

// 2. GET CURRENT LOGGED-IN STUDENT'S EARNED BADGES
badgesRouter.get('/my', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  const userBadges = db.prepare(`
    SELECT ub.id, ub.awarded_at, b.code, b.title, b.description, b.icon, b.category,
           e.title as event_title, e.category as event_category
    FROM user_badges ub
    JOIN badges b ON ub.badge_id = b.id
    LEFT JOIN events e ON ub.event_id = e.id
    WHERE ub.user_id = ?
    ORDER BY ub.awarded_at DESC
  `).all(user.id);

  return c.json({ badges: userBadges });
});
