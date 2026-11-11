import React, { useState, useEffect } from 'react';
import { CosmosEvent, EventGalleryItem } from '../../types';
import {
  Trophy,
  Award,
  Camera,
  Sparkles,
  Calendar,
  MapPin,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  Quote,
  Megaphone,
  CheckCircle2,
  Share2,
} from 'lucide-react';

interface EventGlimpseModalProps {
  event: CosmosEvent | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EventGlimpseModal: React.FC<EventGlimpseModalProps> = ({
  event,
  isOpen,
  onClose,
}) => {
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showPosterZoom, setShowPosterZoom] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else if (showPosterZoom) {
          setShowPosterZoom(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, lightboxIndex, showPosterZoom, onClose]);

  if (!isOpen || !event) return null;

  // Parse gallery items
  let gallery: EventGalleryItem[] = [];
  if (event.event_gallery) {
    try {
      gallery = typeof event.event_gallery === 'string' ? JSON.parse(event.event_gallery) : event.event_gallery;
    } catch {
      gallery = [];
    }
  }

  // Parse winners & takeaways from post_event_report
  const reportLines = event.post_event_report ? event.post_event_report.split('\n') : [];
  const winners: Array<{ rank: string; title: string; subtitle?: string }> = [];
  const takeaways: string[] = [];
  let isWinnerSection = false;
  let isTakeawaySection = false;

  for (const line of reportLines) {
    const trimmed = line.trim();
    if (/prize winners|distinctions|awards|podium/i.test(trimmed)) {
      isWinnerSection = true;
      isTakeawaySection = false;
      continue;
    }
    if (/outcomes|takeaways|reception|proceedings|highlights/i.test(trimmed)) {
      isTakeawaySection = true;
      isWinnerSection = false;
      continue;
    }
    if (trimmed.startsWith('#') || /^\d+\.\s*[A-Z]/.test(trimmed)) {
      isWinnerSection = false;
      isTakeawaySection = false;
    }

    if (isWinnerSection && trimmed && (trimmed.startsWith('-') || trimmed.startsWith('•') || /1st|2nd|3rd|winner|runner/i.test(trimmed))) {
      const clean = trimmed.replace(/^[-•*]\s*/, '');
      const parts = clean.split(/[-–:]/);
      winners.push({
        rank: parts[0]?.trim() || `Place ${winners.length + 1}`,
        title: parts.slice(1).join(' - ').trim() || clean,
      });
    }
    if (isTakeawaySection && trimmed && (trimmed.startsWith('-') || trimmed.startsWith('•'))) {
      takeaways.push(trimmed.replace(/^[-•*]\s*/, ''));
    }
  }

  // Tags present in gallery
  const availableTags = ['All', ...Array.from(new Set(gallery.map((g) => g.tag || 'General').filter(Boolean)))];
  const filteredGallery = selectedTag === 'All'
    ? gallery
    : gallery.filter((g) => (g.tag || 'General').toLowerCase() === selectedTag.toLowerCase());

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const currentLightboxPhoto = lightboxIndex !== null ? filteredGallery[lightboxIndex] : null;

  return (
    <div className="fixed inset-0 z-50 bg-charcoal/80 dark:bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-fadeIn">
      <div
        className="relative bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-6xl w-full my-auto shadow-2xl overflow-hidden text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Bar */}
        <div className="h-1.5 bg-gradient-to-r from-olive via-sage to-olive" />

        {/* Modal Header & Navigation */}
        <div className="p-6 sm:p-8 border-b editorial-rule flex flex-col md:flex-row md:items-start justify-between gap-6 bg-canvas-subtle/50 dark:bg-obsidian-subtle/50">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase font-mono tracking-widest font-bold px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                Retrospective Glimpse & Archival Feature
              </span>
              <span className="text-[10px] uppercase font-mono tracking-wider font-bold px-2 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream">
                {event.category}
              </span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Concluded Assembly
              </span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-black text-charcoal dark:text-cream leading-tight">
              {event.title}
            </h2>

            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle pt-1">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-olive dark:text-sage" />
                {new Date(event.start_time).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage" />
                {event.venue}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-olive dark:text-sage" />
                Turnout: {event.current_count} Scholars Participated
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start">
            <button
              onClick={handleShare}
              className="p-2 border border-charcoal/15 dark:border-cream/15 hover:border-olive dark:hover:border-sage text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream transition flex items-center gap-1 text-xs font-mono"
              title="Share Retrospective"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Share'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 border border-charcoal/15 dark:border-cream/15 hover:border-red-600/40 text-charcoal-subtle dark:text-cream-subtle hover:text-red-600 transition"
              title="Close Glimpse"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body - Scrollable Content */}
        <div className="max-h-[75vh] overflow-y-auto p-6 sm:p-8 space-y-12">
          {/* Dual Lens: The Genesis Circular / Poster vs Ground Reality */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 p-6 sm:p-8">
            {/* Promo Poster Column (4 Cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                <span className="flex items-center gap-1 text-olive dark:text-sage font-bold">
                  <Megaphone className="w-3 h-3" />
                  The Original Teaser Circular
                </span>
                <span>Promotional Plinth</span>
              </div>

              {event.poster_url || event.banner_url ? (
                <div
                  className="group relative overflow-hidden bg-charcoal/5 border border-charcoal/15 dark:border-cream/15 cursor-pointer max-h-96"
                  onClick={() => setShowPosterZoom(true)}
                >
                  <img
                    src={event.poster_url || event.banner_url}
                    alt={`${event.title} Poster`}
                    className="w-full h-80 sm:h-96 object-cover object-top transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-mono gap-1.5">
                    <ZoomIn className="w-4 h-4" />
                    <span>Expand Poster Artwork</span>
                  </div>
                </div>
              ) : (
                <div className="h-64 border border-dashed border-charcoal/20 dark:border-cream/20 flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Camera className="w-8 h-8 text-olive/40" />
                  <p className="font-serif text-sm font-bold text-charcoal dark:text-cream">
                    Digital Circular Archived
                  </p>
                  <p className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Official notice dispatched via department bulletin.
                  </p>
                </div>
              )}

              {event.promotional_text && (
                <p className="text-xs font-mono italic text-charcoal-muted dark:text-cream-muted bg-canvas dark:bg-obsidian p-3 border border-charcoal/10 dark:border-cream/10">
                  &ldquo;{event.promotional_text}&rdquo;
                </p>
              )}
            </div>

            {/* Ground Reality & Executive Digest Column (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold">
                  The Ground Reality & Retrospective Brief
                </span>
                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">
                  Proceedings, Atmosphere & Student Energy
                </h3>
                <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
                  {event.description}
                </p>
              </div>

              {/* Turnout & Distinction Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10">
                  <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle uppercase block">
                    Participant Reach
                  </span>
                  <p className="font-serif text-2xl font-black text-olive dark:text-sage mt-0.5">
                    {event.current_count}
                  </p>
                  <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Verified Attendees
                  </span>
                </div>

                <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10">
                  <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle uppercase block">
                    Forum Assembly
                  </span>
                  <p className="font-serif text-2xl font-black text-charcoal dark:text-cream mt-0.5">
                    {event.category}
                  </p>
                  <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    {event.event_mode || 'In-Person'} Mode
                  </span>
                </div>

                <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle uppercase block">
                    Certifications
                  </span>
                  <p className="font-serif text-2xl font-black text-olive dark:text-sage mt-0.5">
                    {event.current_count > 0 ? 'Conferred' : 'Issued'}
                  </p>
                  <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Tamper-Evident SHA
                  </span>
                </div>
              </div>

              {event.prizes_rewards && (
                <div className="p-4 bg-canvas dark:bg-obsidian border-l-2 border-olive dark:border-sage space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" />
                    Prizes & Conferred Distinctions
                  </span>
                  <p className="font-serif text-xs font-semibold text-charcoal dark:text-cream">
                    {event.prizes_rewards}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Honors & Distinctions Podium (if winners recorded) */}
          {winners.length > 0 && (
            <div className="space-y-4">
              <div className="border-b editorial-rule pb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-olive dark:text-sage" />
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-charcoal dark:text-cream">
                    The Honors Podium & Distinguished Laureates
                  </h3>
                </div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                  Official Award Roll
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {winners.map((win, idx) => {
                  const isFirst = idx === 0 || /1st|first|gold/i.test(win.rank);
                  const isSecond = idx === 1 || /2nd|second|silver/i.test(win.rank);
                  const isThird = idx === 2 || /3rd|third|bronze/i.test(win.rank);

                  const borderColor = isFirst
                    ? 'border-amber-500/50 bg-amber-50/10'
                    : isSecond
                    ? 'border-slate-400/50 bg-slate-50/10'
                    : isThird
                    ? 'border-amber-700/50 bg-amber-900/10'
                    : 'border-charcoal/15 dark:border-cream/15';

                  const badgeColor = isFirst
                    ? 'bg-amber-500 text-charcoal font-bold'
                    : isSecond
                    ? 'bg-slate-300 text-charcoal font-bold'
                    : isThird
                    ? 'bg-amber-800 text-white font-bold'
                    : 'bg-olive text-canvas';

                  return (
                    <div
                      key={idx}
                      className={`p-5 border ${borderColor} relative space-y-3 transition-transform hover:-translate-y-0.5`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 text-[9px] font-mono uppercase tracking-widest ${badgeColor}`}>
                          {win.rank}
                        </span>
                        <Trophy className="w-4 h-4 text-charcoal-subtle dark:text-cream-subtle" />
                      </div>
                      <div>
                        <h4 className="font-serif text-base font-bold text-charcoal dark:text-cream">
                          {win.title}
                        </h4>
                        {win.subtitle && (
                          <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                            {win.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Photographic Glimpse Gallery (Editorial Asymmetric Montage) */}
          {gallery.length > 0 ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b editorial-rule pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold flex items-center gap-2">
                    <Camera className="w-3.5 h-3.5" />
                    Field Photographic Captures & Moments
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream mt-1">
                    The Retrospective Visual Chronicle
                  </h3>
                </div>

                {/* Filter Pills */}
                {availableTags.length > 2 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {availableTags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => setSelectedTag(tag)}
                        className={`px-3 py-1 text-[10px] font-mono uppercase tracking-wider transition ${
                          selectedTag === tag
                            ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                            : 'bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream border border-charcoal/10 dark:border-cream/10'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dynamic Asymmetric Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
                {filteredGallery.map((item, idx) => {
                  // Asymmetric spans for an editorial layout
                  const colSpan =
                    idx === 0
                      ? 'lg:col-span-8 sm:col-span-2'
                      : idx === 1
                      ? 'lg:col-span-4 sm:col-span-1'
                      : idx % 4 === 2
                      ? 'lg:col-span-4 sm:col-span-1'
                      : idx % 4 === 3
                      ? 'lg:col-span-4 sm:col-span-1'
                      : 'lg:col-span-4 sm:col-span-1';

                  const heightClass = idx === 0 ? 'h-72 sm:h-96' : 'h-56 sm:h-64';

                  return (
                    <div
                      key={item.id || idx}
                      onClick={() => setLightboxIndex(idx)}
                      className={`group relative overflow-hidden bg-charcoal/5 border border-charcoal/15 dark:border-cream/15 cursor-pointer ${colSpan}`}
                    >
                      <img
                        src={item.url}
                        alt={item.caption || 'Event photograph'}
                        className={`w-full ${heightClass} object-cover transition-transform duration-700 group-hover:scale-105`}
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/30 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />

                      <div className="absolute bottom-0 left-0 right-0 p-4 text-white space-y-1">
                        <div className="flex items-center justify-between">
                          {item.tag && (
                            <span className="inline-block px-1.5 py-0.5 bg-olive text-canvas text-[9px] font-mono uppercase tracking-wider font-bold">
                              {item.tag}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-white/60 flex items-center gap-1 group-hover:text-white">
                            <ZoomIn className="w-3 h-3" />
                            <span>View</span>
                          </span>
                        </div>
                        {item.caption && (
                          <p className="font-serif text-xs sm:text-sm font-semibold line-clamp-2">
                            {item.caption}
                          </p>
                        )}
                        {item.photographer_credit && (
                          <p className="text-[10px] font-mono text-white/70 flex items-center gap-1">
                            <Camera className="w-3 h-3" />
                            <span>Credit: {item.photographer_credit}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-8 border border-dashed border-charcoal/20 dark:border-cream/20 text-center space-y-2">
              <Camera className="w-8 h-8 text-olive/40 mx-auto" />
              <p className="font-serif text-sm font-bold text-charcoal dark:text-cream">
                Photographic Archive Pending
              </p>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle max-w-md mx-auto">
                The event coordinator has filed the proceedings. Additional photographic captures will appear here once uploaded by the student team.
              </p>
            </div>
          )}

          {/* Pedagogical & Valedictory Takeaways */}
          {takeaways.length > 0 && (
            <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-3">
              <div className="flex items-center gap-2 text-olive dark:text-sage">
                <Quote className="w-4 h-4" />
                <span className="text-xs font-mono uppercase tracking-wider font-bold">
                  Takeaways, Reception & Valedictory Remarks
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
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-6 border-t editorial-rule bg-canvas-subtle/50 dark:bg-obsidian-subtle/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
            COSMOSPHERE Departmental Archive • Department of Computer Science & Engineering, JNNCE
          </p>
          <button
            onClick={onClose}
            className="btn-editorial-solid text-xs py-2 px-6"
          >
            Close Retrospective
          </button>
        </div>
      </div>

      {/* Lightbox Modal for High-Res Inspection */}
      {currentLightboxPhoto && (
        <div
          className="fixed inset-0 z-60 bg-black/95 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 z-70 w-10 h-10 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center rounded-full font-mono text-base transition"
            title="Close Lightbox"
          >
            ✕
          </button>

          {/* Navigation Arrows */}
          {filteredGallery.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev !== null ? (prev === 0 ? filteredGallery.length - 1 : prev - 1) : null
                  );
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-70 w-12 h-12 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center rounded-full transition"
                title="Previous Photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev !== null ? (prev === filteredGallery.length - 1 ? 0 : prev + 1) : null
                  );
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-70 w-12 h-12 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center rounded-full transition"
                title="Next Photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl w-full max-h-[90vh] flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={currentLightboxPhoto.url}
              alt={currentLightboxPhoto.caption || 'Event photograph'}
              className="max-h-[75vh] w-auto max-w-full object-contain shadow-2xl"
            />
            <div className="w-full text-center mt-4 space-y-1 text-white">
              {currentLightboxPhoto.tag && (
                <span className="inline-block px-2 py-0.5 bg-olive text-canvas text-[10px] font-mono uppercase tracking-wider font-bold">
                  {currentLightboxPhoto.tag}
                </span>
              )}
              {currentLightboxPhoto.caption && (
                <p className="font-serif text-base sm:text-lg font-bold text-cream">
                  {currentLightboxPhoto.caption}
                </p>
              )}
              {currentLightboxPhoto.photographer_credit && (
                <p className="text-xs font-mono text-white/60">
                  Photographer: {currentLightboxPhoto.photographer_credit}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Poster Zoom Modal */}
      {showPosterZoom && (event.poster_url || event.banner_url) && (
        <div
          className="fixed inset-0 z-60 bg-black/95 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowPosterZoom(false)}
        >
          <button
            onClick={() => setShowPosterZoom(false)}
            className="absolute top-4 right-4 z-70 w-10 h-10 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center rounded-full font-mono text-base transition"
          >
            ✕
          </button>
          <div className="max-w-3xl w-full max-h-[90vh] flex items-center justify-center">
            <img
              src={event.poster_url || event.banner_url}
              alt={`${event.title} Poster`}
              className="max-h-[85vh] w-auto max-w-full object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
