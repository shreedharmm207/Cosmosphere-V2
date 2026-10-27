import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '../src/index.js';
import { setupTestDatabase } from './setup.js';

describe('COSMOSPHERE Authentication & Authorization Suite', () => {
  beforeAll(() => {
    setupTestDatabase();
  });

  it('Health check endpoint returns healthy status and institution branding', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('healthy');
    expect(data.platform).toBe('COSMOSPHERE');
    expect(data.department).toContain('Computer Science');
  });

  it('Login succeeds with valid seed credentials', async () => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@jnnce.ac.in',
        password: 'CosmoAdmin2026!',
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.token).toBeDefined();
    expect(data.user.roles).toContain('super_admin');
  });

  it('Login fails with invalid password', async () => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@jnnce.ac.in',
        password: 'WrongPassword!',
      }),
    });

    expect(res.status).toBe(401);
  });

  it('Student registration normalizes USN and assigns student role', async () => {
    const uniqueNum = Math.floor(1000 + Math.random() * 9000);
    const res = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `student_${uniqueNum}@jnnce.ac.in`,
        password: 'Password123!',
        full_name: 'Test Student',
        usn: `4jn22cs${uniqueNum}`, // lowercase input
        department: 'CSE',
        semester: 4,
        section: 'A',
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.user.usn).toBe(`4JN22CS${uniqueNum}`); // uppercase normalized
    expect(data.user.roles).toContain('student');
  });

  it('Unauthenticated user cannot access protected admin routes', async () => {
    const res = await app.request('/api/v1/admin/stats');
    expect(res.status).toBe(401);
  });

  it('Student cannot access super admin role management', async () => {
    // Login as student
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student.cse@jnnce.ac.in',
        password: 'CosmoStudent2026!',
      }),
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Attempt to access user management endpoint
    const res = await app.request('/api/v1/admin/users', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.status).toBe(403);
  });
});
