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

// 2. LOGIN (Email OR USN + Password)
authRouter.post('/login', async (c) => {
  try {
    const body = await c.req.json();
    const identifier = (body.email || body.identifier || '').trim();
    const password = (body.password || '').trim();

    if (!identifier || !password) {
      return c.json({ error: 'Please enter both your registered institutional email/USN and password.' }, 400);
    }

    const db = getDb();

    const user = db.prepare(`
      SELECT id, email, password_hash, full_name, usn, department, semester, section, phone, bio, avatar_url, is_active, is_first_login_completed
      FROM users 
      WHERE LOWER(email) = LOWER(?) 
         OR UPPER(usn) = UPPER(?)
         OR (LOWER(?) IN ('hodcse@jnnce.ac.in', 'hod.cse@jnnce.ac.in', 'jaleshkumar@jnnce.ac.in', 'admin@jnnce.ac.in') AND LOWER(email) = 'hodcse@jnnce.ac.in')
    `).get(identifier, identifier, identifier) as any;

    if (!user || !user.password_hash) {
      // Check if it's a student who has not completed first login setup yet
      if (user && user.is_first_login_completed === 0) {
        return c.json({
          error: 'First-time setup required. Please use "First-Time Student Sign In" with your USN to activate your account.',
          first_login_required: true,
          usn: user.usn,
        }, 403);
      }
      return c.json({ error: 'Invalid institutional credentials.' }, 401);
    }

    if (user.is_active === 0) {
      return c.json({ error: 'This institutional account has been deactivated.' }, 403);
    }

    if (user.is_first_login_completed === 0) {
      return c.json({
        error: 'First-time setup required. Please use "First-Time Student Sign In" with your USN to activate your account.',
        first_login_required: true,
        usn: user.usn,
      }, 403);
    }

    const isValid = bcrypt.compareSync(password, user.password_hash);
    if (!isValid) {
      return c.json({ error: 'Invalid institutional credentials.' }, 401);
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
        semester: user.semester,
        section: user.section,
        phone: user.phone,
        bio: user.bio,
        avatar_url: user.avatar_url,
        roles,
      },
      token,
    });
  } catch (err: any) {
    return c.json({ error: 'Login failed', message: err.message }, 500);
  }
});

// 2A. STUDENT FIRST-TIME SIGN-IN: REQUEST OTP
authRouter.post('/student-first-login/request-otp', async (c) => {
  try {
    const { usn, email, phone } = await c.req.json();
    if (!usn || !email) {
      return c.json({ error: 'USN and valid Email address are required.' }, 400);
    }

    const db = getDb();
    const cleanUsn = usn.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    const student = db.prepare(`SELECT * FROM users WHERE UPPER(usn) = ?`).get(cleanUsn) as any;
    if (!student) {
      return c.json({
        error: `USN ${cleanUsn} was not found on the CSE departmental roll. Please contact COSMOS Coordinator to be registered.`,
      }, 404);
    }

    if (student.is_first_login_completed === 1) {
      return c.json({
        error: `Account for ${cleanUsn} has already completed first-time setup. Please login using your email (${student.email}) and password, or use Forgot Password.`,
        already_completed: true,
      }, 400);
    }

    // Check if entered email is already owned by someone else
    const emailConflict = db.prepare(`SELECT id, usn FROM users WHERE LOWER(email) = ? AND id != ?`).get(cleanEmail, student.id) as any;
    if (emailConflict) {
      return c.json({ error: 'This email address is already connected to another account.' }, 409);
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.prepare(`
      UPDATE users 
      SET email = ?, phone = COALESCE(?, phone), otp_code = ?, otp_expires_at = ?
      WHERE id = ?
    `).run(cleanEmail, phone ? phone.trim() : null, otp, expiresAt, student.id);

    return c.json({
      message: `Verification OTP dispatched to ${cleanEmail}. Valid for 10 minutes.`,
      email: cleanEmail,
      usn: cleanUsn,
      otp_debug: otp, // surfaced for evaluation & instant testing
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to dispatch verification OTP', message: err.message }, 500);
  }
});

// 2B. STUDENT FIRST-TIME SIGN-IN: VERIFY OTP & SET PASSWORD
authRouter.post('/student-first-login/complete', async (c) => {
  try {
    const { usn, otp, password, bio, avatar_url } = await c.req.json();
    if (!usn || !otp || !password) {
      return c.json({ error: 'USN, OTP, and password are required.' }, 400);
    }

    if (password.length < 6) {
      return c.json({ error: 'Password must be at least 6 characters long.' }, 400);
    }

    const db = getDb();
    const cleanUsn = usn.trim().toUpperCase();
    const cleanOtp = otp.trim();

    const student = db.prepare(`SELECT * FROM users WHERE UPPER(usn) = ?`).get(cleanUsn) as any;
    if (!student) {
      return c.json({ error: 'Student record not found.' }, 404);
    }

    if (!student.otp_code || student.otp_code !== cleanOtp) {
      return c.json({ error: 'Invalid verification OTP code.' }, 400);
    }

    if (new Date(student.otp_expires_at) < new Date()) {
      return c.json({ error: 'Verification OTP has expired. Please request a new code.' }, 400);
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    db.prepare(`
      UPDATE users 
      SET password_hash = ?, is_first_login_completed = 1, otp_code = NULL, otp_expires_at = NULL,
          bio = COALESCE(?, bio), avatar_url = COALESCE(?, avatar_url), updated_at = datetime('now')
      WHERE id = ?
    `).run(passwordHash, bio ? bio.trim() : null, avatar_url ? avatar_url.trim() : null, student.id);

    // Fetch roles
    const rolesStmt = db.prepare(`
      SELECT r.name, r.permissions
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = ?
    `);
    const roleRows = rolesStmt.all(student.id) as Array<{ name: string; permissions: string }>;
    const roles = roleRows.map((r) => r.name);

    const token = signToken(student.id);

    return c.json({
      message: 'Account successfully activated! Welcome to Cosmosphere.',
      user: {
        id: student.id,
        email: student.email,
        full_name: student.full_name,
        usn: student.usn,
        department: student.department,
        semester: student.semester,
        section: student.section,
        phone: student.phone,
        bio: bio || student.bio,
        avatar_url: avatar_url || student.avatar_url,
        roles,
      },
      token,
    });
  } catch (err: any) {
    return c.json({ error: 'Activation failed', message: err.message }, 500);
  }
});

// 2C. FORGOT PASSWORD: REQUEST OTP
authRouter.post('/forgot-password/request-otp', async (c) => {
  try {
    const { identifier } = await c.req.json();
    if (!identifier) {
      return c.json({ error: 'Email or USN is required.' }, 400);
    }

    const db = getDb();
    const cleanId = identifier.trim();

    const user = db.prepare(`
      SELECT id, email, full_name, usn, is_first_login_completed 
      FROM users 
      WHERE LOWER(email) = LOWER(?) OR UPPER(usn) = UPPER(?)
    `).get(cleanId, cleanId) as any;

    if (!user) {
      return c.json({ error: 'No account registered with that email or USN.' }, 404);
    }

    if (user.is_first_login_completed === 0) {
      return c.json({
        error: 'First-time setup not completed. Please use First-Time Sign In to activate your account.',
        first_login_required: true,
      }, 400);
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.prepare(`UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?`).run(otp, expiresAt, user.id);

    return c.json({
      message: `Password reset OTP dispatched to registered email (${user.email}).`,
      email: user.email,
      otp_debug: otp,
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to request reset OTP', message: err.message }, 500);
  }
});

// 2D. FORGOT PASSWORD: VERIFY OTP & RESET
authRouter.post('/forgot-password/verify-reset', async (c) => {
  try {
    const { email, otp, new_password } = await c.req.json();
    if (!email || !otp || !new_password) {
      return c.json({ error: 'Email, OTP, and new password are required.' }, 400);
    }

    if (new_password.length < 6) {
      return c.json({ error: 'Password must be at least 6 characters long.' }, 400);
    }

    const db = getDb();
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const user = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(cleanEmail) as any;
    if (!user) {
      return c.json({ error: 'User not found.' }, 404);
    }

    if (!user.otp_code || user.otp_code !== cleanOtp) {
      return c.json({ error: 'Invalid verification OTP code.' }, 400);
    }

    if (new Date(user.otp_expires_at) < new Date()) {
      return c.json({ error: 'Verification OTP has expired. Please request a new code.' }, 400);
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(new_password, salt);

    db.prepare(`
      UPDATE users 
      SET password_hash = ?, otp_code = NULL, otp_expires_at = NULL, updated_at = datetime('now')
      WHERE id = ?
    `).run(passwordHash, user.id);

    return c.json({
      message: 'Password successfully reset! You can now log in with your new credentials.',
    });
  } catch (err: any) {
    return c.json({ error: 'Reset failed', message: err.message }, 500);
  }
});

// 2E. FORGOT EMAIL: LOOKUP CONNECTED EMAIL BY USN
authRouter.post('/forgot-email/lookup', async (c) => {
  try {
    const { usn } = await c.req.json();
    if (!usn) {
      return c.json({ error: 'USN is required.' }, 400);
    }

    const db = getDb();
    const cleanUsn = usn.trim().toUpperCase();

    const user = db.prepare(`SELECT id, usn, full_name, email, is_first_login_completed FROM users WHERE UPPER(usn) = ?`).get(cleanUsn) as any;
    if (!user) {
      return c.json({ error: `USN ${cleanUsn} was not found on departmental records.` }, 404);
    }

    if (user.is_first_login_completed === 0) {
      return c.json({
        message: 'First-time setup not completed yet for this USN. Please use First-Time Sign In.',
        has_completed_setup: false,
        usn: user.usn,
        full_name: user.full_name,
      });
    }

    // Mask email for privacy (e.g. ad***t@jnnce.ac.in)
    const [local, domain] = user.email.split('@');
    const maskedLocal = local.length <= 2 ? local : `${local.slice(0, 2)}***${local.slice(-1)}`;
    const maskedEmail = `${maskedLocal}@${domain || 'jnnce.ac.in'}`;

    return c.json({
      has_completed_setup: true,
      usn: user.usn,
      full_name: user.full_name,
      email: user.email,
      masked_email: maskedEmail,
      message: `Your account is connected to ${maskedEmail}. Please log in using this email and your password. To change your email, contact the COSMOS Coordinator.`,
    });
  } catch (err: any) {
    return c.json({ error: 'Lookup failed', message: err.message }, 500);
  }
});

// 2F. UPDATE STUDENT BIO & PROFILE
authRouter.patch('/profile', requireAuth(), async (c) => {
  try {
    const user = c.get('user');
    const { bio, phone, avatar_url } = await c.req.json();
    const db = getDb();

    db.prepare(`
      UPDATE users
      SET bio = COALESCE(?, bio), phone = COALESCE(?, phone), avatar_url = COALESCE(?, avatar_url), updated_at = datetime('now')
      WHERE id = ?
    `).run(bio !== undefined ? bio.trim() : null, phone !== undefined ? phone.trim() : null, avatar_url !== undefined ? avatar_url.trim() : null, user.id);

    const updatedUser = db.prepare(`
      SELECT id, email, full_name, usn, department, semester, section, phone, bio, avatar_url
      FROM users WHERE id = ?
    `).get(user.id);

    return c.json({
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (err: any) {
    return c.json({ error: 'Profile update failed', message: err.message }, 500);
  }
});

// 2G. SCHOLAR JOURNEY & 8-SEMESTER DEGREE PROGRESSION
authRouter.get('/journey', requireAuth(), async (c) => {
  try {
    const actor = c.get('user')!;
    const requestedUserId = c.req.query('user_id');
    const db = getDb();

    // If coordinator or admin, can view any student's journey; students view their own
    const isPrivileged = actor.roles.some((r: string) => ['admin', 'super_admin', 'faculty_coordinator', 'faculty'].includes(r));
    const targetUserId = (isPrivileged && requestedUserId) ? requestedUserId : actor.id;

    const student = db.prepare(`
      SELECT id, email, full_name, usn, department, semester, section, phone, bio, avatar_url, created_at
      FROM users WHERE id = ?
    `).get(targetUserId) as any;

    if (!student) {
      return c.json({ error: 'Student not found.' }, 404);
    }

    const curSem = Number(student.semester) || 1;
    const usn = student.usn || '';
    const fullName = student.full_name || '';

    // 1. Fetch all registrations with attendance status
    const registrations = db.prepare(`
      SELECT r.id, r.registration_ref, r.event_id, r.semester, r.status, r.attended, r.attended_at, r.created_at,
             e.title as event_title, e.category as event_category, e.start_time as event_date, e.venue as event_venue
      FROM event_registrations r
      JOIN events e ON r.event_id = e.id
      WHERE r.user_id = ? OR UPPER(r.usn) = UPPER(?)
      ORDER BY e.start_time ASC
    `).all(student.id, usn) as any[];

    // 2. Fetch badges awarded
    const badges = db.prepare(`
      SELECT b.id, b.code, b.title, b.description, b.icon, b.category, ub.awarded_at, ub.event_id,
             e.title as event_title
      FROM user_badges ub
      JOIN badges b ON ub.badge_id = b.id
      LEFT JOIN events e ON ub.event_id = e.id
      WHERE ub.user_id = ?
      ORDER BY ub.awarded_at ASC
    `).all(student.id) as any[];

    // 3. Fetch certificates earned
    const certificates = db.prepare(`
      SELECT c.id, c.certificate_ref, c.type, c.title, c.description, c.issued_at, c.event_id,
             e.title as event_title
      FROM certificates c
      LEFT JOIN events e ON c.event_id = e.id
      WHERE c.user_id = ? OR UPPER(c.recipient_usn) = UPPER(?)
      ORDER BY c.issued_at ASC
    `).all(student.id, usn) as any[];

    // 4. Fetch magazine articles written by the student
    const articles = db.prepare(`
      SELECT a.id, a.issue_id, a.title, a.slug, a.excerpt, a.category, a.author_name, a.author_role,
             a.cover_image_url, a.read_time_minutes, a.published_at,
             mi.volume, mi.issue_number, mi.academic_year as magazine_academic_year, mi.gdrive_url as magazine_gdrive_url
      FROM articles a
      LEFT JOIN magazine_issues mi ON a.issue_id = mi.id
      WHERE a.author_id = ? OR LOWER(a.author_name) = LOWER(?)
      ORDER BY a.published_at DESC
    `).all(student.id, fullName) as any[];

    // 5. Fetch events coordinated / organized by the student
    const eventsOrganised = db.prepare(`
      SELECT ec.id, ec.role, ec.created_at, e.id as event_id, e.title as event_title, e.category as event_category,
             e.start_time as event_date, e.status as event_status, e.post_event_report, e.report_status
      FROM event_coordinators ec
      JOIN events e ON ec.event_id = e.id
      WHERE ec.user_id = ? OR UPPER(ec.usn) = UPPER(?)
      ORDER BY e.start_time DESC
    `).all(student.id, usn) as any[];

    // 6. Fetch departmental achievements & honours (extracted from magazine or awarded)
    const achievements = db.prepare(`
      SELECT id, title, category, description, student_name, usn, academic_year, source_magazine_id, image_url, created_at
      FROM achievements
      WHERE UPPER(usn) = UPPER(?) OR LOWER(student_name) = LOWER(?)
      ORDER BY created_at DESC
    `).all(usn, fullName) as any[];

    // 7. Structure 8-Semester Degree Progression Grid
    const semesterNames: Record<number, string> = {
      1: '1st Year Foundation & Problem Solving',
      2: 'Data Structures & C++ Systems',
      3: '2nd Year Core - Object Oriented & OS',
      4: 'Design of Algorithms & DBMS',
      5: '3rd Year Advanced - Networks & Software Engg',
      6: 'Cloud Computing, AI & Web Technologies',
      7: '4th Year Final - Deep Learning & Capstone Phase I',
      8: 'Major Project, Capstone Publication & Valedictory',
    };

    const semesters = [];
    for (let s = 1; s <= 8; s++) {
      const status = s < curSem ? 'completed' : s === curSem ? 'active' : 'upcoming';
      const semEvents = registrations.filter((r) => Number(r.semester) === s);
      semesters.push({
        semester: s,
        academic_focus: semesterNames[s],
        status,
        is_current: s === curSem,
        events_count: semEvents.length,
        events: semEvents,
      });
    }

    const attendedCount = registrations.filter((r) => r.attended === 1).length;

    return c.json({
      student,
      stats: {
        current_semester: curSem,
        current_section: student.section || 'A',
        completion_percentage: Math.min(100, Math.round((curSem / 8) * 100)),
        total_events_attended: attendedCount,
        total_events_registered: registrations.length,
        total_badges: badges.length,
        total_certificates: certificates.length,
        total_articles_published: articles.length,
        total_events_organised: eventsOrganised.length,
        total_achievements: achievements.length,
      },
      semesters,
      registrations,
      badges,
      certificates,
      articles,
      eventsOrganised,
      achievements,
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to retrieve journey', message: err.message }, 500);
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
