import { Hono } from 'hono';
import { getDb } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/rbac.js';

export const auditRouter = new Hono();

auditRouter.use('*', requireAuth(), requireRole('super_admin', 'admin'));

// GET AUDIT LOGS
auditRouter.get('/', async (c) => {
  const db = getDb();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const action = c.req.query('action');

  let sql = 'SELECT * FROM audit_logs';
  const params: any[] = [];

  if (action) {
    sql += ' WHERE action = ?';
    params.push(action);
  }

  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(limit);

  const logs = db.prepare(sql).all(...params);

  return c.json({ auditLogs: logs });
});
