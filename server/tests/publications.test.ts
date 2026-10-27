import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '../src/index.js';
import { setupTestDatabase } from './setup.js';

describe('COSMOBIT Publications & Article Engine Suite', () => {
  let editorToken: string;
  let studentToken: string;

  beforeAll(async () => {
    setupTestDatabase();

    // Login Editor
    const edRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'editor.cosmobit@jnnce.ac.in',
        password: 'CosmoEditor2026!',
      }),
    });
    const edData = await edRes.json();
    editorToken = edData.token;

    // Login Student
    const stRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student.cse@jnnce.ac.in',
        password: 'CosmoStudent2026!',
      }),
    });
    const stData = await stRes.json();
    studentToken = stData.token;
  });

  it('Public user can only see published magazine issues', async () => {
    const res = await app.request('/api/v1/issues');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.issues.length).toBeGreaterThan(0);
    const allPublished = data.issues.every((i: any) => i.status === 'published');
    expect(allPublished).toBe(true);
  });

  it('Editor can view all issues including drafts', async () => {
    const res = await app.request('/api/v1/issues', {
      headers: { Authorization: `Bearer ${editorToken}` },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    const hasDraft = data.issues.some((i: any) => i.status === 'draft');
    expect(hasDraft).toBe(true);
  });

  it('Downloading magazine issue increments download count atomically', async () => {
    // Get issue 1
    const getRes = await app.request('/api/v1/issues/iss_vol12_iss1');
    const { issue } = await getRes.json();
    const initialDownloads = issue.download_count;

    const dlRes = await app.request('/api/v1/issues/iss_vol12_iss1/download', {
      method: 'POST',
    });
    expect(dlRes.status).toBe(200);
    const dlData = await dlRes.json();
    expect(dlData.totalDownloads).toBe(initialDownloads + 1);
    expect(dlData.downloadUrl).toBeDefined();
  });

  it('Article search and category filters function accurately', async () => {
    const res = await app.request('/api/v1/articles?category=Technical');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.articles.length).toBeGreaterThan(0);
    expect(data.articles.every((a: any) => a.category === 'Technical')).toBe(true);

    const searchRes = await app.request('/api/v1/articles?search=Autonomous');
    const searchData = await searchRes.json();
    expect(searchData.articles.length).toBeGreaterThan(0);
    expect(searchData.articles[0].title).toContain('Autonomous');
  });

  it('Draft article is not visible to public unauthenticated users', async () => {
    const res = await app.request('/api/v1/articles/memory-safe-dialects-automotive-controllers');
    expect(res.status).toBe(403);
  });

  it('Student cannot publish a magazine issue directly', async () => {
    const res = await app.request('/api/v1/issues', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        volume: 99,
        issue_number: 1,
        title: 'Unauthorized Issue',
        academic_year: '2025-2026',
        cover_image_url: 'https://example.com/cover.jpg',
        pdf_url: 'https://example.com/test.pdf',
      }),
    });

    expect(res.status).toBe(403);
  });

  it('Unauthorized user cannot download or obtain URL for unapproved draft issue', async () => {
    // iss_vol12_iss2_draft is a draft issue in seed
    const res = await app.request('/api/v1/issues/iss_vol12_iss2_draft/download', {
      method: 'POST',
    });
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toContain('Cannot download unapproved draft issue');
  });

  it('Streaming endpoint GET /:id/file serves real PDF document for published issue', async () => {
    const res = await app.request('/api/v1/issues/iss_vol12_iss1/file');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/pdf');
    expect(res.headers.get('Content-Disposition')).toContain('COSMOBIT-Vol12-Iss1.pdf');
    const pdfBytes = await res.text();
    expect(pdfBytes.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfBytes.includes('%%EOF')).toBe(true);
  });

  it('Streaming endpoint GET /:id/file blocks unauthenticated access to draft issue', async () => {
    const res = await app.request('/api/v1/issues/iss_vol12_iss2_draft/file');
    expect(res.status).toBe(403);
  });

  it('Editor can access and stream draft issue PDF', async () => {
    const res = await app.request('/api/v1/issues/iss_vol12_iss2_draft/file', {
      headers: { Authorization: `Bearer ${editorToken}` },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/pdf');
  });
});
