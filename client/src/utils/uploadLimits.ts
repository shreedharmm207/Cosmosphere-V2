/**
 * COSMOSPHERE Client-Side Upload Constraints & Helpers
 */

export const UPLOAD_LIMITS = {
  MAGAZINE_PDF: {
    maxBytes: 50 * 1024 * 1024,
    maxMb: 50,
    accept: '.pdf,application/pdf',
    label: 'Magazine PDF',
    description: 'Up to 50 MB'
  },
  PAYMENT_PROOF: {
    maxBytes: 5 * 1024 * 1024,
    maxMb: 5,
    accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
    label: 'Payment Screenshot',
    description: 'PNG, JPG, or WebP up to 5 MB'
  },
  EVENT_POSTER: {
    maxBytes: 10 * 1024 * 1024,
    maxMb: 10,
    accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
    label: 'Event Poster / Banner',
    description: 'Up to 10 MB'
  },
  EVENT_GALLERY_PHOTO: {
    maxBytes: 10 * 1024 * 1024,
    maxMb: 10,
    maxPhotosPerEvent: 30,
    accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
    label: 'Gallery Photo',
    description: 'Up to 10 MB per photo (max 30 photos)'
  },
  STUDENT_AVATAR: {
    maxBytes: 2 * 1024 * 1024,
    maxMb: 2,
    accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
    label: 'Avatar Picture',
    description: 'Up to 2 MB'
  },
  BULK_ROSTER: {
    maxBytes: 10 * 1024 * 1024,
    maxMb: 10,
    maxStudentsPerBatch: 5000,
    maxFacultyPerBatch: 1000,
    accept: '.xlsx,.xls,.csv,.txt,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain',
    label: 'Roster Spreadsheet',
    description: 'Excel (.xlsx/.xls) or CSV up to 10 MB'
  },
  DOCUMENT_PROOF: {
    maxBytes: 5 * 1024 * 1024,
    maxMb: 5,
    accept: '.pdf,image/png,image/jpeg',
    label: 'Document Artifact',
    description: 'Up to 5 MB'
  }
} as const;

export type UploadKind = keyof typeof UPLOAD_LIMITS;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

export function validateFileSize(file: File | { size: number }, kind: UploadKind): { valid: boolean; error?: string } {
  const limit = UPLOAD_LIMITS[kind];
  if (!limit) return { valid: true };

  if (file.size > limit.maxBytes) {
    return {
      valid: false,
      error: `${limit.label} size (${formatBytes(file.size)}) exceeds the maximum allowed limit of ${formatBytes(limit.maxBytes)}. Please compress or choose a smaller file.`
    };
  }

  return { valid: true };
}
