import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/80 dark:bg-black/85 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative w-full ${maxWidth} bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 shadow-none overflow-hidden flex flex-col max-h-[90vh]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editorial Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b editorial-rule bg-canvas-subtle dark:bg-obsidian-subtle">
          <h3 className="font-serif text-lg sm:text-xl font-bold text-charcoal dark:text-cream tracking-tight">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream hover:bg-charcoal/10 dark:hover:bg-cream/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto space-y-4 text-charcoal dark:text-cream font-sans">
          {children}
        </div>
      </div>
    </div>
  );
};
