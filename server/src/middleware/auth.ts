import { Context, Next } from 'hono';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/connection.js';

export interface UserPayload {
  id: string;
  email: string;
  full_name: string;
  usn: string | null;
  department: string;
  roles: string[];
  permissions: string[];
}

declare module 'hono' {
  interface ContextVariableMap {
    user: UserPayload | null;
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    c.set('user', null);
    await next();
    return;
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { userId: string };
    const db = getDb();

    // Query user
    const userStmt = db.prepare(`
      SELECT id, email, full_name, usn, department, is_active
      FROM users WHERE id = ?
    `);
    const user = userStmt.get(decoded.userId) as {
      id: string;
      email: string;
      full_name: string;
      usn: string | null;
      department: string;
      is_active: number;
    } | undefined;

    if (!user || user.is_active === 0) {
      c.set('user', null);
      await next();
      return;
    }

    // Query roles and aggregate permissions
    const rolesStmt = db.prepare(`
      SELECT r.name, r.permissions
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = ?
    `);
    const roleRows = rolesStmt.all(user.id) as Array<{ name: string; permissions: string }>;

    const roles = roleRows.map((r) => r.name);
    const permissionSet = new Set<string>();

    for (const r of roleRows) {
      try {
        const perms = JSON.parse(r.permissions) as string[];
        perms.forEach((p) => permissionSet.add(p));
      } catch {
        // ignore malformed JSON
      }
    }

    const payload: UserPayload = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      usn: user.usn,
      department: user.department,
      roles,
      permissions: Array.from(permissionSet),
    };

    c.set('user', payload);
  } catch {
    c.set('user', null);
  }

  await next();
}
