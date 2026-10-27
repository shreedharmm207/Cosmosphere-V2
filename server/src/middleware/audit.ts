import { getDb } from '../db/connection.js';

export interface AuditRecordParams {
  actorId?: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

export function recordAudit(params: AuditRecordParams): void {
  try {
    const db = getDb();
    const id = `aud_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const detailsJson = params.details ? JSON.stringify(params.details) : null;

    const stmt = db.prepare(`
      INSERT INTO audit_logs (id, actor_id, actor_email, action, entity_type, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      params.actorId || null,
      params.actorEmail,
      params.action,
      params.entityType,
      params.entityId || null,
      detailsJson,
      params.ipAddress || null
    );
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
