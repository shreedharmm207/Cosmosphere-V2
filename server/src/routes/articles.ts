import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';

export const articlesRouter = new Hono();

const articleSchema = z.object({
  issue_id: z.string().nullable().optional(),
  title: z.string().min(5),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  excerpt: z.string().min(10),
  content: z.string().min(20),
  category: z.enum(['Technical', 'Research', 'Creative', 'Campus Life', 'Alumni Spotlight', 'Editorial']),
  tags: z.array(z.string()).optional().default([]),
  author_name: z.string().min(2),
  author_role: z.string().default('Student Contributor'),
  cover_image_url: z.string().nullable().optional(),
  read_time_minutes: z.number().int().positive().default(5),
  status: z.enum(['draft', 'in_review', 'published', 'archived']).default('draft'),
});

// 1. LIST ARTICLES
articlesRouter.get('/', async (c) => {
  const user = c.get('user');
  const db = getDb();

  const category = c.req.query('category');
  const tag = c.req.query('tag');
  const issueId = c.req.query('issue_id');
  const search = c.req.query('search');
  const statusParam = c.req.query('status');

  const canSeeDrafts = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('faculty_coordinator'));

  let sql = `
    SELECT 
      articles.*,
      magazine_issues.title as issue_title,
      magazine_issues.volume as issue_volume,
      magazine_issues.issue_number as issue_number,
      magazine_issues.academic_year as issue_academic_year
    FROM articles
    LEFT JOIN magazine_issues ON articles.issue_id = magazine_issues.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (!canSeeDrafts) {
    sql += " AND articles.status = 'published'";
  } else if (statusParam) {
    sql += ' AND articles.status = ?';
    params.push(statusParam);
  }

  if (category) {
    sql += ' AND articles.category = ?';
    params.push(category);
  }

  if (issueId) {
    sql += ' AND articles.issue_id = ?';
    params.push(issueId);
  }

  if (search) {
    sql += ' AND (articles.title LIKE ? OR articles.excerpt LIKE ? OR articles.content LIKE ? OR articles.author_name LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  sql += ' ORDER BY articles.published_at DESC, articles.created_at DESC';

  const rows = db.prepare(sql).all(...params) as any[];

  // Filter by tag if requested (tags stored as JSON array string)
  let result = rows;
  if (tag) {
    result = rows.filter((r) => {
      try {
        const parsedTags = JSON.parse(r.tags || '[]');
        return parsedTags.includes(tag);
      } catch {
        return false;
      }
    });
  }

  return c.json({ articles: result });
});

// 2. GET SINGLE ARTICLE BY SLUG
articlesRouter.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const user = c.get('user');
  const db = getDb();

  const article = db.prepare('SELECT * FROM articles WHERE slug = ?').get(slug) as any;
  if (!article) {
    return c.json({ error: 'Article not found' }, 404);
  }

  const canSeeDrafts = user && (
    user.roles.includes('editor') ||
    user.roles.includes('super_admin') ||
    user.roles.includes('admin') ||
    (user.id === article.author_id)
  );

  if (article.status !== 'published' && !canSeeDrafts) {
    return c.json({ error: 'This article is not yet published.' }, 403);
  }

  // Atomically increment views count
  db.prepare('UPDATE articles SET views_count = views_count + 1 WHERE id = ?').run(article.id);
  article.views_count += 1;

  // Fetch issue details if linked
  let issue = null;
  if (article.issue_id) {
    issue = db.prepare('SELECT id, volume, issue_number, title FROM magazine_issues WHERE id = ?').get(article.issue_id);
  }

  return c.json({ article, issue });
});

// 3. CREATE ARTICLE
articlesRouter.post('/', requireAuth(), async (c) => {
  try {
    const user = c.get('user')!;
    const body = await c.req.json();
    const parsed = articleSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const db = getDb();
    const { issue_id, title, slug, excerpt, content, category, tags, author_name, author_role, cover_image_url, read_time_minutes, status } = parsed.data;

    // Check slug uniqueness
    const existing = db.prepare('SELECT id FROM articles WHERE slug = ?').get(slug);
    if (existing) {
      return c.json({ error: `An article with slug "${slug}" already exists.` }, 409);
    }

    // Role check: Only editors / admins can immediately publish
    let initialStatus = status;
    const canPublish = user.permissions.includes('articles:publish') || user.roles.includes('super_admin');
    if (initialStatus === 'published' && !canPublish) {
      initialStatus = 'in_review';
    }

    const articleId = `art_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const publishedAt = initialStatus === 'published' ? new Date().toISOString() : null;

    db.prepare(`
      INSERT INTO articles (
        id, issue_id, title, slug, excerpt, content, category, tags,
        author_id, author_name, author_role, cover_image_url, read_time_minutes,
        views_count, status, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      articleId, issue_id || null, title, slug, excerpt, content, category,
      JSON.stringify(tags), user.id, author_name, author_role, cover_image_url || null,
      read_time_minutes, initialStatus, publishedAt
    );

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'ARTICLE_CREATED',
      entityType: 'article',
      entityId: articleId,
      details: { title, slug, status: initialStatus },
    });

    const created = db.prepare('SELECT * FROM articles WHERE id = ?').get(articleId);
    return c.json({ message: 'Article created successfully', article: created }, 201);
  } catch (err: any) {
    return c.json({ error: 'Failed to create article', message: err.message }, 500);
  }
});

// 4. UPDATE ARTICLE
articlesRouter.put('/:id', requireAuth(), async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user')!;
    const body = await c.req.json();
    const db = getDb();

    const existing = db.prepare('SELECT * FROM articles WHERE id = ?').get(id) as any;
    if (!existing) {
      return c.json({ error: 'Article not found' }, 404);
    }

    // Check ownership or editorial role
    const canEdit = existing.author_id === user.id ||
      user.roles.includes('editor') ||
      user.roles.includes('super_admin') ||
      user.roles.includes('admin');

    if (!canEdit) {
      return c.json({ error: 'Forbidden. You cannot edit this article.' }, 403);
    }

    const title = body.title || existing.title;
    const excerpt = body.excerpt || existing.excerpt;
    const content = body.content || existing.content;
    const category = body.category || existing.category;
    const tags = body.tags ? JSON.stringify(body.tags) : existing.tags;
    const cover_image_url = body.cover_image_url !== undefined ? body.cover_image_url : existing.cover_image_url;
    const read_time_minutes = body.read_time_minutes || existing.read_time_minutes;

    db.prepare(`
      UPDATE articles
      SET title = ?, excerpt = ?, content = ?, category = ?, tags = ?,
          cover_image_url = ?, read_time_minutes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, excerpt, content, category, tags, cover_image_url, read_time_minutes, id);

    const updated = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
    return c.json({ message: 'Article updated successfully', article: updated });
  } catch (err: any) {
    return c.json({ error: 'Failed to update article', message: err.message }, 500);
  }
});

// 5. UPDATE STATUS (Publish / Review / Archive)
articlesRouter.patch('/:id/status', requireAuth(), requirePermission('articles:publish'), async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user')!;
    const { status } = await c.req.json();
    const db = getDb();

    if (!['draft', 'in_review', 'published', 'archived'].includes(status)) {
      return c.json({ error: 'Invalid status' }, 400);
    }

    const existing = db.prepare('SELECT id, title, published_at FROM articles WHERE id = ?').get(id) as any;
    if (!existing) {
      return c.json({ error: 'Article not found' }, 404);
    }

    const publishedAt = status === 'published' && !existing.published_at ? new Date().toISOString() : existing.published_at;

    db.prepare(`
      UPDATE articles
      SET status = ?, published_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, publishedAt, id);

    recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'ARTICLE_STATUS_CHANGED',
      entityType: 'article',
      entityId: id,
      details: { title: existing.title, oldStatus: existing.status, newStatus: status },
    });

    return c.json({ message: `Article status updated to ${status}` });
  } catch (err: any) {
    return c.json({ error: 'Failed to change status', message: err.message }, 500);
  }
});
