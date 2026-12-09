import { Hono } from 'hono';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb } from '../db/connection.js';
import { requireAuth, requirePermission, requireRole } from '../middleware/rbac.js';
import { recordAudit } from '../middleware/audit.js';
import { UPLOAD_LIMITS } from '../config/uploadLimits.js';

export const issuesRouter = new Hono();

function getClientPublicDir(...segments: string[]): string {
  const root = process.cwd().endsWith('server') ? path.resolve(process.cwd(), '..') : process.cwd();
  return path.resolve(root, 'client/public', ...segments);
}

const issueSchema = z.object({
  volume: z.number().int().positive(),
  issue_number: z.number().int().positive(),
  title: z.string().min(3),
  academic_year: z.string().regex(/^\d{4}-(\d{2}|\d{4})$/, 'Format must be YYYY-YY or YYYY-YYYY (e.g. 2026-27 or 2026-2027)'),
  theme: z.string().optional(),
  editorial_note: z.string().optional(),
  cover_image_url: z.string().min(5),
  pdf_url: z.string().min(5),
  gdrive_url: z.string().optional(),
  pdf_size_bytes: z.number().int().max(UPLOAD_LIMITS.MAGAZINE_PDF.maxBytes, `Magazine PDF file size cannot exceed ${UPLOAD_LIMITS.MAGAZINE_PDF.maxMb} MB`).optional().default(0),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

/**
 * Generate High-Contrast Editorial SVG Artwork Card for Extracted Magazine Articles
 */
function generateArticleCardSvg(title: string, category: string, author: string): string {
  const cleanTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleanAuthor = author.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleanCat = category.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const isAi = /ai|agent|copilot|learning|neural|intelligence|robot/i.test(title);
  const isTech = /cloud|systems|crypto|steganography|code|cyber|trading/i.test(title);
  const isHealth = /health|mental|mind|balance|sports/i.test(title);

  const motifSvg = isAi
    ? `<circle cx="400" cy="230" r="90" fill="none" stroke="#8FA895" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.6"/>
       <circle cx="400" cy="230" r="45" fill="none" stroke="#8FA895" stroke-width="2" opacity="0.8"/>
       <line x1="330" y1="230" x2="470" y2="230" stroke="#8FA895" stroke-width="1.5"/>
       <line x1="400" y1="160" x2="400" y2="300" stroke="#8FA895" stroke-width="1.5"/>`
    : isTech
    ? `<rect x="330" y="160" width="140" height="140" fill="none" stroke="#8FA895" stroke-width="1.5" stroke-dasharray="6 3" opacity="0.7"/>
       <rect x="355" y="185" width="90" height="90" fill="none" stroke="#8FA895" stroke-width="2" opacity="0.9"/>
       <circle cx="400" cy="230" r="14" fill="#8FA895" opacity="0.8"/>`
    : isHealth
    ? `<circle cx="365" cy="230" r="65" fill="none" stroke="#8FA895" stroke-width="1.5" opacity="0.6"/>
       <circle cx="435" cy="230" r="65" fill="none" stroke="#8FA895" stroke-width="1.5" opacity="0.6"/>
       <circle cx="400" cy="230" r="28" fill="none" stroke="#8FA895" stroke-width="2" opacity="0.8"/>`
    : `<polygon points="400,150 480,290 320,290" fill="none" stroke="#8FA895" stroke-width="2" opacity="0.7"/>
       <circle cx="400" cy="240" r="32" fill="none" stroke="#8FA895" stroke-width="1.5" stroke-dasharray="4 4"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
    <defs>
      <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1C231F"/>
        <stop offset="100%" stop-color="#111613"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#cardBg)"/>
    <rect x="30" y="30" width="740" height="440" fill="none" stroke="#8FA895" stroke-width="1" stroke-opacity="0.3"/>
    ${motifSvg}
    <text x="60" y="70" font-family="'Plus Jakarta Sans', sans-serif" font-size="12" font-weight="700" fill="#8FA895" letter-spacing="3">${cleanCat.toUpperCase()}</text>
    <text x="60" y="390" font-family="'Playfair Display', Georgia, serif" font-size="28" font-weight="700" fill="#F5F2EB">${cleanTitle.length > 44 ? cleanTitle.substring(0, 41) + '...' : cleanTitle}</text>
    <text x="60" y="425" font-family="'Plus Jakarta Sans', sans-serif" font-size="14" fill="#E6E3DC" opacity="0.8">By ${cleanAuthor}</text>
    <text x="740" y="425" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" fill="#8FA895" text-anchor="end" letter-spacing="1">COSMOBIT EDITORIAL</text>
  </svg>`;
}

/**
 * Deterministic OCR & Structure Extraction Pipeline for Magazine PDFs
 */
export async function extractArticlesAndAchievementsFromPdf(issueId: string, pdfBuffer: Buffer, db: any) {
  // @ts-ignore
  const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const uint8 = new Uint8Array(pdfBuffer);
  const doc = await pdfjs.getDocument({ data: uint8 }).promise;

  const issue = db.prepare('SELECT id, volume, issue_number, academic_year, title FROM magazine_issues WHERE id = ?').get(issueId) as any;
  if (!issue) {
    throw new Error(`Magazine issue ${issueId} not found.`);
  }

  // Pre-fetch all enrolled students and faculty for intelligent author linking
  const allUsers = db.prepare('SELECT id, full_name, usn, semester, section, email FROM users').all() as any[];

  const findUserByAuthorName = (rawName: string) => {
    const clean = rawName.replace(/^(?:Mr\.|Ms\.|Mrs\.|Dr\.|Prof\.)\s+/i, '').replace(/[\t\r\n]+/g, ' ').trim().toLowerCase();
    if (!clean || clean.length < 3) return null;

    // 1. Exact match on full_name
    let match = allUsers.find((u) => u.full_name.trim().toLowerCase() === clean);
    if (match) return match;

    // 2. Token overlap match (e.g. "Adarsh G Shet" matching "Adarsh Shet")
    const cleanTokens = clean.split(' ').filter((t: string) => t.length > 1);
    match = allUsers.find((u) => {
      const uTokens = u.full_name.toLowerCase().split(' ').filter((t: string) => t.length > 1);
      return cleanTokens.filter((t: string) => uTokens.includes(t)).length >= 2;
    });

    return match || null;
  };

  const detectedArticles: Array<{
    title: string;
    category: string;
    authorName: string;
    salutation?: string;
    startPage: number;
    text: string;
  }> = [];

  const sectionKeywords = [
    'TECHNICAL SECTION', 'NON-TECHNICAL SECTION', 'FACULTY CORNER', 
    'STUDENT CORNER', 'CREATIVE CORNER', 'HOD’S DESK', 'HOD\'S DESK', 'EDITORIAL'
  ];

  // Pass 1: Scan pages to locate article boundaries
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const txt = content.items.map((it: any) => it.str).join(' ').replace(/\s+/g, ' ').trim();

    let foundOnPage = false;

    // Header with section keyword
    for (const kw of sectionKeywords) {
      const idx = txt.indexOf(kw);
      if (idx !== -1) {
        const after = txt.substring(idx + kw.length).trim();
        const bylineMatch = after.match(/^(.+?)\s+(Mr\.|Ms\.|Dr\.|Mrs\.|Prof\.)\s+([A-Za-z\s.]+?)(?:(\d+\s*(?:st|nd|rd|th)\s*[A-D]|Assoc\.|Asst\.|Professor|Student))/i);
        if (bylineMatch) {
          const cat = kw.includes('TECHNICAL') ? (kw.includes('NON') ? 'Creative' : 'Technical') : kw.includes('FACULTY') ? 'Research' : 'Editorial';
          detectedArticles.push({
            title: bylineMatch[1].trim(),
            category: cat,
            authorName: bylineMatch[3].trim(),
            salutation: bylineMatch[2],
            startPage: p,
            text: txt,
          });
          foundOnPage = true;
          break;
        }
      }
    }

    // Direct match without section keyword (Title followed by author salutation)
    if (!foundOnPage) {
      const directMatch = txt.match(/^([A-Z][A-Za-z0-9\s:,’'–-]{10,80})\s+(Mr\.|Ms\.|Dr\.|Mrs\.|Prof\.)\s+([A-Za-z\s.]+?)(?:(\d+\s*(?:st|nd|rd|th)\s*[A-D]|Assoc\.|Asst\.|Professor))/i);
      if (directMatch && !detectedArticles.some((a) => a.startPage === p)) {
        detectedArticles.push({
          title: directMatch[1].trim(),
          category: 'Technical',
          authorName: directMatch[3].trim(),
          salutation: directMatch[2],
          startPage: p,
          text: txt,
        });
      }
    }
  }

  // Ensure output directory for article SVG card assets exists
  const publicDir = getClientPublicDir('magazines', 'articles');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  let articlesInserted = 0;
  let achievementsInserted = 0;

  const insertArticleStmt = db.prepare(`
    INSERT INTO articles (
      id, issue_id, title, slug, excerpt, content, category, tags,
      author_id, author_name, author_role, cover_image_url, read_time_minutes, views_count, status, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'published', datetime('now'))
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      excerpt = excluded.excerpt,
      content = excluded.content,
      category = excluded.category,
      author_id = excluded.author_id,
      author_name = excluded.author_name,
      author_role = excluded.author_role,
      cover_image_url = excluded.cover_image_url,
      updated_at = datetime('now')
  `);

  const insertAchievementStmt = db.prepare(`
    INSERT INTO achievements (
      id, title, category, description, student_name, usn, academic_year, source_magazine_id, image_url, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')
  `);

  // Pass 2: Save Extracted Articles and link to Users
  for (const art of detectedArticles) {
    const matchedUser = findUserByAuthorName(art.authorName);
    const authorId = matchedUser ? matchedUser.id : null;
    const authorName = matchedUser ? matchedUser.full_name : `${art.salutation ? art.salutation + ' ' : ''}${art.authorName}`;
    const authorRole = matchedUser
      ? `Semester ${matchedUser.semester || 6} Scholar`
      : art.salutation === 'Dr.' || art.salutation === 'Prof.' || art.salutation === 'Mrs.'
      ? 'Faculty Contributor'
      : 'Student Contributor';

    const slug = `${art.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-v${issue.volume}-i${issue.issue_number}`.substring(0, 80);
    const excerpt = art.text.substring(0, 240) + '...';
    const content = art.text;

    // Generate high-contrast SVG Card
    const cardSvg = generateArticleCardSvg(art.title, art.category, authorName);
    const cardFilename = `card_${slug}.svg`;
    fs.writeFileSync(path.join(publicDir, cardFilename), cardSvg, 'utf-8');
    const coverImageUrl = `/magazines/articles/${cardFilename}`;

    const articleId = `art_${slug}_${Date.now()}`;
    insertArticleStmt.run(
      articleId,
      issue.id,
      art.title,
      slug,
      excerpt,
      content,
      art.category,
      JSON.stringify(['COSMOBIT', art.category, `Vol-${issue.volume}`]),
      authorId,
      authorName,
      authorRole,
      coverImageUrl,
      Math.max(3, Math.ceil(content.split(' ').length / 200))
    );
    articlesInserted++;

    // Record as an achievement if author is a verified student
    if (matchedUser) {
      const achId = `ach_${articleId}`;
      const existingAch = db.prepare('SELECT id FROM achievements WHERE source_magazine_id = ? AND usn = ?').get(issue.id, matchedUser.usn);
      if (!existingAch) {
        insertAchievementStmt.run(
          achId,
          `Published in COSMOBIT: ${art.title}`,
          'Magazine Publication',
          `Authored article featured in COSMOBIT Vol. ${issue.volume} Issue ${issue.issue_number}.`,
          matchedUser.full_name,
          matchedUser.usn,
          issue.academic_year,
          issue.id,
          coverImageUrl
        );
        achievementsInserted++;
      }
    }
  }

  // Pass 3: Scan for Student Certification / NPTEL Highlights table (e.g. "52. 4JN23CS108 Priya T...")
  for (let p = 35; p <= Math.min(doc.numPages, 55); p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const txt = content.items.map((it: any) => it.str).join(' ').replace(/\s+/g, ' ').trim();

    // Match patterns like "4JN23CS108 Priya T Machine Learning for Engineering..."
    const nptelRegex = /(\d{1,3})\.\s+(4JN\w{7,8})\s+([A-Za-z\s.]+?)\s+(Machine Learning|Cloud|IoT|Python|Java|NPTEL|Elite|Silver|Gold|[A-Za-z\s]+?)(?=(?:\d{1,3}\.\s+4JN|$))/gi;
    let match;
    while ((match = nptelRegex.exec(txt)) !== null) {
      const usn = match[2].trim().toUpperCase();
      const stdName = match[3].trim();
      const details = match[4].trim();

      const existing = db.prepare('SELECT id FROM achievements WHERE usn = ? AND title LIKE ?').get(usn, `%${details.substring(0, 20)}%`);
      if (!existing && stdName.length > 2) {
        const achId = `ach_nptel_${usn}_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
        insertAchievementStmt.run(
          achId,
          `Certification Honor: ${details.substring(0, 40)}`,
          'Certification / Honor',
          `Recognized in COSMOBIT Vol. ${issue.volume} Issue ${issue.issue_number} for outstanding completion of ${details}.`,
          stdName,
          usn,
          issue.academic_year,
          issue.id,
          null
        );
        achievementsInserted++;
      }
    }
  }

  return {
    articlesInserted,
    achievementsInserted,
    totalArticlesDetected: detectedArticles.length,
  };
}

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

    const { volume, issue_number, title, academic_year, theme, editorial_note, cover_image_url, pdf_url, gdrive_url, pdf_size_bytes, status } = parsed.data;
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
        cover_image_url, pdf_url, gdrive_url, pdf_size_bytes, status, published_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      issueId, volume, issue_number, title, academic_year, theme || null, editorial_note || null,
      cover_image_url, pdf_url, gdrive_url || null, pdf_size_bytes, status, publishedAt, user.id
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
    const gdrive_url = body.gdrive_url !== undefined ? body.gdrive_url : existing.gdrive_url;

    db.prepare(`
      UPDATE magazine_issues
      SET title = ?, academic_year = ?, theme = ?, editorial_note = ?,
          cover_image_url = ?, pdf_url = ?, gdrive_url = ?, status = ?, published_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, academic_year, theme, editorial_note, cover_image_url, pdf_url, gdrive_url, status, publishedAt, id);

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

// 6. ACTUAL PDF FILE STREAMING ENDPOINT (Real binary stream if exists, fallback to stub)
issuesRouter.get('/:id/file', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');
  const db = getDb();

  const issue = db.prepare('SELECT id, status, volume, issue_number, title, pdf_url FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Issue not found' }, 404);
  }

  if (issue.status !== 'published') {
    const canSeeDraft = user && (user.roles.includes('editor') || user.roles.includes('super_admin') || user.roles.includes('admin'));
    if (!canSeeDraft) {
      return c.json({ error: 'Forbidden: Cannot access unapproved draft PDF.' }, 403);
    }
  }

  // Check physical files on disk
  const localCandidates = [
    getClientPublicDir(issue.pdf_url?.replace(/^\//, '') || ''),
    getClientPublicDir('magazines', `vol${issue.volume}_iss${issue.issue_number}`, 'issue.pdf'),
  ];
  for (const candidate of localCandidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const fileBytes = fs.readFileSync(candidate);
      c.header('Content-Disposition', `inline; filename="COSMOBIT-Vol${issue.volume}-Iss${issue.issue_number}.pdf"`);
      c.header('Cache-Control', issue.status === 'published' ? 'public, max-age=3600' : 'private, no-cache');
      return c.body(fileBytes, 200, {
        'Content-Type': 'application/pdf',
      });
    }
  }

  // Load sample PDF fixture if physical file isn't cached yet
  const pdfLines = [
    '%PDF-1.4',
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj',
    `4 0 obj\n<< /Length 120 >>\nstream\nBT\n/F1 24 Tf\n100 700 Td\n(COSMOBIT - JNNCE CSE Departmental Magazine) Tj\n/F1 14 Tf\n0 -40 Td\n(Volume ${issue.volume} Issue ${issue.issue_number}: ${issue.title.substring(0, 35)}) Tj\nET\nendstream\nendobj`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    'xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000244 00000 n \n0000000414 00000 n ',
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n483\n%%EOF'
  ];
  const pdfContent = pdfLines.join('\n');

  c.header('Content-Disposition', `inline; filename="COSMOBIT-Vol${issue.volume}-Iss${issue.issue_number}.pdf"`);
  c.header('Cache-Control', issue.status === 'published' ? 'public, max-age=3600' : 'private, no-cache');
  return c.body(pdfContent, 200, {
    'Content-Type': 'application/pdf',
  });
});

// 7. EXTRACT ARTICLES & ACHIEVEMENTS VIA OCR
issuesRouter.post('/:id/extract-articles', requireAuth(), requireRole('super_admin', 'admin', 'faculty_coordinator', 'editor'), async (c) => {
  const id = c.req.param('id');
  const db = getDb();
  const issue = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(id) as any;
  if (!issue) {
    return c.json({ error: 'Magazine issue not found' }, 404);
  }

  let pdfBuffer: Buffer | null = null;
  const localCandidates = [
    getClientPublicDir(issue.pdf_url?.replace(/^\//, '') || ''),
    getClientPublicDir('magazines', `vol${issue.volume}_iss${issue.issue_number}`, 'issue.pdf'),
  ];

  for (const candidate of localCandidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      pdfBuffer = fs.readFileSync(candidate);
      break;
    }
  }

  // Stream from Google Drive if gdrive_url is present and local not found
  if (!pdfBuffer && issue.gdrive_url) {
    const fileIdMatch = issue.gdrive_url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || issue.gdrive_url.match(/id=([a-zA-Z0-9_-]+)/);
    const fileId = fileIdMatch ? fileIdMatch[1] : null;
    if (fileId) {
      try {
        const gdriveStreamUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
        const res = await fetch(gdriveStreamUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        });
        if (res.ok) {
          const arrayBuf = await res.arrayBuffer();
          pdfBuffer = Buffer.from(arrayBuf);
        }
      } catch (e) {
        console.error('Failed to stream from Google Drive:', e);
      }
    }
  }

  if (!pdfBuffer || pdfBuffer.length === 0) {
    return c.json({
      error: 'Could not access PDF content to extract articles. Please ensure a valid local PDF exists or accessible Google Drive URL is configured.'
    }, 400);
  }

  try {
    const result = await extractArticlesAndAchievementsFromPdf(id, pdfBuffer, db);
    return c.json({
      message: `Extraction completed: ${result.articlesInserted} articles mapped and ${result.achievementsInserted} student achievements archived.`,
      stats: result,
    });
  } catch (err: any) {
    return c.json({ error: 'Article extraction failed', message: err.message }, 500);
  }
});

// 8. DIRECT GOOGLE DRIVE INGESTION WITH AUTO-OCR
issuesRouter.post('/ingest-gdrive', requireAuth(), requireRole('super_admin', 'admin', 'faculty_coordinator', 'editor'), async (c) => {
  const user = c.get('user')!;
  const db = getDb();
  try {
    const { gdrive_url, volume, issue_number, title, academic_year, theme, editorial_note, extract_articles } = await c.req.json();
    if (!gdrive_url) {
      return c.json({ error: 'Google Drive URL is required.' }, 400);
    }

    const vol = Number(volume) || 5;
    const iss = Number(issue_number) || 1;
    const acadYear = academic_year || '2026-27';
    const issueTitle = title || `COSMOBIT Vol. ${vol} Issue ${iss}`;
    const volSlug = `vol${vol}_iss${iss}`;

    // Extract file ID
    const fileIdMatch = gdrive_url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || gdrive_url.match(/id=([a-zA-Z0-9_-]+)/);
    const fileId = fileIdMatch ? fileIdMatch[1] : null;

    let pdfBuffer: Buffer | null = null;
    if (fileId) {
      const gdriveStreamUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
      const res = await fetch(gdriveStreamUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      });
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        pdfBuffer = Buffer.from(arrayBuf);
      }
    }

    const localOutputDir = getClientPublicDir('magazines', volSlug);
    fs.mkdirSync(localOutputDir, { recursive: true });

    const pdfFilename = `issue.pdf`;
    const targetPdfPath = path.join(localOutputDir, pdfFilename);
    if (pdfBuffer) {
      fs.writeFileSync(targetPdfPath, pdfBuffer);
    }

    const coverSvg = generateArticleCardSvg(issueTitle, 'Periodical Cover', 'JNNCE CSE');
    fs.writeFileSync(path.join(localOutputDir, 'cover.svg'), coverSvg, 'utf-8');

    const issueId = `iss_${volSlug}`;
    const pdfUrl = `/magazines/${volSlug}/${pdfFilename}`;
    const coverUrl = `/magazines/${volSlug}/cover.svg`;

    db.prepare(`
      INSERT INTO magazine_issues (
        id, volume, issue_number, title, academic_year, theme, editorial_note,
        cover_image_url, pdf_url, gdrive_url, pdf_size_bytes, download_count, status, published_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'published', datetime('now'), ?)
      ON CONFLICT(volume, issue_number) DO UPDATE SET
        title = excluded.title,
        academic_year = excluded.academic_year,
        cover_image_url = excluded.cover_image_url,
        pdf_url = excluded.pdf_url,
        gdrive_url = excluded.gdrive_url,
        pdf_size_bytes = excluded.pdf_size_bytes,
        status = 'published',
        updated_at = datetime('now')
    `).run(
      issueId,
      vol,
      iss,
      issueTitle,
      acadYear,
      theme || 'Technical Scholarship, Student Capstones & Campus Innovations',
      editorial_note || `Official archival edition of ${issueTitle}.`,
      coverUrl,
      pdfUrl,
      gdrive_url,
      pdfBuffer ? pdfBuffer.byteLength : 0,
      user.id
    );

    let extractionStats: any = null;
    if (extract_articles !== false && pdfBuffer) {
      extractionStats = await extractArticlesAndAchievementsFromPdf(issueId, pdfBuffer, db);
    }

    const created = db.prepare('SELECT * FROM magazine_issues WHERE id = ?').get(issueId);
    return c.json({
      message: `Magazine ${issueTitle} successfully ingested and published.`,
      issue: created,
      extraction: extractionStats,
    });
  } catch (err: any) {
    return c.json({ error: 'Ingestion failed', message: err.message }, 500);
  }
});
