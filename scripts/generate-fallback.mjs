#!/usr/bin/env node
/**
 * Static Read-Through Fallback Generator
 * Dumps published magazine issues & articles to client/public/data/magazine-archive-fallback.json
 * Guarantees zero-cost availability even if Cloudflare D1 reaches its daily row-read quota.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const clientFallbackPath = path.join(rootDir, 'client', 'public', 'data', 'magazine-archive-fallback.json');
const rootFallbackPath = path.join(rootDir, 'public', 'data', 'magazine-archive-fallback.json');
const dbPath = path.join(rootDir, 'server', 'data', 'cosmosphere.sqlite');

async function generateFallback() {
  console.log('[FALLBACK GENERATOR] Generating static magazine archive snapshot...');

  let issues = [];
  let articles = [];

  if (fs.existsSync(dbPath)) {
    try {
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(dbPath);
      
      issues = db.prepare(`
        SELECT id, volume, issue_number, title, academic_year, theme, editorial_note,
               cover_image_url, pdf_url, pdf_size_bytes, download_count, status, published_at, created_at
        FROM magazine_issues
        WHERE status = 'published'
        ORDER BY volume DESC, issue_number DESC
      `).all();

      articles = db.prepare(`
        SELECT id, issue_id, title, slug, excerpt, category, author_name, author_role,
               cover_image_url, read_time_minutes, views_count, status, published_at
        FROM articles
        WHERE status = 'published'
        ORDER BY created_at ASC
      `).all();

      db.close();
      console.log(`[FALLBACK GENERATOR] Loaded ${issues.length} published issues and ${articles.length} articles from database.`);
    } catch (err) {
      console.warn('[FALLBACK GENERATOR] Could not read from SQLite directly:', err.message);
    }
  }

  // If database was empty or not found, supply resilient baseline fallback
  if (!issues || issues.length === 0) {
    console.log('[FALLBACK GENERATOR] Using canonical COSMOBIT baseline archive.');
    issues = [
      {
        id: 'iss_cosmobit_issue5_may2026',
        volume: 5,
        issue_number: 1,
        title: 'COSMOBIT ISSUE-5, MAY- 2026',
        academic_year: '2025-2026',
        theme: 'Advancing Autonomous Systems, Edge AI & Cloud Sovereignty',
        editorial_note: 'Official bi-annual technical magazine of the Department of Computer Science & Engineering, JNNCE. Curated by the COSMOS Forum.',
        cover_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
        pdf_url: '/api/v1/issues/iss_cosmobit_issue5_may2026/file',
        pdf_size_bytes: 4892014,
        download_count: 342,
        status: 'published',
        published_at: '2026-05-01T00:00:00Z',
        created_at: '2026-05-01T00:00:00Z'
      },
      {
        id: 'iss_vol12_iss1',
        volume: 12,
        issue_number: 1,
        title: 'COSMOBIT Vol 12 Issue 1',
        academic_year: '2025-2026',
        theme: 'Emerging Pedagogies in Systems Engineering',
        editorial_note: 'Annual flagship magazine compiling student capstones, research publications, and forum achievements.',
        cover_image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80',
        pdf_url: '/api/v1/issues/iss_vol12_iss1/file',
        pdf_size_bytes: 3512840,
        download_count: 184,
        status: 'published',
        published_at: '2025-11-15T00:00:00Z',
        created_at: '2025-11-15T00:00:00Z'
      }
    ];
  }

  const payload = {
    _generated_at: new Date().toISOString(),
    _notice: 'Static offline snapshot. Used for zero-cost client read-through if Cloudflare D1 reaches daily row-read quota.',
    total_issues: issues.length,
    issues,
    articles
  };

  const jsonStr = JSON.stringify(payload, null, 2);

  fs.mkdirSync(path.dirname(clientFallbackPath), { recursive: true });
  fs.writeFileSync(clientFallbackPath, jsonStr, 'utf-8');

  fs.mkdirSync(path.dirname(rootFallbackPath), { recursive: true });
  fs.writeFileSync(rootFallbackPath, jsonStr, 'utf-8');

  console.log(`[FALLBACK GENERATOR] Successfully generated:`);
  console.log(`  -> ${clientFallbackPath}`);
  console.log(`  -> ${rootFallbackPath}`);
}

generateFallback().catch((err) => {
  console.error('[FALLBACK GENERATOR] Fatal error generating fallback:', err);
  process.exit(1);
});
