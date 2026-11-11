import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';
import { handleRegistration } from './registrations.js';
import { UPLOAD_LIMITS } from '../config/uploadLimits.js';
import { memoryCache } from '../utils/cache.js';

export const eventsRouter = new Hono();

const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

const eventSchema = z.object({
  title: z.string().min(5),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  category: z.enum(['Workshop', 'Hackathon', 'Seminar', 'Technical Fest', 'Contest', 'Guest Lecture', 'Cultural', 'Sports']),
  description: z.string().min(20),
  banner_url: z.string().nullable().optional(),
  venue: z.string().min(3),
  start_time: z.string(),
  end_time: z.string(),
  registration_deadline: z.string(),
  max_capacity: z.number().int().positive(),
  eligible_branches: z.array(z.string()).default(['CSE', 'ISE', 'AIML', 'ECE', 'ALL']),
  eligible_semesters: z.array(z.number()).default([1, 2, 3, 4, 5, 6, 7, 8]),
  is_registration_open: z.boolean().default(true),
  status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled']).default('upcoming'),
  is_paid: z.boolean().default(false),
  fee_amount: z.number().int().nonnegative().default(0), // in paise
  coordinator_upi_id: z.string().nullable().optional(),
  coordinator_upi_name: z.string().nullable().optional(),
}).refine((data) => {
  if (data.is_paid) {
    if (data.fee_amount <= 0) return false;
    if (!data.coordinator_upi_id || !upiRegex.test(data.coordinator_upi_id)) return false;
    if (!data.coordinator_upi_name || data.coordinator_upi_name.trim().length === 0) return false;
  }
  return true;
}, {
  message: 'Paid events require a positive fee amount (> 0 paise), a valid NPCI UPI VPA, and a beneficiary name.',
  path: ['coordinator_upi_id'],
});

// 1. LIST EVENTS
eventsRouter.get('/', async (c) => {
  const category = c.req.query('category');
  const status = c.req.query('status');

  const cacheKey = `events_${category || 'all'}_${status || 'all'}`;
  const cached = memoryCache.get<any[]>(cacheKey);
  if (cached) {
    return c.json({ events: cached, cached: true });
  }

  const db = getDb();
  let sql = 'SELECT * FROM events WHERE 1=1';
  const params: any[] = [];

  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  sql += " AND (approval_status = 'approved' OR approval_status IS NULL)";
  sql += ' ORDER BY start_time ASC';

  const events = db.prepare(sql).all(...params);
  memoryCache.set(cacheKey, events, 30, 'events'); // 30-second TTL
  return c.json({ events });
});

// 2. GET SINGLE EVENT BY SLUG
eventsRouter.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = getDb();

  const event = db.prepare('SELECT * FROM events WHERE slug = ?').get(slug) as any;
  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  // Calculate live registration remaining
  const remaining = Math.max(0, event.max_capacity - event.current_count);
  const isPastDeadline = new Date(event.registration_deadline) < new Date();

  return c.json({
    event: {
      ...event,
      seats_remaining: remaining,
      is_past_deadline: isPastDeadline,
      is_full: remaining <= 0,
    },
  });
});

// 3. CREATE EVENT (Coordinator / Admin)
eventsRouter.post('/', requireAuth(), requirePermission('events:write'), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const {
      title, slug, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      eligible_branches, eligible_semesters, is_registration_open, status,
      is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name
    } = parsed.data;

    const db = getDb();

    // Check slug uniqueness
    const existing = db.prepare('SELECT id FROM events WHERE slug = ?').get(slug);
    if (existing) {
      return c.json({ error: `An event with slug "${slug}" already exists.` }, 409);
    }

    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const isPaidVal = is_paid ? 1 : 0;
    const feePaise = isPaidVal ? (fee_amount || 0) : 0;
    const upiId = isPaidVal ? (coordinator_upi_id || null) : null;
    const upiName = isPaidVal ? (coordinator_upi_name || null) : null;

    db.prepare(`
      INSERT INTO events (
        id, title, slug, category, description, banner_url, venue,
        start_time, end_time, registration_deadline, max_capacity,
        current_count, eligible_branches, eligible_semesters,
        is_registration_open, status, created_by,
        is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name, upi_configured_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId, title, slug, category, description, banner_url || null, venue,
      start_time, end_time, registration_deadline, max_capacity,
      JSON.stringify(eligible_branches), JSON.stringify(eligible_semesters),
      is_registration_open ? 1 : 0, status, user.id,
      isPaidVal, feePaise, upiId, upiName, isPaidVal ? user.id : null
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_CREATED',
      entityType: 'event',
      entityId: eventId,
      details: { title, slug, max_capacity, is_paid: isPaidVal, fee_amount: feePaise },
    });

    // Auto-broadcast in-app notice for newly scheduled event
    const notifCategory = category.toLowerCase() === 'cultural' ? 'cultural' : category.toLowerCase() === 'sports' ? 'sports' : 'event';
    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, ?, 'all', ?, ?)
    `).run(
      `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      `New ${category} Assembly: ${title}`,
      `Registrations are now open for "${title}" at ${venue}. Check eligibility and secure your pass.`,
      notifCategory,
      eventId,
      user.id
    );

    const created = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    memoryCache.invalidateTag('events');
    return c.json({ message: 'Event created successfully', event: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create event', message: err.message }, 500);
  }
});

// 4. UPDATE EVENT
eventsRouter.put('/:id', requireAuth(), requirePermission('events:write'), async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user')!;
    const body = await c.req.json();
    const db = getDb();

    const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as any;
    if (!existing) {
      return c.json({ error: 'Event not found' }, 404);
    }

    // Check if payment parameters are locked
    if (existing.upi_locked === 1) {
      const isChangingFee = body.fee_amount !== undefined && Number(body.fee_amount) !== Number(existing.fee_amount);
      const isChangingUpi = body.coordinator_upi_id !== undefined && body.coordinator_upi_id !== existing.coordinator_upi_id;
      const isChangingPaid = body.is_paid !== undefined && (body.is_paid ? 1 : 0) !== existing.is_paid;
      if (isChangingFee || isChangingUpi || isChangingPaid) {
        return c.json({
          error: 'Payment parameters are locked because student registrations or payments have already begun for this event.'
        }, 400);
      }
    }

    const title = body.title !== undefined ? body.title : existing.title;
    const category = body.category !== undefined ? body.category : existing.category;
    const description = body.description !== undefined ? body.description : existing.description;
    const banner_url = body.banner_url !== undefined ? body.banner_url : existing.banner_url;
    const venue = body.venue !== undefined ? body.venue : existing.venue;
    const start_time = body.start_time !== undefined ? body.start_time : existing.start_time;
    const end_time = body.end_time !== undefined ? body.end_time : existing.end_time;
    const registration_deadline = body.registration_deadline !== undefined ? body.registration_deadline : existing.registration_deadline;
    const max_capacity = body.max_capacity !== undefined ? body.max_capacity : existing.max_capacity;
    const is_registration_open = body.is_registration_open !== undefined ? (body.is_registration_open ? 1 : 0) : existing.is_registration_open;
    const status = body.status !== undefined ? body.status : existing.status;

    let is_paid = existing.is_paid;
    let fee_amount = existing.fee_amount;
    let coordinator_upi_id = existing.coordinator_upi_id;
    let coordinator_upi_name = existing.coordinator_upi_name;
    let upi_configured_by = existing.upi_configured_by;

    if (body.is_paid !== undefined) {
      is_paid = body.is_paid ? 1 : 0;
    }
    if (body.fee_amount !== undefined) {
      fee_amount = Number(body.fee_amount);
    }
    if (body.coordinator_upi_id !== undefined) {
      coordinator_upi_id = body.coordinator_upi_id;
    }
    if (body.coordinator_upi_name !== undefined) {
      coordinator_upi_name = body.coordinator_upi_name;
    }

    if (is_paid === 1) {
      if (fee_amount <= 0) {
        return c.json({ error: 'Paid events must specify a positive fee amount (> 0 paise).' }, 400);
      }
      if (!coordinator_upi_id || !upiRegex.test(coordinator_upi_id)) {
        return c.json({ error: 'Valid NPCI UPI VPA format is required (e.g. name@bank).' }, 400);
      }
      if (!coordinator_upi_name || !coordinator_upi_name.trim()) {
        return c.json({ error: 'Coordinator UPI Beneficiary Name is required.' }, 400);
      }
      upi_configured_by = user.id;
    }

    db.prepare(`
      UPDATE events
      SET title = ?, category = ?, description = ?, banner_url = ?, venue = ?,
          start_time = ?, end_time = ?, registration_deadline = ?, max_capacity = ?,
          is_registration_open = ?, status = ?,
          is_paid = ?, fee_amount = ?, coordinator_upi_id = ?, coordinator_upi_name = ?,
          upi_configured_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      title, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      is_registration_open, status,
      is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name,
      upi_configured_by, id
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_UPDATED',
      entityType: 'event',
      entityId: id,
      details: { title, max_capacity, status, is_paid, fee_amount },
    });

    const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    memoryCache.invalidateTag('events');
    return c.json({ message: 'Event updated successfully', event: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update event', message: err.message }, 500);
  }
});

// 5. PROPOSE EVENT (Students & Faculty)
eventsRouter.post('/propose', requireAuth(), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const {
      title, slug, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      eligible_branches, eligible_semesters, is_registration_open,
      is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name
    } = parsed.data;

    const db = getDb();
    const existing = db.prepare('SELECT id FROM events WHERE slug = ?').get(slug);
    if (existing) {
      return c.json({ error: `An event with slug "${slug}" already exists.` }, 409);
    }

    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const isDirectApproved = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
    const approvalStatus = isDirectApproved ? 'approved' : 'pending_approval';

    const isPaidVal = is_paid ? 1 : 0;
    const feePaise = isPaidVal ? (fee_amount || 0) : 0;
    const upiId = isPaidVal ? (coordinator_upi_id || null) : null;
    const upiName = isPaidVal ? (coordinator_upi_name || null) : null;

    db.prepare(`
      INSERT INTO events (
        id, title, slug, category, description, banner_url, venue,
        start_time, end_time, registration_deadline, max_capacity,
        current_count, eligible_branches, eligible_semesters, is_registration_open,
        status, created_by, proposed_by, approval_status,
        is_paid, fee_amount, coordinator_upi_id, coordinator_upi_name, upi_configured_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'upcoming', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId, title, slug, category, description, banner_url || null, venue,
      start_time, end_time, registration_deadline, max_capacity,
      JSON.stringify(eligible_branches), JSON.stringify(eligible_semesters),
      is_registration_open ? 1 : 0, user.id, user.id, approvalStatus,
      isPaidVal, feePaise, upiId, upiName, isPaidVal ? user.id : null
    );

    // If proposed by a student, automatically assign them as a student coordinator candidate
    if (!isDirectApproved) {
      db.prepare(`
        INSERT OR IGNORE INTO event_coordinators (id, event_id, user_id, role, assigned_by)
        VALUES (?, ?, ?, 'student_coordinator', ?)
      `).run(`coord_${Date.now()}`, eventId, user.id, user.id);
    }

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: isDirectApproved ? 'EVENT_CREATED' : 'EVENT_PROPOSED',
      entityType: 'event',
      entityId: eventId,
      details: { title, slug, approvalStatus },
    });

    const created = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    return c.json({
      message: isDirectApproved ? 'Event created successfully' : 'Event proposal submitted for faculty coordinator review',
      event: created,
    }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to propose event', message: err.message }, 500);
  }
});

// 6. LIST PENDING PROPOSALS (Faculty Coordinators & Admin)
eventsRouter.get('/proposals/pending', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  const isCoordinatorOrAdmin = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  if (!isCoordinatorOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required.' }, 403);
  }

  const proposals = db.prepare(`
    SELECT e.*, u.full_name as proposer_name, u.email as proposer_email, u.usn as proposer_usn
    FROM events e
    LEFT JOIN users u ON e.proposed_by = u.id
    WHERE e.approval_status = 'pending_approval'
    ORDER BY e.created_at DESC
  `).all();

  return c.json({ proposals });
});

// 7. APPROVE OR REJECT PROPOSAL (Faculty Coordinators & Admin)
eventsRouter.patch('/:id/approval', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const eventId = c.req.param('id');
  const db = getDb();

  const isCoordinatorOrAdmin = user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator');
  if (!isCoordinatorOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required.' }, 403);
  }

  const { decision, reason } = await c.req.json();
  if (decision !== 'approved' && decision !== 'rejected') {
    return c.json({ error: "Decision must be 'approved' or 'rejected'" }, 400);
  }

  const event = db.prepare('SELECT id, title, category, proposed_by FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event proposal not found' }, 404);
  }

  db.prepare(`
    UPDATE events
    SET approval_status = ?, rejection_reason = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(decision, reason || null, decision === 'approved' ? 'upcoming' : 'cancelled', eventId);

  // If approved, create a notification with matching category
  if (decision === 'approved') {
    const notifCategory = event.category?.toLowerCase() === 'cultural' ? 'cultural' : event.category?.toLowerCase() === 'sports' ? 'sports' : 'event';
    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, ?, 'all', ?, ?)
    `).run(
      `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      `New Approved ${event.category || 'Departmental'} Assembly: ${event.title}`,
      `Student-proposed ${event.category || 'department'} event "${event.title}" has been approved by faculty coordinators and is now open for registrations!`,
      notifCategory,
      eventId,
      user.id
    );
  }

  recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: `EVENT_PROPOSAL_${decision.toUpperCase()}`,
    entityType: 'event',
    entityId: eventId,
    details: { decision, reason },
  });

  return c.json({ message: `Event proposal ${decision} successfully` });
});

// 8. GET MY COORDINATED EVENTS (Shows under "Events Organised" in Student Dashboard)
eventsRouter.get('/my-coordinated', requireAuth(), async (c) => {
  const user = c.get('user')!;
  const db = getDb();

  const coordinatedEvents = db.prepare(`
    SELECT e.*, ec.role as coordinator_role, ec.id as coordinator_id
    FROM events e
    JOIN event_coordinators ec ON e.id = ec.event_id
    WHERE ec.user_id = ? OR UPPER(ec.usn) = UPPER(?)
    ORDER BY e.start_time DESC
  `).all(user.id, user.usn || '');

  return c.json({ events: coordinatedEvents });
});

// 9. ASSIGN STUDENT COORDINATOR BY USN DIRECTLY
eventsRouter.post('/:id/coordinators-by-usn', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const eventId = c.req.param('id');
  const db = getDb();

  const isFacultyOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
  if (!isFacultyOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required.' }, 403);
  }

  const { usn, role = 'Student Lead Coordinator' } = await c.req.json();
  if (!usn || !usn.trim()) {
    return c.json({ error: 'USN is required.' }, 400);
  }

  const cleanUsn = usn.trim().toUpperCase();
  const targetStudent = db.prepare('SELECT id, full_name, email, usn, semester, section FROM users WHERE UPPER(usn) = ?').get(cleanUsn) as any;

  if (!targetStudent) {
    return c.json({ error: `Student with USN ${cleanUsn} not found on CSE records.` }, 404);
  }

  const coordId = `coord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  db.prepare(`
    INSERT OR REPLACE INTO event_coordinators (id, event_id, user_id, usn, role, assigned_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(coordId, eventId, targetStudent.id, cleanUsn, role, actor.id);

  // Send in-app notification to the student
  db.prepare(`
    INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
    VALUES (?, ?, ?, 'event', ?, ?, ?)
  `).run(
    `notif_${Date.now()}`,
    `Appointed as Event Coordinator!`,
    `You have been designated as ${role} for this event by the COSMOS Faculty Coordinators. Check "Events Organised" in your Student Hub.`,
    targetStudent.id,
    eventId,
    actor.id
  );

  return c.json({
    message: `Student ${targetStudent.full_name} (${cleanUsn}) appointed as Event Coordinator! Visible in their dashboard under "Events Organised".`,
    coordinator: { id: coordId, student: targetStudent, role },
  });
});

// 10. AI PROMOTIONAL TEXT GENERATOR
eventsRouter.post('/generate-promo', requireAuth(), async (c) => {
  try {
    const { title, event_type, venue, date, time, prizes, highlights } = await c.req.json();
    const eventName = title || 'COSMOS Event 2026';
    const type = event_type || 'Technical Symposia';
    const place = venue || 'CSE Seminar Hall, JNNCE';
    const when = `${date || 'To be announced'} ${time ? 'at ' + time : ''}`;
    const reward = prizes || 'Certificates & Meritorious Recognition';

    // Generates 3 creative suggestions (WhatsApp style, Official Broadcast, High-Energy Catchy)
    const options = [
      {
        style: 'High-Impact Catchy (Best for Posters & Instagram)',
        text: `⚡️ UNLEASH YOUR POTENTIAL: ${eventName.toUpperCase()} IS HERE! ⚡️\n\nCalling all innovators, thinkers, and builders of the Department of Computer Science & Engineering! Join us for ${eventName}—a premier ${type} extravaganza designed to test your mettle and ignite your creativity.\n\n📍 Venue: ${place}\n🗓 Date & Time: ${when}\n🏆 Prizes & Honors: ${reward}\n\n👉 Secure your seat in 1-Click via COSMOSPHERE! Limited slots available.`,
      },
      {
        style: 'Formal Institutional Circular (Best for Official Notice Boards & Emails)',
        text: `CIRCULAR: Department of Computer Science & Engineering • COSMOS Forum\n\nSubject: Official Announcement for "${eventName}"\n\nAll students are hereby invited to participate in "${eventName}" (${type}) organized under the auspices of the COSMOS Forum. This event aims to foster holistic student development, peer collaboration, and technical/cultural excellence.\n\nDate & Time: ${when}\nLocation: ${place}\nPrizes: ${reward}\n\nAttendance will be verified by faculty coordinators and official credentials will be issued to all participants. Please register through the COSMOSPHERE portal.`,
      },
      {
        style: 'WhatsApp Broadcast Format (Quick, Actionable with Emojis)',
        text: `🚀 *COSMOS UPDATE: ${eventName}* 🚀\n\nHey CSE folks! Ready for some action? Join us for *${eventName}*!\n\n📌 *Type:* ${type}\n🏛 *Venue:* ${place}\n⏰ *When:* ${when}\n🎁 *Rewards:* ${reward}\n✨ *Highlights:* ${highlights || 'Interactive challenges, expert insights, and exciting prizes!'}\n\n⚡️ Register with 1-Click on your COSMOSPHERE pass now! Don't miss out! 🎯`,
      },
    ];

    return c.json({ suggestions: options });
  } catch (err: any) {
    return c.json({ error: 'Failed to generate promotional suggestions', message: err.message }, 500);
  }
});

// 11. POST-EVENT REPORT TEMPLATE & SUBMISSION
eventsRouter.get('/:id/post-report-template', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const db = getDb();
  const event = db.prepare('SELECT title, category, venue, start_time, end_time, report_template FROM events WHERE id = ?').get(eventId) as any;

  if (event && event.report_template) {
    return c.json({ template: event.report_template });
  }

  const defaultTemplate = `DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING • COSMOS FORUM
OFFICIAL POST-EVENT REPORT

1. Event Name: ${event?.title || '[Event Title]'}
2. Category: ${event?.category || '[Category]'}
3. Date & Time: ${event?.start_time ? new Date(event.start_time).toLocaleString() : '[Date & Time]'}
4. Venue: ${event?.venue || '[Venue]'}
5. Event Coordinators:
   - Faculty Coordinators: [Names]
   - Student Lead Coordinators: [Names]
6. Chief Guests & Dignitaries Present:
7. Executive Summary & Proceedings:
   [Provide a chronological narrative of the event, key sessions, and activities]
8. Outcomes & Student Reception:
   [Highlight learning takeaways, feedback, and engagement metrics]
9. Prize Winners & Distinctions:
   - 1st Place: [Name, USN, Semester]
   - 2nd Place: [Name, USN, Semester]
10. Concluding Remarks & Vote of Thanks:`;

  return c.json({ template: defaultTemplate });
});

eventsRouter.post('/:id/post-report', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();
  try {
    const { report_content } = await c.req.json();
    if (!report_content || !report_content.trim()) {
      return c.json({ error: 'Report content cannot be empty.' }, 400);
    }

    db.prepare(`
      UPDATE events 
      SET post_event_report = ?, report_status = 'submitted', updated_at = datetime('now')
      WHERE id = ?
    `).run(report_content.trim(), eventId);

    const event = db.prepare('SELECT title FROM events WHERE id = ?').get(eventId) as any;

    // Notify COSMOS faculty coordinators
    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, 'event', 'faculty', ?, ?)
    `).run(
      `notif_${Date.now()}`,
      `Post-Event Report Filed: ${event?.title}`,
      `Student coordinator ${user.full_name} has submitted the digital post-event report for "${event?.title}". Available for review and archival in the Coordinator Desk.`,
      eventId,
      user.id
    );

    return c.json({ message: 'Post-event report digitally filed successfully! Faculty coordinators have been notified.' });
  } catch (err: any) {
    return c.json({ error: 'Failed to file report', message: err.message }, 500);
  }
});

// 12. AUTOMATICALLY ISSUE CERTIFICATES TO VERIFIED ATTENDEES ONLY
eventsRouter.post('/:id/auto-issue-certificates', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const isAuthorized = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  // Or check if user is delegated student coordinator for this event
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isAuthorized && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to issue certificates.' }, 403);
  }

  try {
    const event = db.prepare('SELECT title, category, certificate_template_url FROM events WHERE id = ?').get(eventId) as any;
    if (!event) {
      return c.json({ error: 'Event not found.' }, 404);
    }

    // Fetch verified attendees (attended = 1)
    const attendees = db.prepare(`
      SELECT user_id, student_name, usn 
      FROM event_registrations 
      WHERE event_id = ? AND attended = 1
    `).all(eventId) as Array<{ user_id: string; student_name: string; usn: string }>;

    let issuedCount = 0;
    const certStmt = db.prepare(`
      INSERT INTO certificates (id, certificate_ref, event_id, user_id, recipient_name, recipient_usn, type, title, description, issued_by)
      VALUES (?, ?, ?, ?, ?, ?, 'participation', ?, ?, ?)
    `);
    const checkExists = db.prepare('SELECT id FROM certificates WHERE event_id = ? AND recipient_usn = ?');

    for (const att of attendees) {
      const exists = checkExists.get(eventId, att.usn);
      if (!exists) {
        const certId = `cert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const certRef = `JNNCE-${event.category.slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${att.usn.slice(-4)}`;
        certStmt.run(
          certId,
          certRef,
          eventId,
          att.user_id,
          att.student_name,
          att.usn,
          `Certificate of Participation - ${event.title}`,
          `Awarded for active, verified participation in ${event.title} conducted by the COSMOS Forum, Department of Computer Science & Engineering, JNNCE.`,
          user.id
        );
        issuedCount++;
      }
    }

    return c.json({
      message: `Automatic certificate issuance complete! ${issuedCount} verifiable certificates issued to attendees.`,
      issued_count: issuedCount,
      total_attended: attendees.length,
    });
  } catch (err: any) {
    return c.json({ error: 'Auto certificate issuance failed', message: err.message }, 500);
  }
});
eventsRouter.get('/:id/coordinators', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const db = getDb();

  const coordinators = db.prepare(`
    SELECT ec.id, ec.role, ec.created_at, u.id as user_id, u.full_name, u.email, u.usn, u.department, u.phone
    FROM event_coordinators ec
    JOIN users u ON ec.user_id = u.id
    WHERE ec.event_id = ?
    ORDER BY ec.created_at ASC
  `).all(eventId);

  return c.json({ coordinators });
});

// 9. DELEGATE STUDENT COORDINATOR ACCESS (Faculty Coordinator or Admin)
eventsRouter.post('/:id/coordinators', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const eventId = c.req.param('id');
  const db = getDb();

  const isFacultyOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
  if (!isFacultyOrAdmin) {
    return c.json({ error: 'Unauthorized: Faculty coordinator privileges required to delegate access.' }, 403);
  }

  const { user_id, usn_or_email, role = 'student_coordinator' } = await c.req.json();
  let targetUser: any = null;

  if (user_id) {
    targetUser = db.prepare('SELECT id, full_name, email, usn FROM users WHERE id = ?').get(user_id);
  } else if (usn_or_email) {
    const q = usn_or_email.trim();
    targetUser = db.prepare('SELECT id, full_name, email, usn FROM users WHERE email = ? OR usn = ?').get(q, q.toUpperCase());
  }

  if (!targetUser) {
    return c.json({ error: 'Target student not found. Verify email or USN.' }, 404);
  }

  const coordId = `coord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  db.prepare(`
    INSERT OR REPLACE INTO event_coordinators (id, event_id, user_id, role, assigned_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(coordId, eventId, targetUser.id, role, actor.id);

  recordAudit({
    actorId: actor.id,
    actorEmail: actor.email,
    action: 'EVENT_COORDINATOR_DELEGATED',
    entityType: 'event_coordinators',
    entityId: eventId,
    details: { assignedStudent: targetUser.full_name, role },
  });

  return c.json({
    message: `Granted event coordinator privileges to ${targetUser.full_name}`,
    coordinator: { id: coordId, user: targetUser, role },
  });
});

// 10. REMOVE EVENT COORDINATOR
eventsRouter.delete('/:id/coordinators/:userId', requireAuth(), async (c) => {
  const actor = c.get('user')!;
  const eventId = c.req.param('id');
  const targetUserId = c.req.param('userId');
  const db = getDb();

  const isFacultyOrAdmin = actor.roles.includes('super_admin') || actor.roles.includes('admin') || actor.roles.includes('faculty_coordinator');
  if (!isFacultyOrAdmin) {
    return c.json({ error: 'Unauthorized' }, 403);
  }

  db.prepare('DELETE FROM event_coordinators WHERE event_id = ? AND user_id = ?').run(eventId, targetUserId);
  return c.json({ message: 'Event coordinator privileges revoked.' });
});

// ==========================================
// 13. SUBMIT PAYMENT PROOF & 12-DIGIT UTR
// ==========================================
eventsRouter.post('/:id/payments/submit', async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user');
  const db = getDb();

  try {
    const { registration_id, transaction_ref, proof_image } = await c.req.json();

    if (!registration_id) {
      return c.json({ error: 'Registration ID or Reference is required.' }, 400);
    }

    if (!transaction_ref || !/^[0-9]{12}$/.test(String(transaction_ref).trim())) {
      return c.json({ error: 'Transaction reference (UTR) must be exactly 12 numeric digits.' }, 400);
    }
    const cleanUtr = String(transaction_ref).trim();

    // Check duplicate UTR across all payments
    const existingUtr = db.prepare('SELECT id, registration_id FROM event_payments WHERE transaction_ref = ?').get(cleanUtr) as any;
    if (existingUtr) {
      return c.json({ error: 'This 12-digit UTR has already been submitted for another registration.' }, 409);
    }

    // Verify registration belongs to this event
    const reg = db.prepare(`
      SELECT * FROM event_registrations 
      WHERE (id = ? OR registration_ref = ?) AND event_id = ?
    `).get(registration_id, registration_id, eventId) as any;

    if (!reg) {
      return c.json({ error: 'Registration not found for this event.' }, 404);
    }

    const payment = db.prepare('SELECT * FROM event_payments WHERE registration_id = ?').get(reg.id) as any;
    if (!payment) {
      return c.json({ error: 'No payment record found for this registration.' }, 404);
    }

    if (payment.payment_status === 'CONFIRMED') {
      return c.json({ error: 'Payment for this registration has already been verified and confirmed.' }, 400);
    }

    // Store proof artifact in documents table with size limit check
    let proofDocId: string | null = null;
    if (proof_image) {
      if (typeof proof_image === 'string' && proof_image.length > UPLOAD_LIMITS.PAYMENT_PROOF.maxBase64Chars) {
        return c.json({
          error: `Payment receipt screenshot exceeds the maximum allowed size of ${UPLOAD_LIMITS.PAYMENT_PROOF.maxMb} MB. Please upload a compressed screenshot.`
        }, 413);
      }

      proofDocId = `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      let filePath = proof_image;
      let mimeType = 'image/png';

      if (typeof proof_image === 'string' && proof_image.startsWith('data:')) {
        const match = proof_image.match(/^data:([^;]+);base64,/);
        if (match) {
          mimeType = match[1];
        }
      }

      db.prepare(`
        INSERT INTO documents (id, user_id, filename, file_path, mime_type, size_bytes)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        proofDocId,
        user?.id || reg.user_id || null,
        `proof_${reg.usn}_${cleanUtr}.png`,
        filePath,
        mimeType,
        typeof proof_image === 'string' ? proof_image.length : 0
      );
    }

    // Update payment record to UNDER_REVIEW
    db.prepare(`
      UPDATE event_payments
      SET transaction_ref = ?, proof_doc_id = COALESCE(?, proof_doc_id), payment_status = 'UNDER_REVIEW', updated_at = datetime('now')
      WHERE id = ?
    `).run(cleanUtr, proofDocId, payment.id);

    // Lock event UPI configuration so coordinator cannot alter VPA or fee while students pay
    db.prepare('UPDATE events SET upi_locked = 1 WHERE id = ?').run(eventId);

    recordAudit({
      actorId: user?.id || null,
      actorEmail: user?.email || reg.email,
      action: 'PAYMENT_SUBMITTED',
      entityType: 'event_payments',
      entityId: payment.id,
      details: { eventId, usn: reg.usn, utr: cleanUtr },
    });

    return c.json({
      message: 'Payment details submitted successfully. Verification by the event coordinator is pending.',
      payment_status: 'UNDER_REVIEW',
      transaction_ref: cleanUtr,
      proof_doc_id: proofDocId,
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to submit payment details', message: err.message }, 500);
  }
});

// ==========================================
// 14. GET PAYMENTS RECONCILIATION QUEUE
// ==========================================
eventsRouter.get('/:id/payments', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const isStaff = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isStaff && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to view payments.' }, 403);
  }

  const statusFilter = c.req.query('status');

  let sql = `
    SELECT p.*, r.registration_ref, r.student_name, r.usn, r.email, r.phone, r.semester, r.section,
           d.filename as proof_filename, d.mime_type as proof_mime
    FROM event_payments p
    JOIN event_registrations r ON p.registration_id = r.id
    LEFT JOIN documents d ON p.proof_doc_id = d.id
    WHERE p.event_id = ?
  `;
  const params: any[] = [eventId];

  if (statusFilter && statusFilter !== 'all') {
    sql += ' AND p.payment_status = ?';
    params.push(statusFilter.toUpperCase());
  }

  sql += ' ORDER BY p.created_at DESC';

  const payments = db.prepare(sql).all(...params);

  // Compute metrics
  const allForEvent = db.prepare('SELECT amount, payment_status FROM event_payments WHERE event_id = ?').all(eventId) as Array<{ amount: number; payment_status: string }>;
  const metrics = {
    total_records: allForEvent.length,
    pending: allForEvent.filter(p => p.payment_status === 'PENDING').length,
    under_review: allForEvent.filter(p => p.payment_status === 'UNDER_REVIEW').length,
    confirmed: allForEvent.filter(p => p.payment_status === 'CONFIRMED').length,
    rejected: allForEvent.filter(p => p.payment_status === 'REJECTED').length,
    total_collected_paise: allForEvent.filter(p => p.payment_status === 'CONFIRMED').reduce((acc, p) => acc + (p.amount || 0), 0),
  };

  return c.json({ payments, metrics });
});

// ==========================================
// 15. VERIFY PAYMENT (APPROVE / REJECT)
// ==========================================
eventsRouter.post('/:id/payments/:payment_id/verify', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const paymentId = c.req.param('payment_id');
  const user = c.get('user')!;
  const db = getDb();

  const isStaff = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isStaff && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to verify payments.' }, 403);
  }

  try {
    const { action, rejection_reason } = await c.req.json();
    if (!['CONFIRM', 'REJECT'].includes(action)) {
      return c.json({ error: "Invalid action. Must be 'CONFIRM' or 'REJECT'." }, 400);
    }

    db.exec('BEGIN IMMEDIATE');

    try {
      const payment = db.prepare('SELECT * FROM event_payments WHERE id = ? AND event_id = ?').get(paymentId, eventId) as any;
      if (!payment) {
        db.exec('ROLLBACK');
        return c.json({ error: 'Payment record not found.' }, 404);
      }

      if (action === 'CONFIRM') {
        db.prepare(`
          UPDATE event_payments
          SET payment_status = 'CONFIRMED', verified_by = ?, verified_at = datetime('now'), updated_at = datetime('now')
          WHERE id = ?
        `).run(user.id, paymentId);

        db.prepare(`
          UPDATE event_registrations
          SET status = 'confirmed'
          WHERE id = ?
        `).run(payment.registration_id);

        recordAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: 'PAYMENT_CONFIRMED',
          entityType: 'event_payments',
          entityId: paymentId,
          details: { eventId, registration_id: payment.registration_id, amount: payment.amount },
        });
      } else {
        const reason = rejection_reason?.trim() || 'UTR or proof could not be verified.';
        db.prepare(`
          UPDATE event_payments
          SET payment_status = 'REJECTED', rejection_reason = ?, verified_by = ?, verified_at = datetime('now'), updated_at = datetime('now')
          WHERE id = ?
        `).run(reason, user.id, paymentId);

        db.prepare(`
          UPDATE event_registrations
          SET status = 'cancelled'
          WHERE id = ?
        `).run(payment.registration_id);

        // Decrement current_count atomically
        db.prepare('UPDATE events SET current_count = MAX(0, current_count - 1) WHERE id = ?').run(eventId);

        recordAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: 'PAYMENT_REJECTED',
          entityType: 'event_payments',
          entityId: paymentId,
          details: { eventId, registration_id: payment.registration_id, reason },
        });
      }

      db.exec('COMMIT');

      return c.json({
        message: action === 'CONFIRM' ? 'Payment confirmed successfully. Registration is now confirmed.' : 'Payment rejected. Registration cancelled.',
        payment_status: action === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED',
      });
    } catch (innerErr) {
      db.exec('ROLLBACK');
      throw innerErr;
    }
  } catch (err: any) {
    return c.json({ error: 'Failed to verify payment', message: err.message }, 500);
  }
});

// ==========================================
// 16. EXPORT SETTLEMENT CSV
// ==========================================
eventsRouter.get('/:id/payments/export', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const isStaff = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isStaff && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to export settlements.' }, 403);
  }

  const event = db.prepare('SELECT title, slug FROM events WHERE id = ?').get(eventId) as any;
  if (!event) {
    return c.json({ error: 'Event not found.' }, 404);
  }

  const rows = db.prepare(`
    SELECT r.id as registration_id, r.registration_ref, r.student_name, r.usn, p.amount, p.transaction_ref,
           p.target_upi_id, p.payment_status, u.full_name as verified_by_name, p.verified_at
    FROM event_payments p
    JOIN event_registrations r ON p.registration_id = r.id
    LEFT JOIN users u ON p.verified_by = u.id
    WHERE p.event_id = ?
    ORDER BY p.created_at ASC
  `).all(eventId) as any[];

  const headers = ['Registration ID', 'Student Name', 'USN', 'Amount (INR)', 'UTR Number', 'Coordinator UPI ID', 'Payment Status', 'Verified By', 'Verified At'];
  
  const escapeCsv = (str: any) => {
    if (str === null || str === undefined) return '""';
    const clean = String(str).replace(/"/g, '""');
    return `"${clean}"`;
  };

  const csvRows = [
    headers.join(','),
    ...rows.map(r => [
      escapeCsv(r.registration_ref || r.registration_id),
      escapeCsv(r.student_name),
      escapeCsv(r.usn),
      escapeCsv((r.amount / 100).toFixed(2)),
      escapeCsv(r.transaction_ref || 'N/A'),
      escapeCsv(r.target_upi_id),
      escapeCsv(r.payment_status),
      escapeCsv(r.verified_by_name || 'N/A'),
      escapeCsv(r.verified_at || 'N/A'),
    ].join(','))
  ];

  const csvContent = csvRows.join('\r\n');

  c.header('Content-Type', 'text/csv; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename="payments-${event.slug}.csv"`);
  return c.body(csvContent, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
  });
});

// ==========================================
// 17. COMPLETED EVENT CREATIVE GALLERY & RETROSPECTIVE STUDIO
// ==========================================
eventsRouter.post('/:id/gallery', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const isStaff = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isStaff && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to manage retrospective gallery.' }, 403);
  }

  try {
    const body = await c.req.json();
    const { gallery, poster_url, promotional_text, post_event_report } = body;

    if (gallery !== undefined) {
      if (!Array.isArray(gallery)) {
        return c.json({ error: 'Gallery must be an array of image entries.' }, 400);
      }
      if (gallery.length > UPLOAD_LIMITS.EVENT_GALLERY_PHOTO.maxPhotosPerEvent) {
        return c.json({
          error: `Cannot upload more than ${UPLOAD_LIMITS.EVENT_GALLERY_PHOTO.maxPhotosPerEvent} retrospective photos per event.`
        }, 400);
      }
    }

    const updates: string[] = ["updated_at = datetime('now')"];
    const params: any[] = [];

    if (gallery !== undefined) {
      updates.push('event_gallery = ?');
      params.push(JSON.stringify(gallery));
    }
    if (poster_url !== undefined) {
      updates.push('poster_url = ?');
      params.push(poster_url);
    }
    if (promotional_text !== undefined) {
      updates.push('promotional_text = ?');
      params.push(promotional_text);
    }
    if (post_event_report !== undefined) {
      updates.push('post_event_report = ?');
      params.push(post_event_report);
    }

    params.push(eventId);
    db.prepare(`UPDATE events SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare(`
      SELECT id, title, slug, category, poster_url, promotional_text, event_gallery, post_event_report, status
      FROM events WHERE id = ?
    `).get(eventId) as any;

    return c.json({
      message: 'Event retrospective gallery & promotional assets updated successfully.',
      event: updated,
      gallery: updated?.event_gallery ? JSON.parse(updated.event_gallery) : [],
    });
  } catch (err: any) {
    return c.json({ error: 'Failed to update gallery', message: err.message }, 500);
  }
});

// Broadcast notice / reminder from coordinator to event participants
eventsRouter.post('/:id/broadcast-notice', requireAuth(), async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user')!;
  const db = getDb();

  const isStaff = user.roles.some((r: string) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r));
  const isStudentCoord = db.prepare('SELECT id FROM event_coordinators WHERE event_id = ? AND user_id = ?').get(eventId, user.id);

  if (!isStaff && !isStudentCoord) {
    return c.json({ error: 'Unauthorized: Coordinator access required to broadcast notices.' }, 403);
  }

  try {
    const { title, message, target_audience = 'all' } = await c.req.json();
    if (!title || !message) {
      return c.json({ error: 'Title and message are required.' }, 400);
    }

    const event = db.prepare('SELECT title, category FROM events WHERE id = ?').get(eventId) as any;
    if (!event) {
      return c.json({ error: 'Event not found.' }, 404);
    }

    const notifCategory = event.category?.toLowerCase() === 'cultural'
      ? 'cultural'
      : event.category?.toLowerCase() === 'sports'
      ? 'sports'
      : 'event';

    const notifId = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      notifId,
      `[${event.title}] ${title}`,
      message,
      notifCategory,
      target_audience,
      eventId,
      user.id
    );

    return c.json({ message: 'Event broadcast notice transmitted successfully to scholars.' });
  } catch (err: any) {
    return c.json({ error: 'Failed to broadcast event notice', message: err.message }, 500);
  }
});

// ==========================================
// 18. CONVENIENCE PROXY FOR EVENT REGISTRATION
// ==========================================
eventsRouter.post('/:id/register', async (c) => {
  const eventId = c.req.param('id');
  const user = c.get('user');
  try {
    const body = await c.req.json();
    const result = await handleRegistration(eventId, body, user);
    return c.json(result.data, result.status as any);
  } catch (err: any) {
    return c.json({ error: 'Failed to process registration', message: err.message }, 500);
  }
});
