import React, { useState } from 'react';
import { EventGalleryItem, CosmosEvent } from '../../types';
import { Trophy, Award, Camera, Sparkles, ExternalLink, Quote, ZoomIn } from 'lucide-react';
import { EventGlimpseModal } from './EventGlimpseModal';

interface EventGalleryShowcaseProps {
  event: CosmosEvent;
  galleryItems?: EventGalleryItem[];
  reportContent?: string;
  className?: string;
  onOpenGlimpse?: () => void;
}

export const EventGalleryShowcase: React.FC<EventGalleryShowcaseProps> = ({
  event,
  galleryItems = [],
  reportContent,
  className = '',
  onOpenGlimpse,
}) => {
  const [selectedPhoto, setSelectedPhoto] = useState<EventGalleryItem | null>(null);
  const [isGlimpseModalOpen, setIsGlimpseModalOpen] = useState(false);

  // Parse gallery from event if string
  let parsedGallery: EventGalleryItem[] = galleryItems;
  if (parsedGallery.length === 0 && event.event_gallery) {
    try {
      parsedGallery = typeof event.event_gallery === 'string' ? JSON.parse(event.event_gallery) : event.event_gallery;
    } catch {
      parsedGallery = [];
    }
  }

  // Parse winners or takeaways from post-event report if available
  const reportLines = reportContent ? reportContent.split('\n') : (event.post_event_report ? event.post_event_report.split('\n') : []);
  const takeaways: string[] = [];
  const winners: string[] = [];
  let isWinnerSection = false;
  let isTakeawaySection = false;

  for (const line of reportLines) {
    const trimmed = line.trim();
    if (/prize winners|distinctions|awards/i.test(trimmed)) {
      isWinnerSection = true;
      isTakeawaySection = false;
      continue;
    }
    if (/outcomes|takeaways|reception|proceedings/i.test(trimmed)) {
      isTakeawaySection = true;
      isWinnerSection = false;
      continue;
    }
    if (trimmed.startsWith('#') || /^\d+\./.test(trimmed)) {
      isWinnerSection = false;
      isTakeawaySection = false;
    }

    if (isWinnerSection && trimmed && (trimmed.startsWith('-') || trimmed.startsWith('•') || /1st|2nd|3rd|winner/i.test(trimmed))) {
      winners.push(trimmed.replace(/^[-•*]\s*/, ''));
    }
    if (isTakeawaySection && trimmed && (trimmed.startsWith('-') || trimmed.startsWith('•'))) {
      takeaways.push(trimmed.replace(/^[-•*]\s*/, ''));
    }
  }

  if (parsedGallery.length === 0 && winners.length === 0 && !reportContent && !event.post_event_report && !event.poster_url) {
    return null;
  }

  const handleOpenGlimpse = () => {
    if (onOpenGlimpse) {
      onOpenGlimpse();
    } else {
      setIsGlimpseModalOpen(true);
    }
  };

  return (
    <div className={`space-y-8 my-8 ${className}`}>
      {/* Header */}
      <div className="border-b editorial-rule pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            Post-Event Retrospective & Creative Gallery
          </span>
          <h3 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream mt-1">
            Highlights, Artifacts & Key Takeaways
          </h3>
        </div>

        <button
          onClick={handleOpenGlimpse}
          className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto hover:bg-olive hover:text-white dark:hover:bg-sage dark:hover:text-obsidian transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-olive dark:text-sage" />
          <span>Open Full Retrospective Glimpse ↗</span>
        </button>
      </div>

      {/* Winners & Honors Spotlight (if any) */}
      {winners.length > 0 && (
        <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-olive/30 dark:border-sage/30 space-y-4">
          <div className="flex items-center gap-2 text-olive dark:text-sage">
            <Trophy className="w-5 h-5 flex-shrink-0" />
            <span className="text-xs font-mono uppercase tracking-wider font-bold">
              Distinctions, Honors & Prize Laureates
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {winners.map((winner, idx) => (
              <div
                key={idx}
                onClick={handleOpenGlimpse}
                className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 flex items-start gap-3 cursor-pointer hover:border-olive transition"
              >
                <div className="w-7 h-7 bg-olive/10 dark:bg-sage/10 text-olive dark:text-sage flex items-center justify-center flex-shrink-0 font-serif font-bold text-sm">
                  {idx + 1}
                </div>
                <div>
                  <p className="text-xs font-serif font-bold text-charcoal dark:text-cream">
                    {winner}
                  </p>
                  <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle uppercase">
                    Distinction Honor
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Asymmetric Editorial Media Gallery */}
      {parsedGallery.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
            <span className="uppercase tracking-wider">Field Photography & Moment Captures</span>
            <span>{parsedGallery.length} Photographic Records</span>
          </div>

          {/* Asymmetric Mosaic Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {parsedGallery.slice(0, 5).map((item, idx) => {
              const colSpan =
                idx === 0
                  ? 'md:col-span-8'
                  : idx === 1
                  ? 'md:col-span-4'
                  : idx === 2
                  ? 'md:col-span-4'
                  : idx === 3
                  ? 'md:col-span-4'
                  : 'md:col-span-4';

              const heightClass = idx === 0 ? 'h-64 sm:h-80' : 'h-52 sm:h-64';

              return (
                <div
                  key={item.id || idx}
                  onClick={() => setSelectedPhoto(item)}
                  className={`group relative overflow-hidden bg-charcoal/5 dark:bg-cream/5 border border-charcoal/15 dark:border-cream/15 cursor-pointer transition-all hover:border-olive dark:hover:border-sage ${colSpan}`}
                >
                  <img
                    src={item.url}
                    alt={item.caption || 'Event capture'}
                    className={`w-full ${heightClass} object-cover transition-transform duration-500 group-hover:scale-105`}
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/20 to-transparent opacity-90 transition-opacity" />

                  <div className="absolute bottom-0 left-0 right-0 p-4 text-white space-y-1">
                    {item.tag && (
                      <span className="inline-block px-1.5 py-0.5 bg-olive text-canvas text-[9px] font-mono uppercase tracking-wider font-bold">
                        {item.tag}
                      </span>
                    )}
                    {item.caption && (
                      <p className="font-serif text-sm font-semibold line-clamp-2">
                        {item.caption}
                      </p>
                    )}
                    {item.photographer_credit && (
                      <p className="text-[10px] font-mono text-white/70 flex items-center gap-1">
                        <Camera className="w-3 h-3" />
                        <span>{item.photographer_credit}</span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {parsedGallery.length > 5 && (
            <div className="text-center pt-2">
              <button
                onClick={handleOpenGlimpse}
                className="text-xs font-mono text-olive dark:text-sage hover:underline uppercase tracking-wider font-bold"
              >
                + View {parsedGallery.length - 5} More Photos in Retrospective Lightbox ↗
              </button>
            </div>
          )}
        </div>
      )}

      {/* Report Summary Excerpt / Takeaways */}
      {takeaways.length > 0 && (
        <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-3">
          <div className="flex items-center gap-2 text-olive dark:text-sage">
            <Quote className="w-4 h-4" />
            <span className="text-xs font-mono uppercase tracking-wider font-bold">
              Pedagogical Outcomes & Key Learnings
            </span>
          </div>
          <ul className="space-y-2 text-xs font-serif text-charcoal dark:text-cream list-disc pl-5">
            {takeaways.map((item, i) => (
              <li key={i} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Modal Zoom Viewer for Photo Inspection */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="max-w-4xl w-full bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 overflow-hidden text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || 'Event photograph'}
                className="w-full max-h-[75vh] object-contain bg-black/40"
              />
              <button
                onClick={() => setSelectedPhoto(null)}
                className="absolute top-3 right-3 w-8 h-8 bg-black/60 text-white flex items-center justify-center hover:bg-black font-mono text-xs"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-2 bg-canvas dark:bg-obsidian">
              {selectedPhoto.tag && (
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold">
                  {selectedPhoto.tag}
                </span>
              )}
              {selectedPhoto.caption && (
                <h4 className="font-serif text-lg font-bold text-charcoal dark:text-cream">
                  {selectedPhoto.caption}
                </h4>
              )}
              {selectedPhoto.photographer_credit && (
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Credit: {selectedPhoto.photographer_credit}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full Glimpse Modal */}
      <EventGlimpseModal
        event={event}
        isOpen={isGlimpseModalOpen}
        onClose={() => setIsGlimpseModalOpen(false)}
      />
    </div>
  );
};
