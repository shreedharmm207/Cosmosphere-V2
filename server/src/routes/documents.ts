import { Hono } from 'hono';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../db/connection.js';

export const documentsRouter = new Hono();

// GET DOCUMENT FILE STREAM
documentsRouter.get('/:id/file', async (c) => {
  const id = c.req.param('id');
  const db = getDb();

  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as any;
  if (!doc) {
    return c.json({ error: 'Document not found' }, 404);
  }

  try {
    // 1. If file_path is a data URL (e.g. data:image/png;base64,...)
    if (doc.file_path && doc.file_path.startsWith('data:')) {
      const matches = doc.file_path.match(/^data:([^;]+);base64,(.+)$/);
      if (matches) {
        const mime = matches[1];
        const buffer = Buffer.from(matches[2], 'base64');
        c.header('Content-Type', mime);
        c.header('Content-Disposition', `inline; filename="${doc.filename || 'proof.png'}"`);
        c.header('Cache-Control', 'public, max-age=86400');
        return c.body(buffer, 200, { 'Content-Type': mime });
      }
    }

    // 2. If file_path is on disk
    if (doc.file_path && fs.existsSync(doc.file_path)) {
      const buffer = fs.readFileSync(doc.file_path);
      const mime = doc.mime_type || 'image/png';
      c.header('Content-Type', mime);
      c.header('Content-Disposition', `inline; filename="${doc.filename || 'proof.png'}"`);
      c.header('Cache-Control', 'public, max-age=86400');
      return c.body(buffer, 200, { 'Content-Type': mime });
    }

    // 3. Fallback: transparent 1x1 PNG or mock image
    const fallbackBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const fallbackBuffer = Buffer.from(fallbackBase64, 'base64');
    c.header('Content-Type', 'image/png');
    c.header('Content-Disposition', `inline; filename="${doc.filename || 'proof.png'}"`);
    return c.body(fallbackBuffer, 200, { 'Content-Type': 'image/png' });
  } catch (err: any) {
    return c.json({ error: 'Failed to read document', message: err.message }, 500);
  }
});

// GET DOCUMENT METADATA
documentsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const db = getDb();

  const doc = db.prepare('SELECT id, user_id, filename, mime_type, size_bytes, created_at FROM documents WHERE id = ?').get(id);
  if (!doc) {
    return c.json({ error: 'Document not found' }, 404);
  }

  return c.json({ document: doc });
});
