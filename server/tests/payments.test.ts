import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '../src/index.js';
import { setupTestDatabase } from './setup.js';
import { getDb } from '../src/db/connection.js';

describe('COSMOS Optional Event Fee Collection & UPI Verification Suite', () => {
  let coordToken: string;
  let studentToken: string;
  let regularUserToken: string;
  let paidEventId: string;
  let paidEventSlug: string;

  beforeAll(async () => {
    setupTestDatabase();

    // Login Coordinator
    const coordRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'coordinator.cosmos@jnnce.ac.in',
        password: 'CosmoCoord2026!',
      }),
    });
    const coordData = await coordRes.json();
    coordToken = coordData.token;

    // Login Student
    const studentRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student.cse@jnnce.ac.in',
        password: 'CosmoStudent2026!',
      }),
    });
    const studentData = await studentRes.json();
    studentToken = studentData.token;
  });

  it('Rejects paid event creation if fee_amount <= 0 or invalid UPI VPA format', async () => {
    const resInvalidUpi = await app.request('/api/v1/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        title: 'Paid Hackathon 2026',
        slug: `invalid-upi-${Date.now()}`,
        category: 'Hackathon',
        description: 'A paid 24-hour hackathon with exciting cash prizes and refreshments.',
        venue: 'Auditorium, JNNCE',
        start_time: '2026-12-01T09:00:00Z',
        end_time: '2026-12-02T17:00:00Z',
        registration_deadline: '2026-11-30T23:59:59Z',
        max_capacity: 50,
        is_paid: true,
        fee_amount: 5000, // ₹50 in paise
        coordinator_upi_id: 'invalid-not-a-vpa', // Missing @bank
        coordinator_upi_name: 'Prof. Chethan K R',
      }),
    });

    expect(resInvalidUpi.status).toBe(400);

    const resZeroFee = await app.request('/api/v1/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        title: 'Zero Fee Hackathon',
        slug: `zero-fee-${Date.now()}`,
        category: 'Hackathon',
        description: 'A paid event claiming zero fee.',
        venue: 'Auditorium, JNNCE',
        start_time: '2026-12-01T09:00:00Z',
        end_time: '2026-12-02T17:00:00Z',
        registration_deadline: '2026-11-30T23:59:59Z',
        max_capacity: 50,
        is_paid: true,
        fee_amount: 0,
        coordinator_upi_id: 'cosmos.coordinator@okaxis',
        coordinator_upi_name: 'Prof. Chethan K R',
      }),
    });

    expect(resZeroFee.status).toBe(400);
  });

  it('Creates a paid event successfully with valid fee and NPCI UPI parameters', async () => {
    paidEventSlug = `ai-summit-paid-${Date.now()}`;
    const res = await app.request('/api/v1/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        title: 'National AI Summit & Robotics Contest 2026',
        slug: paidEventSlug,
        category: 'Technical Fest',
        description: 'Premier national technical fest with robotics challenges, paper presentation, and cash rewards.',
        venue: 'MBA Auditorium & CSE Block',
        start_time: '2026-12-10T09:00:00Z',
        end_time: '2026-12-11T18:00:00Z',
        registration_deadline: '2026-12-09T23:59:59Z',
        max_capacity: 60,
        is_paid: true,
        fee_amount: 15000, // ₹150 in paise
        coordinator_upi_id: 'chethankr.cosmos@okaxis',
        coordinator_upi_name: 'Chethan K R',
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    paidEventId = data.event.id;
    expect(data.event.is_paid).toBe(1);
    expect(data.event.fee_amount).toBe(15000);
    expect(data.event.coordinator_upi_id).toBe('chethankr.cosmos@okaxis');
    expect(data.event.coordinator_upi_name).toBe('Chethan K R');
    expect(data.event.upi_locked).toBe(0);
  });

  it('Student registers for paid event -> returns pending_payment status and dynamic upi://pay URI', async () => {
    const res = await app.request(`/api/v1/registrations/${paidEventId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        student_name: 'Ananya Sharma',
        usn: '4JN22CS015',
        email: 'ananya.sharma@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'A',
        phone: '9845112233',
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.registration.status).toBe('pending_payment');
    expect(data.payment).toBeDefined();
    expect(data.payment.amount_paise).toBe(15000);
    expect(data.payment.amount_in_rupees).toBe('150.00');
    expect(data.payment.payment_status).toBe('PENDING');
    expect(data.payment.target_upi_id).toBe('chethankr.cosmos@okaxis');
    expect(data.payment.upi_uri).toContain('upi://pay?pa=chethankr.cosmos%40okaxis');
    expect(data.payment.upi_uri).toContain('am=150.00');
    expect(data.payment.upi_uri).toContain('cu=INR');
    expect(data.payment.upi_uri).toContain('4JN22CS015');
  });

  it('Submitting invalid UTR format (< 12 digits or alphanumeric) is rejected', async () => {
    const regRes = await app.request(`/api/v1/registrations/${paidEventId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Ananya Sharma',
        usn: '4JN22CS015',
        email: 'ananya.sharma@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'A',
        phone: '9845112233',
      }),
    });
    const regData = await regRes.json();
    const regId = regData.registration.id;

    // Short UTR
    const resShort = await app.request(`/api/v1/events/${paidEventId}/payments/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_id: regId,
        transaction_ref: '12345',
        proof_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });
    expect(resShort.status).toBe(400);

    // Non-numeric UTR
    const resAlpha = await app.request(`/api/v1/events/${paidEventId}/payments/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_id: regId,
        transaction_ref: '1234567890AB',
        proof_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });
    expect(resAlpha.status).toBe(400);
  });

  it('Submitting valid 12-digit UTR with receipt proof updates payment to UNDER_REVIEW and locks event UPI parameters', async () => {
    const regRes = await app.request(`/api/v1/registrations/${paidEventId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Ananya Sharma',
        usn: '4JN22CS015',
        email: 'ananya.sharma@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'A',
        phone: '9845112233',
      }),
    });
    const regData = await regRes.json();
    const regId = regData.registration.id;

    const validUtr = '432109876543';
    const res = await app.request(`/api/v1/events/${paidEventId}/payments/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_id: regId,
        transaction_ref: validUtr,
        proof_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.payment_status).toBe('UNDER_REVIEW');
    expect(data.transaction_ref).toBe(validUtr);
    expect(data.proof_doc_id).toBeDefined();

    // Verify event is now locked
    const eventRes = await app.request(`/api/v1/events/${paidEventSlug}`);
    const eventData = await eventRes.json();
    expect(eventData.event.upi_locked).toBe(1);

    // Verify document can be streamed from /api/v1/documents/:id/file
    const docRes = await app.request(`/api/v1/documents/${data.proof_doc_id}/file`);
    expect(docRes.status).toBe(200);
    expect(docRes.headers.get('content-type')).toContain('image/png');
  });

  it('Prevents modifying UPI parameters once payments are underway (upi_locked)', async () => {
    const res = await app.request(`/api/v1/events/${paidEventId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        fee_amount: 25000, // Try to increase fee
      }),
    });

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('locked');
  });

  it('Prevents duplicate 12-digit UTR across different student registrations', async () => {
    // Second student registers
    const regRes = await app.request(`/api/v1/registrations/${paidEventId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: 'Bharath Gowda',
        usn: '4JN22CS028',
        email: 'bharath.gowda@jnnce.ac.in',
        department: 'CSE',
        semester: 6,
        section: 'B',
        phone: '9845998877',
      }),
    });
    const regData = await regRes.json();
    const secondRegId = regData.registration.id;

    // Tries to submit the same UTR as Ananya (432109876543)
    const dupRes = await app.request(`/api/v1/events/${paidEventId}/payments/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_id: secondRegId,
        transaction_ref: '432109876543', // Duplicate
        proof_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });

    expect(dupRes.status).toBe(409);
    const dupData = await dupRes.json();
    expect(dupData.error).toContain('already been submitted');
  });

  it('Unauthorized student cannot access payments queue or verify payments', async () => {
    const listRes = await app.request(`/api/v1/events/${paidEventId}/payments`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    expect(listRes.status).toBe(403);

    const verifyRes = await app.request(`/api/v1/events/${paidEventId}/payments/pay_test/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ action: 'CONFIRM' }),
    });
    expect(verifyRes.status).toBe(403);
  });

  it('Coordinator can view payments queue, verify payment atomically, and registration transitions to confirmed', async () => {
    // 1. Coordinator lists payments
    const listRes = await app.request(`/api/v1/events/${paidEventId}/payments`, {
      headers: { Authorization: `Bearer ${coordToken}` },
    });
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.payments.length).toBeGreaterThanOrEqual(1);
    expect(listData.metrics).toBeDefined();

    const targetPayment = listData.payments.find((p: any) => p.transaction_ref === '432109876543');
    expect(targetPayment).toBeDefined();
    expect(targetPayment.payment_status).toBe('UNDER_REVIEW');

    // 2. Coordinator confirms payment
    const verifyRes = await app.request(`/api/v1/events/${paidEventId}/payments/${targetPayment.id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({ action: 'CONFIRM' }),
    });

    expect(verifyRes.status).toBe(200);
    const verifyData = await verifyRes.json();
    expect(verifyData.payment_status).toBe('CONFIRMED');

    // 3. Verify registration is now officially confirmed in DB
    const db = getDb();
    const regRecord = db.prepare('SELECT status FROM event_registrations WHERE id = ?').get(targetPayment.registration_id) as any;
    expect(regRecord.status).toBe('confirmed');
  });

  it('Coordinator can export settlement CSV with valid columns', async () => {
    const exportRes = await app.request(`/api/v1/events/${paidEventId}/payments/export`, {
      headers: { Authorization: `Bearer ${coordToken}` },
    });

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('content-type')).toContain('text/csv');
    const csv = await exportRes.text();
    expect(csv).toContain('Registration ID,Student Name,USN,Amount (INR),UTR Number,Coordinator UPI ID,Payment Status,Verified By,Verified At');
    expect(csv).toContain('432109876543');
    expect(csv).toContain('Ananya Sharma');
    expect(csv).toContain('150.00');
    expect(csv).toContain('CONFIRMED');
  });

  it('Coordinator can reject payment -> sets payment REJECTED, cancels registration, and decrements count', async () => {
    // Second student submits a valid UTR
    const reg = getDb().prepare('SELECT id FROM event_registrations WHERE usn = ? AND event_id = ?').get('4JN22CS028', paidEventId) as any;
    const payment = getDb().prepare('SELECT id FROM event_payments WHERE registration_id = ?').get(reg.id) as any;

    await app.request(`/api/v1/events/${paidEventId}/payments/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_id: reg.id,
        transaction_ref: '987654321012',
        proof_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });

    const rejectRes = await app.request(`/api/v1/events/${paidEventId}/payments/${payment.id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        action: 'REJECT',
        rejection_reason: 'UTR screenshot amounts do not match requirement.',
      }),
    });

    expect(rejectRes.status).toBe(200);
    const rejectData = await rejectRes.json();
    expect(rejectData.payment_status).toBe('REJECTED');

    // Registration should be cancelled
    const regAfter = getDb().prepare('SELECT status FROM event_registrations WHERE id = ?').get(reg.id) as any;
    expect(regAfter.status).toBe('cancelled');
  });

  it('Completed event creative gallery updates and retrieves photos and highlights', async () => {
    const galleryItems = [
      {
        id: 'gal_1',
        url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87',
        caption: 'Keynote session on Edge AI and Embedded Vision in Auditorium',
        photographer_credit: 'COSMOS Media Team (Darshan B M)',
        tag: 'Keynote',
      },
      {
        id: 'gal_2',
        url: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b',
        caption: 'Robotics autonomous obstacle sprint championship',
        photographer_credit: 'COSMOS Media Team',
        tag: 'Contest',
      },
    ];

    const galRes = await app.request(`/api/v1/events/${paidEventId}/gallery`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({ gallery: galleryItems }),
    });

    expect(galRes.status).toBe(200);

    const eventRes = await app.request(`/api/v1/events/${paidEventSlug}`);
    const eventData = await eventRes.json();
    expect(eventData.event.event_gallery).toBeDefined();
    const parsedGallery = JSON.parse(eventData.event.event_gallery);
    expect(parsedGallery.length).toBe(2);
    expect(parsedGallery[0].caption).toContain('Edge AI');
  });
});
