import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '../src/index.js';
import { setupTestDatabase } from './setup.js';
import { getDb } from '../src/db/connection.js';

describe('COSMOS Events & Concurrency Registration Suite', () => {
  let coordToken: string;

  beforeAll(async () => {
    setupTestDatabase();

    // Login Coordinator
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'coordinator.cosmos@jnnce.ac.in',
        password: 'CosmoCoord2026!',
      }),
    });
    const data = await res.json();
    coordToken = data.token;
  });

  it('Coordinator can create a new departmental event', async () => {
    const slug = `ai-bootcamp-${Date.now()}`;
    const res = await app.request('/api/v1/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        title: 'Deep Learning Bootcamp 2026',
        slug,
        category: 'Workshop',
        description: 'Comprehensive 3-day deep learning bootcamp covering PyTorch and Transformers.',
        venue: 'Lab 2, CSE Department',
        start_time: '2026-11-25T09:00:00Z',
        end_time: '2026-11-27T17:00:00Z',
        registration_deadline: '2026-11-24T23:59:59Z',
        max_capacity: 40,
        eligible_branches: ['CSE', 'ISE', 'AIML'],
        eligible_semesters: [4, 6],
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.event.id).toBeDefined();
    expect(data.event.slug).toBe(slug);
  });

  it('Rejects registration when semester is not eligible', async () => {
    const res = await app.request('/api/v1/registrations/evt_k8s_workshop_2026', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Junior Student',
        usn: '4JN24CS999',
        email: 'junior@jnnce.ac.in',
        department: 'CSE',
        semester: 2, // Event requires sem 5, 6, 7, 8
        section: 'A',
        phone: '9845012345',
      }),
    });

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('Semester 2 is not eligible');
  });

  it('Prevents duplicate registration by the same USN', async () => {
    // 4JN22CS012 is already registered in seed data for evt_hacksprint_2026
    const res = await app.request('/api/v1/registrations/evt_hacksprint_2026', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Aditya Rao Duplicate',
        usn: '4JN22CS012',
        email: 'duplicate@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'B',
        phone: '9845012345',
      }),
    });

    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.error).toContain('already registered');
  });

  it('Concurrently enforces tight capacity limits without overselling', async () => {
    const db = getDb();
    // Create a special test event with capacity of exactly 3 seats
    const tightEventId = `evt_tight_${Date.now()}`;
    db.prepare(`
      INSERT INTO events (
        id, title, slug, category, description, venue,
        start_time, end_time, registration_deadline, max_capacity,
        current_count, eligible_branches, eligible_semesters, is_registration_open, status
      ) VALUES (?, ?, ?, 'Workshop', 'Limited seat masterclass', 'Lab 1',
        '2026-12-01T10:00:00Z', '2026-12-01T13:00:00Z', '2026-11-30T23:59:59Z',
        3, 0, '["ALL"]', '[1,2,3,4,5,6,7,8]', 1, 'upcoming')
    `).run(tightEventId, 'Exclusive Masterclass', `masterclass-${Date.now()}`);

    // Fire 8 concurrent registration attempts with distinct USNs
    const attempts = Array.from({ length: 8 }, (_, i) => ({
      student_name: `Candidate ${i + 1}`,
      usn: `4JN22CS80${i}`,
      email: `candidate${i}@jnnce.ac.in`,
      department: 'CSE',
      semester: 6,
      section: 'A',
      phone: `987654321${i}`,
    }));

    const responses = await Promise.all(
      attempts.map((payload) =>
        app.request(`/api/v1/registrations/${tightEventId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      )
    );

    const statuses = responses.map((r) => r.status);
    const successCount = statuses.filter((s) => s === 201).length;
    const capacityExceededCount = statuses.filter((s) => s === 422).length;

    // Verify exact capacity invariance
    expect(successCount).toBe(3);
    expect(capacityExceededCount).toBe(5);

    // Verify final database state is exactly 3
    const updatedEvent = db.prepare('SELECT current_count, max_capacity FROM events WHERE id = ?').get(tightEventId) as any;
    expect(updatedEvent.current_count).toBe(3);
  });

  it('Cancellation correctly decrements event count and rejects repeated cancellation', async () => {
    const db = getDb();

    // Login student Aditya Rao (has reg_demo_01 for evt_hacksprint_2026)
    const stLogin = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student.cse@jnnce.ac.in',
        password: 'CosmoStudent2026!',
      }),
    });
    const { token: studentToken } = await stLogin.json();

    const eventBefore = db.prepare('SELECT current_count FROM events WHERE id = ?').get('evt_hacksprint_2026') as any;
    const initialCount = eventBefore.current_count;

    // 1. First cancellation succeeds
    const cancelRes = await app.request('/api/v1/registrations/reg_demo_01/cancel', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    expect(cancelRes.status).toBe(200);

    const eventAfter = db.prepare('SELECT current_count FROM events WHERE id = ?').get('evt_hacksprint_2026') as any;
    expect(eventAfter.current_count).toBe(initialCount - 1);

    // 2. Repeated cancellation returns 400 Bad Request and does not decrement again
    const repeatRes = await app.request('/api/v1/registrations/reg_demo_01/cancel', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    expect(repeatRes.status).toBe(400);

    const eventAfterRepeat = db.prepare('SELECT current_count FROM events WHERE id = ?').get('evt_hacksprint_2026') as any;
    expect(eventAfterRepeat.current_count).toBe(initialCount - 1);
  });

  it('Re-registration succeeds after cancellation and reactivates the seat', async () => {
    const db = getDb();
    const eventBefore = db.prepare('SELECT current_count FROM events WHERE id = ?').get('evt_hacksprint_2026') as any;
    const countBefore = eventBefore.current_count;

    // Student Aditya Rao re-registers with the same USN 4JN22CS012
    const reRegRes = await app.request('/api/v1/registrations/evt_hacksprint_2026', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Aditya Rao',
        usn: '4JN22CS012',
        email: 'student.cse@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'B',
        phone: '9481234567',
      }),
    });

    expect(reRegRes.status).toBe(201);
    const data = await reRegRes.json();
    expect(data.registration.status).toBe('confirmed');

    const eventAfter = db.prepare('SELECT current_count FROM events WHERE id = ?').get('evt_hacksprint_2026') as any;
    expect(eventAfter.current_count).toBe(countBefore + 1);
  });
});
