/**
 * Client-Side Image Compressor for COSMOSPHERE
 * Compresses smartphone photos, receipts, and gallery media down to ~50KB-100KB WebP
 * before network transmission, saving 95%+ bandwidth and storage space.
 */

export interface CompressionOptions {
  maxDimension?: number; // e.g. 1280 for gallery, 800 for receipts/avatars
  quality?: number;      // 0.1 to 1.0 (default 0.75)
  format?: 'image/webp' | 'image/jpeg';
}

export async function compressImageFile(
  file: File,
  options: CompressionOptions = {}
): Promise<{ dataUrl: string; originalSize: number; compressedSize: number; compressionRatio: string }> {
  const maxDimension = options.maxDimension || 1280;
  const quality = options.quality ?? 0.75;
  const format = options.format || 'image/webp';

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image element'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Downscale while preserving aspect ratio
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }

        // Draw and compress
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP first, fallback to JPEG if browser doesn't support WebP export
        let dataUrl = canvas.toDataURL(format, quality);
        if (!dataUrl.startsWith(`data:${format}`)) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        const originalSize = file.size;
        // Approximate bytes from Base64 length
        const base64Length = dataUrl.split(',')[1]?.length || 0;
        const compressedSize = Math.round((base64Length * 3) / 4);

        const ratio = ((1 - compressedSize / originalSize) * 100).toFixed(1) + '%';

        resolve({
          dataUrl,
          originalSize,
          compressedSize,
          compressionRatio: ratio,
        });
      };

      img.src = e.target?.result as string;
    };

    reader.readAsDataURL(file);
  });
}
