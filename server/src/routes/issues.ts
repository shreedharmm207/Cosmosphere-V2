import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';
import { UPLOAD_LIMITS } from '../config/uploadLimits.js';

export const issuesRouter = new Hono();

const issueSchema = z.object({
  volume: z.number().int().positive(),
  issue_number: z.number().int().positive(),
  title: z.string().min(3),
  academic_year: z.string().regex(/^\d{4}-\d{4}$/, 'Format must be YYYY-YYYY (e.g. 2025-2026)'),
  theme: z.string().optional(),
  editorial_note: z.string().optional(),
  cover_image_url: z.string().min(5),
  pdf_url: z.string().min(5),
  pdf_size_bytes: z.number().int().max(UPLOAD_LIMITS.MAGAZINE_PDF.maxBytes, `Magazine PDF file size cannot exceed ${UPLOAD_LIMITS.MAGAZINE_PDF.maxMb} MB`).optional().default(0),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

// 1. LIST ISSUES
issuesRouter.get('/', async (c) => {
  const user = c.get('user');
  const db = getDb();
  const canSeeDrafts = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin'));

  const query = canSeeDrafts
    ? 'SELECT * FROM magazine_issues ORDER BY volume DESC, issue_number DESC'
    : "SELECT * FROM magazine_issues WHERE status = 'published' ORDER BY volume DESC, issue_number DESC";

  const issues = db.prepare(query).all();
  return c.json({ issues });
});

// 2. GET SINGLE ISSUE
issuesRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');
  const db = getDb();

  const issue = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Magazine issue not found' }, 404);
  }

  const canSeeDrafts = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin'));
  if (issue.status !== 'published' && !canSeeDrafts) {
    return c.json({ error: 'This issue is not yet published.' }, 403);
  }

  // Also fetch related articles for table of contents
  const articles = db.prepare(`
    SELECT id, title, slug, excerpt, category, author_name, author_role, read_time_minutes
    FROM articles
    WHERE issue_id = ? AND (status = 'published' OR ?)
    ORDER BY created_at ASC
  `).all(id, canSeeDrafts ? 1 : 0);

  return c.json({ issue, articles });
});

// 3. CREATE ISSUE (Editor / Admin)
issuesRouter.post('/', requireAuth(), requirePermission('issues:write'), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = issueSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const { volume, issue_number, title, academic_year, theme, editorial_note, cover_image_url, pdf_url, pdf_size_bytes, status } = parsed.data;
    const db = getDb();

    // Check duplicate volume & issue_number
    const existing = db.prepare('SELECT id FROM magazine_issues WHERE volume = ? AND issue_number = ?').get(volume, issue_number);
    if (existing) {
      return c.json({ error: `Volume ${volume} Issue ${issue_number} already exists.` }, 409);
    }

    const issueId = `iss_vol${volume}_iss${issue_number}_${Date.now()}`;
    const publishedAt = status === 'published' ? new Date().toISOString() : null;

    db.prepare(`
      INSERT INTO magazine_issues (
        id, volume, issue_number, title, academic_year, theme, editorial_note,
        cover_image_url, pdf_url, pdf_size_bytes, status, published_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      issueId, volume, issue_number, title, academic_year, theme || null, editorial_note || null,
      cover_image_url, pdf_url, pdf_size_bytes, status, publishedAt, user.id
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'ISSUE_CREATED',
      entityType: 'magazine_issue',
      entityId: issueId,
      details: { volume, issue_number, title, status },
    });

    const created = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(issueId);
    return c.json({ message: 'Magazine issue created successfully', issue: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create issue', message: err.message }, 500);
  }
});

// 4. UPDATE ISSUE
issuesRouter.patch('/:id', requireAuth(), requirePermission('issues:write'), async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user')!;
    const body = await c.req.json();
    const db = getDb();

    const existing = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(id) as any;
    if (!existing) {
      return c.json({ error: 'Magazine issue not found' }, 404);
    }

    const title = body.title !== undefined ? body.title : existing.title;
    const academic_year = body.academic_year !== undefined ? body.academic_year : existing.academic_year;
    const theme = body.theme !== undefined ? body.theme : existing.theme;
    const editorial_note = body.editorial_note !== undefined ? body.editorial_note : existing.editorial_note;
    const cover_image_url = body.cover_image_url !== undefined ? body.cover_image_url : existing.cover_image_url;
    const pdf_url = body.pdf_url !== undefined ? body.pdf_url : existing.pdf_url;
    const status = body.status !== undefined ? body.status : existing.status;
    const publishedAt = status === 'published' && !existing.published_at ? new Date().toISOString() : existing.published_at;

    db.prepare(`
      UPDATE magazine_issues
      SET title = ?, academic_year = ?, theme = ?, editorial_note = ?,
          cover_image_url = ?, pdf_url = ?, status = ?, published_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, academic_year, theme, editorial_note, cover_image_url, pdf_url, status, publishedAt, id);

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'ISSUE_UPDATED',
      entityType: 'magazine_issue',
      entityId: id,
      details: { title, status },
    });

    const updated = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(id);
    return c.json({ message: 'Issue updated', issue: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update issue', message: err.message }, 500);
  }
});

// 5. DOWNLOAD TRACKER (Enforces status and permissions)
issuesRouter.post('/:id/download', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');
  const db = getDb();

  const issue = db.prepare('SELECT id, status, pdf_url, download_count FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Issue not found' }, 404);
  }

  // Security check: draft issues require editorial authorization
  if (issue.status !== 'published') {
    const canSeeDraft = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin'));
    if (!canSeeDraft) {
      return c.json({ error: 'Forbidden: Cannot download unapproved draft issue.' }, 403);
    }
  }

  // Atomically increment download count
  db.prepare('UPDATE magazine_issues SET download_count = download_count + 1 WHERE id = ?').run(id);

  return c.json({
    message: 'Download registered',
    downloadUrl: `/api/v1/issues/${issue.id}/file`,
    totalDownloads: issue.download_count + 1,
  });
});

// 6. ACTUAL PDF FILE STREAMING ENDPOINT
issuesRouter.get('/:id/file', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');
  const db = getDb();

  const issue = db.prepare('SELECT id, status, volume, issue_number, title FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Issue not found' }, 404);
  }

  if (issue.status !== 'published') {
    const canSeeDraft = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin'));
    if (!canSeeDraft) {
      return c.json({ error: 'Forbidden: Cannot access unapproved draft PDF.' }, 403);
    }
  }

  // Load sample PDF fixture
  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 120 >>
stream
BT
/F1 24 Tf
100 700 Td
(COSMOBIT - JNNCE CSE Departmental Magazine) Tj
/F1 14 Tf
0 -40 Td
(Volume ${issue.volume} Issue ${issue.issue_number}: ${issue.title.substring(0, 35)}) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000414 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
483
%%EOF`;

  c.header('Content-Disposition', `inline; filename="COSMOBIT-Vol${issue.volume}-Iss${issue.issue_number}.pdf"`);
  c.header('Cache-Control', issue.status === 'published' ? 'public, max-age=3600' : 'private, no-cache');
  return c.body(pdfContent, 200, {
    'Content-Type': 'application/pdf',
  });
});
