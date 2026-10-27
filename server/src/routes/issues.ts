import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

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
  pdf_size_bytes: z.number().int().optional().default(0),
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

// 5. DOWNLOAD TRACKER
issuesRouter.post('/:id/download', async (c) => {
  const id = c.req.param('id');
  const db = getDb();

  const issue = db.prepare('SELECT id, pdf_url, download_count FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Issue not found' }, 404);
  }

  // Atomically increment download count
  db.prepare('UPDATE magazine_issues SET download_count = download_count + 1 WHERE id = ?').run(id);

  return c.json({
    message: 'Download registered',
    downloadUrl: issue.pdf_url,
    totalDownloads: issue.download_count + 1,
  });
});
