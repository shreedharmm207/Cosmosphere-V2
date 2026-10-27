import { Context, Next } from 'hono';

export function requireAuth() {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Authentication required. Please log in.' }, 401);
    }
    await next();
  };
}

export function requireRole(...allowedRoles: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Authentication required. Please log in.' }, 401);
    }

    const hasRole = user.roles.some((r) => allowedRoles.includes(r) || r === 'super_admin');
    if (!hasRole) {
      return c.json({
        error: 'Forbidden. You do not possess the required institutional role.',
        requiredRoles: allowedRoles,
      }, 403);
    }

    await next();
  };
}

export function requirePermission(...requiredPermissions: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Authentication required. Please log in.' }, 401);
    }

    // Super admin bypasses specific permission checks
    if (user.roles.includes('super_admin')) {
      await next();
      return;
    }

    const hasAll = requiredPermissions.every((p) => user.permissions.includes(p));
    if (!hasAll) {
      return c.json({
        error: 'Forbidden. Insufficient permissions for this action.',
        requiredPermissions,
      }, 403);
    }

    await next();
  };
}
