#!/usr/bin/env node
/**
 * COSMOSPHERE - Autonomous Google Drive Direct Ingestion Engine
 * Streams magazine PDFs from Google Drive directly to Cloudflare R2 / Local Archive with zero local disk buffering.
 * Supports public Google Drive folders (zero credentials required) and Service Account credentials.
 * Extracts deterministic metadata, table of contents, and page text indexes via pdfjs-dist.
 * Updates D1/SQLite relational records and regenerates static fallback snapshot.
 *
 * Usage:
 *   node scripts/sync-google-drive.mjs [--dry-run] [--folder <FOLDER_ID_OR_URL>] [--local-file <PATH>]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const dbPath = path.join(rootDir, 'server', 'data', 'cosmosphere.sqlite');

// CLI Arguments
const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const isForce = args.includes('--force');

function getArgValue(flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

const customFolderInput = getArgValue('--folder');
const localFilePath = getArgValue('--local-file');

// Helper to extract clean Google Drive folder ID from full URLs or raw IDs
export function extractGoogleDriveFolderId(input) {
  if (!input) return null;
  const trimmed = String(input).trim();
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return trimmed.split('?')[0].split('#')[0];
}

// Environment Configuration
const rawFolderId = customFolderInput || process.env.GDRIVE_FOLDER_ID;
const GDRIVE_FOLDER_ID = extractGoogleDriveFolderId(rawFolderId);
const GDRIVE_SERVICE_ACCOUNT_KEY = process.env.GDRIVE_SERVICE_ACCOUNT_KEY;
const GDRIVE_API_KEY = process.env.GDRIVE_API_KEY;

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'cosmosphere-magazines';
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || (R2_ACCOUNT_ID ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_NAME}` : '/api/v1/issues');

/**
 * 1. DETERMINISTIC FILENAME PARSER
 * Strips duplicates/copies and parses volume, issue, year, and month
 */
export function parseMagazineFilename(filename) {
  let clean = path.basename(filename, path.extname(filename));

  // Strip "Copy of", "Copy (1) of" prefixes
  clean = clean.replace(/^(?:copy(?:\s+\(\d+\))?\s+of\s+)+/i, '').trim();

  let volume = 5; // Default volume for current edition cycle
  let issueNumber = 1;
  let academicYear = '2025-2026';
  let title = 'COSMOBIT Magazine';
  let theme = 'Technical Scholarship, Student Capstones & Campus Innovations';

  const monthMap = {
    JAN: 'January',
    FEB: 'February',
    MAR: 'March',
    APR: 'April',
    MAY: 'May',
    JUN: 'June',
    JUL: 'July',
    AUG: 'August',
    SEP: 'September',
    OCT: 'October',
    NOV: 'November',
    DEC: 'December'
  };

  // Pattern 1: Format like 2026_01_JAN_COSMOBIT or 2026_05_MAY_COSMOBIT
  const structuredMatch = clean.match(/^(\d{4})_(\d{1,2})_([A-Za-z]{3})_COSMOBIT/i);
  if (structuredMatch) {
    const yr = parseInt(structuredMatch[1], 10);
    const iss = parseInt(structuredMatch[2], 10);
    const mon = structuredMatch[3].toUpperCase();
    const monthFull = monthMap[mon] || mon;

    academicYear = `${yr - 1}-${yr}`;
    issueNumber = iss;
    volume = 5;
    title = `COSMOBIT Issue ${iss} (${monthFull} ${yr})`;
    const volumeSlug = `vol${volume}_iss${issueNumber}_${mon.toLowerCase()}${yr}`;

    return {
      volume,
      issueNumber,
      academicYear,
      title,
      theme,
      volumeSlug,
    };
  }

  // Pattern 2: Standard Volume and Issue (e.g. COSMOBIT_Vol_14_Issue_1_2025)
  const volMatch = clean.match(/vol(?:ume)?[-_\s]*(\d+)/i);
  if (volMatch) {
    volume = parseInt(volMatch[1], 10);
  }

  const issMatch = clean.match(/iss(?:ue)?[-_\s]*(\d+)/i);
  if (issMatch) {
    issueNumber = parseInt(issMatch[1], 10);
  }

  // Check 4-digit Years
  const yearRangeMatch = clean.match(/(\d{4})[-_](\d{4})/);
  if (yearRangeMatch) {
    academicYear = `${yearRangeMatch[1]}-${yearRangeMatch[2]}`;
  } else {
    const singleYearMatch = clean.match(/20\d{2}/);
    if (singleYearMatch) {
      const yr = parseInt(singleYearMatch[0], 10);
      academicYear = `${yr - 1}-${yr}`;
    }
  }

  const monthMatch = clean.match(/(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)/i);
  const monthStr = monthMatch ? monthMatch[0].toUpperCase() : '';

  if (clean.toUpperCase().includes('COSMOBIT')) {
    if (volMatch && issMatch) {
      title = `COSMOBIT Vol. ${volume} Issue ${issueNumber} (${academicYear})`;
    } else if (volMatch) {
      title = `COSMOBIT Volume ${volume} (${academicYear})`;
    } else if (issMatch) {
      title = `COSMOBIT Issue ${issueNumber}${monthStr ? ' - ' + monthStr : ''} (${academicYear})`;
    } else {
      title = `COSMOBIT Edition ${clean.replace(/_/g, ' ')}`;
    }
  } else {
    title = clean.replace(/_/g, ' ');
  }

  const volumeSlug = `vol${volume}_iss${issueNumber}_${academicYear.replace(/[^0-9]/g, '')}`;

  return {
    volume,
    issueNumber,
    academicYear,
    title,
    theme,
    volumeSlug,
  };
}

/**
 * 2. GOOGLE SERVICE ACCOUNT AUTHENTICATION
 */
async function getGoogleAuthToken(serviceAccountKey) {
  let sa = serviceAccountKey;
  if (typeof sa === 'string') {
    if (fs.existsSync(sa)) {
      sa = JSON.parse(fs.readFileSync(sa, 'utf-8'));
    } else {
      sa = JSON.parse(sa);
    }
  }

  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 3600;

  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    exp,
    iat,
  };

  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const signatureInput = `${b64(header)}.${b64(claim)}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signatureInput);
  const signature = signer.sign(sa.private_key, 'base64url');
  const assertion = `${signatureInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth2 Token Exchange failed: ${errText}`);
  }

  const tokenData = await tokenRes.json();
  return tokenData.access_token;
}

/**
 * 3. PUBLIC GOOGLE DRIVE FOLDER SCRAPER (ZERO CREDENTIALS REQUIRED)
 * Parses files directly from Google Drive's public web view
 */
async function discoverPublicDriveFiles(folderId) {
  console.log(`[DISCOVERY] Accessing Google Drive public folder view: ${folderId}`);
  const url = `https://drive.google.com/embeddedfolderview?id=${folderId}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to access Google Drive public folder (HTTP ${res.status}): ${res.statusText}`);
  }

  const html = await res.text();
  const pdfFiles = [];

  // Match each flip-entry block
  const entryRegex = /id=["']entry-([a-zA-Z0-9_-]+)["'][^>]*>[\s\S]*?<div class=["']flip-entry-title["']>([^<]+)<\/div>/gi;
  let match;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    let name = match[2].trim();
    if (name.toLowerCase().endsWith('.pdf') || name.toUpperCase().includes('COSMOBIT')) {
      pdfFiles.push({
        id,
        name,
        size: 0,
        md5Checksum: '',
        downloadUrl: `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`,
      });
    }
  }

  return pdfFiles;
}

/**
 * 4. GOOGLE DRIVE DISCOVERY ROUTER
 * Routes to official API if authenticated, or seamlessly falls back to public folder scraper
 */
async function discoverDriveFiles(folderId, authToken) {
  if (!authToken && !GDRIVE_API_KEY) {
    return await discoverPublicDriveFiles(folderId);
  }

  try {
    const pdfFiles = [];
    let query = `'${folderId}' in parents and trashed = false`;
    let url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=nextPageToken,files(id,name,mimeType,size,md5Checksum,createdTime)&pageSize=100`;
    if (GDRIVE_API_KEY && !authToken) {
      url += `&key=${GDRIVE_API_KEY}`;
    }

    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
    let pageToken = null;

    do {
      const reqUrl = pageToken ? `${url}&pageToken=${pageToken}` : url;
      const res = await fetch(reqUrl, { headers });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(err);
      }

      const data = await res.json();
      const files = data.files || [];

      for (const f of files) {
        if (f.mimeType === 'application/vnd.google-apps.folder') {
          const subFiles = await discoverDriveFiles(f.id, authToken);
          pdfFiles.push(...subFiles);
        } else if (f.mimeType === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
          pdfFiles.push({
            id: f.id,
            name: f.name,
            size: parseInt(f.size || '0', 10),
            md5Checksum: f.md5Checksum || '',
            createdTime: f.createdTime,
            downloadUrl: `https://drive.usercontent.google.com/download?id=${f.id}&export=download&confirm=t`,
          });
        }
      }

      pageToken = data.nextPageToken;
    } while (pageToken);

    return pdfFiles;
  } catch (apiErr) {
    console.warn(`[DISCOVERY] Official API returned restricted response. Falling back to public web interface...`);
    return await discoverPublicDriveFiles(folderId);
  }
}

/**
 * 5. CLOUDFLARE R2 CLIENT INITIALIZATION
 */
function getR2Client() {
  if (!R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    return null;
  }

  const endpoint = process.env.R2_ENDPOINT || (R2_ACCOUNT_ID ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  if (!endpoint) return null;

  return new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

/**
 * 6. DETERMINISTIC TEXT & SEARCH INDEX EXTRACTION (pdfjs-dist)
 */
async function extractPdfTextAndTOC(pdfBuffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const uint8 = new Uint8Array(pdfBuffer);
  const doc = await pdfjs.getDocument({ data: uint8 }).promise;

  const totalPages = doc.numPages;
  const pages = [];
  const detectedHeadings = [];

  for (let p = 1; p <= totalPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();

    pages.push({
      page: p,
      textLength: text.length,
      snippet: text.substring(0, 300),
      text,
    });

    if (p <= 5) {
      if (text.match(/table of contents|contents|index/i)) {
        detectedHeadings.push({ page: p, title: 'Table of Contents' });
      }
      if (text.match(/editorial|editor'?s desk|from the hod/i)) {
        detectedHeadings.push({ page: p, title: 'Editorial Address' });
      }
      if (text.match(/faculty coordinators|advisory committee/i)) {
        detectedHeadings.push({ page: p, title: 'Department Advisory' });
      }
    }
  }

  return {
    totalPages,
    pages,
    detectedHeadings,
  };
}

/**
 * 7. GENERATE DETERMINISTIC SVG COVER POSTER
 */
function generateCoverPosterSvg(metadata) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1100" width="800" height="1100">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1C231F"/>
        <stop offset="100%" stop-color="#0E1210"/>
      </linearGradient>
      <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#8FA895"/>
        <stop offset="100%" stop-color="#B2C2B6"/>
      </linearGradient>
    </defs>
    <rect width="800" height="1100" fill="url(#bg)"/>
    <rect x="40" y="40" width="720" height="1020" fill="none" stroke="#8FA895" stroke-width="1.5" stroke-opacity="0.4"/>
    <text x="70" y="100" font-family="'Plus Jakarta Sans', sans-serif" font-size="14" font-weight="700" fill="#8FA895" letter-spacing="4">JAWAHARLAL NEHRU NATIONAL COLLEGE OF ENGINEERING</text>
    <text x="70" y="125" font-family="'Plus Jakarta Sans', sans-serif" font-size="12" fill="#E6E3DC" opacity="0.7" letter-spacing="2">DEPARTMENT OF COMPUTER SCIENCE &amp; ENGINEERING</text>
    <line x1="70" y1="150" x2="730" y2="150" stroke="#8FA895" stroke-width="1" opacity="0.3"/>
    
    <text x="70" y="270" font-family="'Playfair Display', serif" font-size="78" font-weight="900" fill="#F5F2EB" letter-spacing="-1">COSMOBIT</text>
    <text x="70" y="320" font-family="'Plus Jakarta Sans', sans-serif" font-size="20" font-weight="600" fill="url(#gold)" letter-spacing="3">ANNUAL DEPARTMENTAL PERIODICAL</text>
    
    <rect x="70" y="380" width="660" height="420" fill="#141816" stroke="#8FA895" stroke-width="1" stroke-opacity="0.2"/>
    <circle cx="400" cy="590" r="140" fill="none" stroke="#8FA895" stroke-width="1" stroke-dasharray="4 4" opacity="0.4"/>
    <circle cx="400" cy="590" r="90" fill="none" stroke="#8FA895" stroke-width="1.5" opacity="0.6"/>
    <text x="400" y="598" font-family="'Playfair Display', serif" font-size="28" font-weight="700" fill="#F5F2EB" text-anchor="middle">VOL. ${metadata.volume} • ISSUE ${metadata.issueNumber}</text>
    
    <text x="70" y="860" font-family="'Playfair Display', serif" font-size="24" font-weight="700" fill="#F5F2EB">${metadata.title}</text>
    <text x="70" y="895" font-family="'Plus Jakarta Sans', sans-serif" font-size="15" fill="#E6E3DC" opacity="0.8">Academic Session: ${metadata.academicYear}</text>
    
    <line x1="70" y1="960" x2="730" y2="960" stroke="#8FA895" stroke-width="1" opacity="0.3"/>
    <text x="70" y="1000" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" fill="#8FA895" letter-spacing="2">COSMOS FORUM • CERTIFIED ARCHIVAL RECORD</text>
    <text x="730" y="1000" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" fill="#E6E3DC" opacity="0.6" text-anchor="end">AUTONOMOUS PRESERVATION</text>
  </svg>`;
}

/**
 * 8. MAIN INGESTION PIPELINE
 */
async function run() {
  console.log('========================================================================');
  console.log('  COSMOSPHERE: Zero-Cost Google Drive to Cloudflare R2 Ingestion Engine ');
  console.log('========================================================================');
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (Inspection only)' : 'LIVE SYNC'}`);
  console.log(`Database: ${dbPath}`);

  let pdfItems = [];

  // Local File Ingestion Mode
  if (localFilePath) {
    console.log(`[INGEST] Direct Local File provided: ${localFilePath}`);
    if (!fs.existsSync(localFilePath)) {
      throw new Error(`File does not exist: ${localFilePath}`);
    }
    const stat = fs.statSync(localFilePath);
    const buf = fs.readFileSync(localFilePath);
    const hash = crypto.createHash('md5').update(buf).digest('hex');
    pdfItems.push({
      id: 'local_' + Date.now(),
      name: path.basename(localFilePath),
      size: stat.size,
      md5Checksum: hash,
      localBuffer: buf,
    });
  } else if (GDRIVE_FOLDER_ID) {
    console.log(`[DISCOVERY] Resolved Google Drive Folder ID: ${GDRIVE_FOLDER_ID}`);
    let authToken = null;
    if (GDRIVE_SERVICE_ACCOUNT_KEY) {
      console.log('[AUTH] Authenticating using Google Service Account credentials...');
      authToken = await getGoogleAuthToken(GDRIVE_SERVICE_ACCOUNT_KEY);
      console.log('[AUTH] Authenticated successfully.');
    } else {
      console.log('[AUTH] Operating in Zero-Credentials Public Discovery Mode.');
    }

    pdfItems = await discoverDriveFiles(GDRIVE_FOLDER_ID, authToken);
    console.log(`[DISCOVERY] Found ${pdfItems.length} candidate PDF file(s) in Google Drive folder.`);
  } else {
    console.log('[INFO] No Google Drive folder ID or --local-file provided.');
    return;
  }

  if (pdfItems.length === 0) {
    console.log('[WARN] No PDF files discovered to ingest.');
    return;
  }

  const r2 = getR2Client();
  if (r2) {
    console.log(`[R2] Connected to Cloudflare R2 bucket: ${R2_BUCKET_NAME}`);
  } else {
    console.log('[R2] Cloudflare R2 credentials not supplied. Storing in local zero-cost public mirror.');
  }

  const MAX_MAGAZINE_PDF_BYTES = 50 * 1024 * 1024; // 50 MB maximum ideal limit

  // Process Each Magazine PDF
  for (const item of pdfItems) {
    console.log('\n------------------------------------------------------------------------');
    console.log(`Processing: ${item.name}`);

    const metadata = parseMagazineFilename(item.name);
    console.log(`Extracted Metadata:`);
    console.log(`  - Title:         ${metadata.title}`);
    console.log(`  - Volume:        ${metadata.volume}`);
    console.log(`  - Issue:         ${metadata.issueNumber}`);
    console.log(`  - Academic Year: ${metadata.academicYear}`);
    console.log(`  - Target Slug:   ${metadata.volumeSlug}`);

    const r2PdfKey = `magazines/${metadata.volumeSlug}/${item.name}`;
    const r2CoverKey = `magazines/${metadata.volumeSlug}/cover.svg`;

    if (isDryRun) {
      console.log(`[DRY-RUN] Target R2 PDF: ${r2PdfKey}`);
      console.log(`[DRY-RUN] Target R2 Cover: ${r2CoverKey}`);
      console.log(`[DRY-RUN] Target Issue ID: iss_${metadata.volumeSlug}`);
      continue;
    }

    // 1. Fetch PDF Data
    let pdfBuffer = item.localBuffer;
    if (!pdfBuffer && item.downloadUrl) {
      console.log(`[STREAM] Streaming directly from Google Drive (${item.id})...`);
      const res = await fetch(item.downloadUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        redirect: 'follow',
      });
      if (!res.ok) {
        console.error(`[ERROR] Failed to stream file ${item.id} (HTTP ${res.status}): ${res.statusText}`);
        continue;
      }
      const arrayBuf = await res.arrayBuffer();
      pdfBuffer = Buffer.from(arrayBuf);
      item.size = pdfBuffer.byteLength;
      item.md5Checksum = crypto.createHash('md5').update(pdfBuffer).digest('hex');
    }

    if (!pdfBuffer || pdfBuffer.byteLength === 0) {
      console.warn(`[WARN] Empty payload received for ${item.name}. Skipping.`);
      continue;
    }

    console.log(`Downloaded Size: ${(pdfBuffer.byteLength / (1024 * 1024)).toFixed(2)} MB`);
    if (pdfBuffer.byteLength > MAX_MAGAZINE_PDF_BYTES) {
      console.warn(`[WARN] Skipping ${item.name}: File size (${(pdfBuffer.byteLength / (1024 * 1024)).toFixed(2)} MB) exceeds 50 MB limit.`);
      continue;
    }

    // 2. Upload to Cloudflare R2 or Local Public Directory
    if (r2) {
      let alreadyExists = false;
      if (!isForce) {
        try {
          await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: r2PdfKey }));
          alreadyExists = true;
          console.log(`[R2] Object already exists in R2 (${r2PdfKey}). Skipping upload.`);
        } catch (e) {
          alreadyExists = false;
        }
      }

      if (!alreadyExists || isForce) {
        console.log(`[R2] Streaming binary PDF to R2: ${r2PdfKey}...`);
        await r2.send(
          new PutObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: r2PdfKey,
            Body: pdfBuffer,
            ContentType: 'application/pdf',
            Metadata: {
              md5: item.md5Checksum,
              volume: String(metadata.volume),
              issue: String(metadata.issueNumber),
            },
          })
        );
        console.log(`[R2] PDF successfully uploaded.`);

        const coverSvg = generateCoverPosterSvg(metadata);
        await r2.send(
          new PutObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: r2CoverKey,
            Body: Buffer.from(coverSvg, 'utf-8'),
            ContentType: 'image/svg+xml',
          })
        );
        console.log(`[R2] Cover poster uploaded.`);
      }
    } else {
      const localOutputDir = path.join(rootDir, 'client', 'public', 'magazines', metadata.volumeSlug);
      fs.mkdirSync(localOutputDir, { recursive: true });
      fs.writeFileSync(path.join(localOutputDir, item.name), pdfBuffer);
      fs.writeFileSync(path.join(localOutputDir, 'cover.svg'), generateCoverPosterSvg(metadata), 'utf-8');
      console.log(`[LOCAL] Saved to: ${localOutputDir}`);
    }

    // 3. Extract Text & Search Indexes via pdfjs-dist
    console.log(`[PDFJS] Extracting page-by-page text and TOC index...`);
    try {
      const extraction = await extractPdfTextAndTOC(pdfBuffer);
      console.log(`[PDFJS] Extracted ${extraction.totalPages} pages. Headings detected: ${extraction.detectedHeadings.length}`);

      // 4. Update Relational Database (SQLite / D1)
      if (fs.existsSync(dbPath)) {
        console.log(`[DB] Upserting records into relational database...`);
        const { DatabaseSync } = await import('node:sqlite');
        const db = new DatabaseSync(dbPath);

        const issueId = `iss_${metadata.volumeSlug}`;
        const pdfUrl = r2 ? `${R2_PUBLIC_URL}/${r2PdfKey}` : `/magazines/${metadata.volumeSlug}/${item.name}`;
        const coverUrl = r2 ? `${R2_PUBLIC_URL}/${r2CoverKey}` : `/magazines/${metadata.volumeSlug}/cover.svg`;

        db.prepare(`
          INSERT INTO magazine_issues (
            id, volume, issue_number, title, academic_year, theme, editorial_note,
            cover_image_url, pdf_url, pdf_size_bytes, download_count, status, published_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'published', datetime('now'))
          ON CONFLICT(volume, issue_number) DO UPDATE SET
            title = excluded.title,
            academic_year = excluded.academic_year,
            cover_image_url = excluded.cover_image_url,
            pdf_url = excluded.pdf_url,
            pdf_size_bytes = excluded.pdf_size_bytes,
            status = 'published',
            updated_at = datetime('now');
        `).run(
          issueId,
          metadata.volume,
          metadata.issueNumber,
          metadata.title,
          metadata.academicYear,
          metadata.theme,
          `Official archival record of ${metadata.title}, preserved autonomously via COSMOSPHERE Google Drive synchronization.`,
          coverUrl,
          pdfUrl,
          item.size
        );

        const docId = `doc_cosmobit_${metadata.volumeSlug}_index`;
        const searchIndexPayload = JSON.stringify({
          issueId,
          volume: metadata.volume,
          issueNumber: metadata.issueNumber,
          totalPages: extraction.totalPages,
          headings: extraction.detectedHeadings,
          pages: extraction.pages.map((p) => ({ page: p.page, text: p.text })),
        });

        db.prepare(`
          INSERT INTO documents (id, user_id, filename, file_path, mime_type, size_bytes)
          VALUES (?, NULL, ?, ?, 'application/json', ?)
          ON CONFLICT(id) DO UPDATE SET
            file_path = excluded.file_path,
            size_bytes = excluded.size_bytes;
        `).run(
          docId,
          `cosmobit_${metadata.volumeSlug}_search_index.json`,
          searchIndexPayload,
          Buffer.byteLength(searchIndexPayload, 'utf-8')
        );

        db.close();
        console.log(`[DB] Successfully upserted issue ${issueId} and document search index.`);
      }
    } catch (pdfErr) {
      console.error(`[PDFJS ERROR] Could not extract text from ${item.name}:`, pdfErr.message);
    }
  }

  // 5. Regenerate Static Read-Through Fallback
  if (!isDryRun) {
    console.log('\n[FALLBACK] Triggering static snapshot regeneration...');
    try {
      const { execSync } = await import('node:child_process');
      execSync('node scripts/generate-fallback.mjs', { cwd: rootDir, stdio: 'inherit' });
    } catch (e) {
      console.error('[FALLBACK ERROR]', e.message);
    }
  }

  console.log('\n========================================================================');
  console.log('  COSMOSPHERE Ingestion Pipeline Completed Successfully!               ');
  console.log('========================================================================');
}

run().catch((err) => {
  console.error('\n[FATAL ERROR] Ingestion engine aborted:', err);
  process.exit(1);
});
