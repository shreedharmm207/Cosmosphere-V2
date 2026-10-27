import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/rbac.js';

export const authRouter = new Hono();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string().min(2),
  usn: z.string().optional().transform((v) => (v ? v.trim().toUpperCase() : null)),
  department: z.string().default('CSE'),
  semester: z.number().int().min(1).max(8).optional(),
  section: z.string().max(2).optional(),
  phone: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Helper to sign JWT
function signToken(userId: string): string {
  return jwt.sign({ userId }, config.jwtSecret, { expiresIn: '7d' });
}

// 1. REGISTER
authRouter.post('/register', async (c) => {
  try {
    const body = await c.req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const { email, password, full_name, usn, department, semester, section, phone } = parsed.data;
    const db = getDb();

    // Check existing email
    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingEmail) {
      return c.json({ error: 'An account with this email address already exists.' }, 409);
    }

    // Check existing USN
    if (usn) {
      const existingUsn = db.prepare('SELECT id FROM users WHERE usn = ?').get(usn);
      if (existingUsn) {
        return c.json({ error: `An account with USN ${usn} already exists.` }, 409);
      }
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);
    const userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Insert user
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, usn, department, semester, section, phone, auth_provider)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'local')
    `).run(userId, email, passwordHash, full_name, usn, department, semester || null, section || null, phone || null);

    // Assign default role: 'student'
    db.prepare(`
      INSERT INTO user_roles (user_id, role_id)
      VALUES (?, 'role_student')
    `).run(userId);

    const token = signToken(userId);

    return c.json({
      message: 'Registration successful',
      user: {
        id: userId,
        email,
        full_name,
        usn,
        department,
        roles: ['student'],
      },
      token,
    }, 201);
  } catch (err: any) {
    return c.json({ error: 'Registration failed', message: err.message }, 500);
  }
});

// 2. LOGIN
authRouter.post('/login', async (c) => {
  try {
    const body = await c.req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid email or password format' }, 400);
    }

    const { email, password } = parsed.data;
    const db = getDb();

    const user = db.prepare(`
      SELECT id, email, password_hash, full_name, usn, department, is_active
      FROM users WHERE email = ?
    `).get(email) as {
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      usn: string | null;
      department: string;
      is_active: number;
    } | undefined;

    if (!user || !user.password_hash) {
      return c.json({ error: 'Invalid email or password' }, 401);
    }

    if (user.is_active === 0) {
      return c.json({ error: 'This institutional account has been deactivated.' }, 403);
    }

    const isValid = bcrypt.compareSync(password, user.password_hash);
    if (!isValid) {
      return c.json({ error: 'Invalid email or password' }, 401);
    }

    // Fetch roles
    const rolesStmt = db.prepare(`
      SELECT r.name, r.permissions
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = ?
    `);
    const roleRows = rolesStmt.all(user.id) as Array<{ name: string; permissions: string }>;
    const roles = roleRows.map((r) => r.name);

    const token = signToken(user.id);

    return c.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        usn: user.usn,
        department: user.department,
        roles,
      },
      token,
    });
  } catch (err: any) {
    return c.json({ error: 'Login failed', message: err.message }, 500);
  }
});

// 3. ME (Profile)
authRouter.get('/me', requireAuth(), async (c) => {
  const user = c.get('user');
  return c.json({ user });
});

// 4. DEV LOGIN (Disabled in production for security)
authRouter.post('/dev-login', async (c) => {
  if (config.disableDevAuth) {
    return c.json({ error: 'Forbidden: Development authentication is disabled in production.' }, 403);
  }

  try {
    const { role } = await c.req.json();
    const db = getDb();

    const roleMap: Record<string, string> = {
      super_admin: 'superadmin@jnnce.ac.in',
      admin: 'superadmin@jnnce.ac.in',
      faculty_coordinator: 'coordinator.cosmos@jnnce.ac.in',
      editor: 'editor.cosmobit@jnnce.ac.in',
      student: 'student.cse@jnnce.ac.in',
    };

    const targetEmail = roleMap[role] || 'student.cse@jnnce.ac.in';
    const user = db.prepare('SELECT id, email, full_name, usn, department FROM users WHERE email = ?').get(targetEmail) as any;

    if (!user) {
      return c.json({ error: 'Demo user not found. Please run seed.' }, 404);
    }

    const rolesStmt = db.prepare(`
      SELECT r.name, r.permissions
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = ?
    `);
    const roleRows = rolesStmt.all(user.id) as Array<{ name: string; permissions: string }>;
    const roles = roleRows.map((r) => r.name);

    const token = signToken(user.id);

    return c.json({
      message: `Switched session to ${roles.join(', ')}`,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        usn: user.usn,
        department: user.department,
        roles,
      },
      token,
    });
  } catch (err: any) {
    return c.json({ error: 'Dev login failed', message: err.message }, 500);
  }
});
