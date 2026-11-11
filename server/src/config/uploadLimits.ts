/**
 * COSMOSPHERE Centralized Upload Size Limits & Content Constraints
 * 
 * Defines ideal size limits tailored to each upload type across the platform.
 * Protects zero-cost Cloudflare Worker & D1/R2 storage from memory spikes or excessive bandwidth.
 */

export const UPLOAD_LIMITS = {
  // 1. Departmental Magazine PDF (COSMOBIT)
  // Multi-page glossy periodical (typically 20-60 pages with embedded photos & articles)
  MAGAZINE_PDF: {
    maxBytes: 50 * 1024 * 1024, // 50 MB
    maxMb: 50,
    allowedMimeTypes: ['application/pdf'],
    label: 'Magazine PDF Issue',
    description: 'High-resolution PDF publication for annual or semester COSMOBIT editions.'
  },

  // 2. Student UPI Payment Proof Screenshot
  // Mobile transaction confirmation screenshot from GPay, PhonePe, Paytm, BHIM, etc.
  PAYMENT_PROOF: {
    maxBytes: 5 * 1024 * 1024, // 5 MB (base64 ~6.8 MB)
    maxMb: 5,
    maxBase64Chars: 7 * 1024 * 1024, // ~7 MB string length
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    label: 'Payment Proof Screenshot',
    description: 'Screenshot receipt showing 12-digit UTR and payment confirmation.'
  },

  // 3. Event Posters & Banners
  // High-resolution digital posters and banner graphics for departmental events
  EVENT_POSTER: {
    maxBytes: 10 * 1024 * 1024, // 10 MB
    maxMb: 10,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    label: 'Event Poster & Banner',
    description: 'Promotional display graphics and official circular posters.'
  },

  // 4. Post-Event Retrospective Gallery Photos
  // High-quality photographs from valedictory, prize distributions, and keynote sessions
  EVENT_GALLERY_PHOTO: {
    maxBytes: 10 * 1024 * 1024, // 10 MB per image
    maxMb: 10,
    maxPhotosPerEvent: 30, // Maximum photos per completed event
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    label: 'Event Retrospective Photo',
    description: 'Photographic record of winners, speakers, and audience engagement.'
  },

  // 5. Student Profile Picture / Avatar
  // Headshots for authenticated student profiles
  STUDENT_AVATAR: {
    maxBytes: 2 * 1024 * 1024, // 2 MB
    maxMb: 2,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    label: 'Student Profile Avatar',
    description: 'Personal headshot or profile portrait.'
  },

  // 6. Bulk Roster Spreadsheet (CSV / TSV / Excel .xlsx / .xls)
  // Section or departmental rosters (typically 60-1,000 students or faculty members per batch)
  BULK_ROSTER: {
    maxBytes: 10 * 1024 * 1024, // 10 MB (~50,000+ rows)
    maxMb: 10,
    maxStudentsPerBatch: 5000,
    maxFacultyPerBatch: 1000,
    allowedMimeTypes: [
      'text/csv',
      'text/plain',
      'text/tab-separated-values',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ],
    label: 'Roster Spreadsheet (.xlsx / .csv)',
    description: 'Section-wise or departmental roster manifest exported from Excel or CSV.'
  },

  // 7. Verifiable Certificates & General Documents
  // Certificate templates or proof documents
  DOCUMENT_PROOF: {
    maxBytes: 5 * 1024 * 1024, // 5 MB
    maxMb: 5,
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'],
    label: 'Document Artifact',
    description: 'Certificate template or verifiable archival document.'
  }
} as const;

export type UploadKind = keyof typeof UPLOAD_LIMITS;

/**
 * Format bytes into human readable format (e.g. 5 MB, 500 KB)
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

/**
 * Validate upload size against constraints
 */
export function validateUploadSize(bytes: number, kind: UploadKind): { valid: boolean; error?: string } {
  const limit = UPLOAD_LIMITS[kind];
  if (!limit) return { valid: true };

  if (bytes > limit.maxBytes) {
    return {
      valid: false,
      error: `${limit.label} size (${formatBytes(bytes)}) exceeds the maximum allowed limit of ${formatBytes(limit.maxBytes)}. Please compress or select a smaller file.`
    };
  }

  return { valid: true };
}
