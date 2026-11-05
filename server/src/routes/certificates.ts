import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const certificatesRouter = new Hono();

// 1. PUBLIC VERIFICATION ENDPOINT (Accessible to anyone on the internet without auth)
certificatesRouter.get('/public/:ref', async (c) => {
  const ref = c.req.param('ref').trim().toUpperCase();
  const db = getDb();

  const cert = db.prepare(`
    SELECT c.*, e.title as event_title, e.category as event_category, e.start_time as event_date, e.venue
    FROM certificates c
    JOIN events e ON c.event_id = e.id
    WHERE c.certificate_ref = ?
  `).get(ref) as any;

  if (!cert) {
    return c.json({ error: 'Certificate not found or reference invalid', verified: false }, 404);
  }

  return c.json({
    verified: true,
    certificate: {
      certificate_ref: cert.certificate_ref,
      recipient_name: cert.recipient_name,
      recipient_usn: cert.recipient_usn,
      title: cert.title,
      type: cert.type,
      description: cert.description,
      issued_at: cert.issued_at,
      event: {
        title: cert.event_title,
        category: cert.event_category,
        date: cert.event_date,
        venue: cert.venue,
      },
      institution: 'Jawaharlal Nehru National College of Engineering (JNNCE)',
      department: 'Department of Computer Science & Engineering',
    },
  });
});

// 2. GET CURRENT USER'S CERTIFICATES
certificatesRouter.get('/my', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  let certs: any[] = [];
  if (user.usn) {
    certs = db.prepare(`
      SELECT c.*, e.title as event_title, e.category as event_category, e.start_time as event_date
      FROM certificates c
      JOIN events e ON c.event_id = e.id
      WHERE c.user_id = ? OR c.recipient_usn = ?
      ORDER BY c.issued_at DESC
    `).all(user.id, user.usn);
  } else {
    certs = db.prepare(`
      SELECT c.*, e.title as event_title, e.category as event_category, e.start_time as event_date
      FROM certificates c
      JOIN events e ON c.event_id = e.id
      WHERE c.user_id = ?
      ORDER BY c.issued_at DESC
    `).all(user.id);
  }

  return c.json({ certificates: certs });
});

// 3. GET CERTIFICATES ISSUED FOR AN EVENT (Coordinators & Admin)
certificatesRouter.get('/event/:eventId', requireAuth(), async (c) => {
  const eventId = c.req.param('eventId');
  const user = c.get('user')!;
  const db = getDb();

  const isCoordinatorOrAdmin = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  const isAssignedEventCoordinator = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isCoordinatorOrAdmin && !isAssignedEventCoordinator) {
    return c.json({ error: 'Unauthorized: Event coordinator access required.' }, 403);
  }

  const certs = db.prepare(`
    SELECT * FROM certificates WHERE event_id = ? ORDER BY issued_at DESC
  `).all(eventId);

  return c.json({ certificates: certs });
});

// 4. ISSUE CERTIFICATE (Coordinators & Admin)
const issueCertificateSchema = z.object({
  event_id: z.string(),
  recipient_usn: z.string().min(5),
  type: z.enum(['participation', 'winner_1st', 'winner_2nd', 'winner_3rd', 'special_mention']).default('participation'),
  title: z.string().min(5),
  description: z.string().optional(),
});

certificatesRouter.post('/issue', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const db = getDb();

  try {
    const body = await c.req.json();
    const parsed = issueCertificateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const { event_id, recipient_usn, type, title, description } = parsed.data;

    const isCoordinatorOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
    const isAssignedEventCoordinator = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(event_id, actor.id);

    if (!isCoordinatorOrAdmin && !isAssignedEventCoordinator) {
      return c.json({ error: 'Unauthorized: Only faculty or designated event coordinators can issue certificates.' }, 403);
    }

    // Verify registration and student name
    const reg = db.prepare(`
      SELECT user_id, student_name, usn FROM event_registrations WHERE event_id = ? AND usn = ?
    `).get(event_id, recipient_usn.toUpperCase()) as any;

    const studentUser = db.prepare('SELECT id, full_name FROM users WHERE usn = ?').get(recipient_usn.toUpperCase()) as any;

    const recipientName = reg?.student_name || studentUser?.full_name || 'Department Student';
    const recipientUserId = reg?.user_id || studentUser?.id || `usr_guest_${Date.now()}`;

    const certId = `cert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const randomHex = Math.floor(1000 + Math.random() * 9000);
    const certificateRef = `CERT-JNNCE-${recipient_usn.toUpperCase()}-${randomHex}`;

    db.prepare(`
      INSERT INTO certificates (
        id, certificate_ref, event_id, user_id, recipient_name, recipient_usn,
        type, title, description, issued_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      certId, certificateRef, event_id, recipientUserId, recipientName,
      recipient_usn.toUpperCase(), type, title, description || null, actor.id
    );

    // If winner, also award winner badge to student
    if (type.startsWith('winner') && studentUser) {
      const badge = db.prepare("SELECT id FROM badges WHERE code = 'CHAMPIONSHIP_FIRST'").get() as any;
      if (badge) {
        db.prepare(`
          INSERT OR IGNORE INTO user_badges (id, user_id, badge_id, event_id, awarded_at)
          VALUES (?, ?, ?, ?, datetime('now'))
        `).run(`ub_${Date.now()}`, studentUser.id, badge.id, event_id);
      }
    }

    recordAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'CERTIFICATE_ISSUED',
      entityType: 'certificate',
      entityId: certId,
      details: { certificateRef, recipient_usn, type, title },
    });

    return c.json({
      message: 'Certificate issued successfully',
      certificate: {
        id: certId,
        certificate_ref: certificateRef,
        recipient_name: recipientName,
        recipient_usn: recipient_usn.toUpperCase(),
        type,
        title,
      },
    }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to issue certificate', message: err.message }, 500);
  }
});
