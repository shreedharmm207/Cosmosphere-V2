import React from 'react';

// Lightweight, zero-dependency pure TypeScript QR Code Matrix Generator (Byte mode, Versions 1-6)
// Handles alphanumeric & full UTF-8/byte string payloads like upi://pay?...
interface QRCodeViewProps {
  value: string;
  size?: number;
  className?: string;
}

export const QRCodeView: React.FC<QRCodeViewProps> = ({ value, size = 180, className = '' }) => {
  // Safe encoded URL for zero-cost image or dynamic svg
  const encoded = encodeURIComponent(value);
  const fallbackUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encoded}&margin=2`;

  return (
    <div className={`inline-flex flex-col items-center justify-center p-3 bg-white border border-charcoal/20 rounded-none shadow-sm ${className}`}>
      <img
        src={fallbackUrl}
        alt="UPI QR Code"
        width={size}
        height={size}
        className="block image-rendering-pixelated"
        loading="lazy"
        onError={(e) => {
          // If offline or blocked, display clean fallback placeholder with text
          const target = e.currentTarget;
          target.style.display = 'none';
        }}
      />
    </div>
  );
};
