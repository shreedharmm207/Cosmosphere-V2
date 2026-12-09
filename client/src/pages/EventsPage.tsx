import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CosmosEvent } from '../types';
import { RegisterModal } from '../components/events/RegisterModal';
import { EventGalleryShowcase } from '../components/events/EventGalleryShowcase';
import { EventGlimpseModal } from '../components/events/EventGlimpseModal';
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Camera,
} from 'lucide-react';

const getEventImage = (evt: CosmosEvent): string | null => {
  const slug = ((evt.slug || '') + ' ' + (evt.title || '')).toLowerCase();
  if (slug.includes('valedictory')) return '/magazines/events/photo_valedictory.jpg';
  if (slug.includes('farewell')) return '/magazines/events/photo_farewell.jpg';
  if (slug.includes('chiac') || slug.includes('keynote') || slug.includes('outreach')) return '/magazines/events/photo_chiac_asi.jpg';
  if (slug.includes('industrial') || slug.includes('visit') || slug.includes('alloy')) return '/magazines/events/photo_industrial_visit.jpg';
  return null;
};

export const EventsPage: React.FC = () => {
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [timelineFilter, setTimelineFilter] = useState<'ongoing' | 'upcoming' | 'completed' | 'all'>('all');
  const [selectedEvent, setSelectedEvent] = useState<CosmosEvent | null>(null);
  const [glimpseEvent, setGlimpseEvent] = useState<CosmosEvent | null>(null);

  const categories = ['All', 'Cultural', 'Sports', 'Technical', 'Workshop', 'Hackathon', 'Seminar', 'Contest'];

  const loadEvents = async () => {
    try {
      setLoading(true);
      const res = await api.getEvents({
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
      });
      setEvents(res.events || []);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [selectedCategory]);

  const now = new Date();

  const isOngoing = (evt: CosmosEvent) => {
    const start = new Date(evt.start_time);
    const end = new Date(evt.end_time);
    return evt.status === 'ongoing' || (start <= now && end >= now && evt.status !== 'completed');
  };

  const isCompleted = (evt: CosmosEvent) => {
    return evt.status === 'completed' || new Date(evt.end_time) < now;
  };

  const isUpcoming = (evt: CosmosEvent) => {
    return !isCompleted(evt) && !isOngoing(evt);
  };

  const ongoingCount = events.filter(isOngoing).length;
  const upcomingCount = events.filter(isUpcoming).length;
  const completedCount = events.filter(isCompleted).length;

  const displayedEvents = events.filter((evt) => {
    if (timelineFilter === 'ongoing') return isOngoing(evt);
    if (timelineFilter === 'upcoming') return isUpcoming(evt);
    if (timelineFilter === 'completed') return isCompleted(evt);
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 animate-fadeIn">
      {/* Header with Clean Hairline Border */}
      <div className="border-b border-charcoal/10 dark:border-cream/10 pb-6 space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage">
            COSMOS Events &amp; Activities
          </span>
          <span className="text-charcoal-subtle dark:text-cream-subtle">•</span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Academic Session 2026-27
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
              Events &amp; Symposia
            </h1>
            <p className="text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted mt-1 max-w-xl">
              Departmental hackathons, coding leagues, technical workshops, and collegiate competitions.
            </p>
          </div>
        </div>

        {/* Colourful Simple Events Bar */}
        <div className="pt-2 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Ongoing Tab: Vibrant Emerald */}
            <button
              onClick={() => setTimelineFilter('ongoing')}
              className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-2 border ${
                timelineFilter === 'ongoing'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-canvas-subtle/70 dark:bg-obsidian-subtle/70 text-charcoal-muted dark:text-cream-muted border-charcoal/12 dark:border-cream/12 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Ongoing ({ongoingCount})</span>
            </button>

            {/* Upcoming Tab: Vibrant Royal Blue */}
            <button
              onClick={() => setTimelineFilter('upcoming')}
              className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-2 border ${
                timelineFilter === 'upcoming'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-canvas-subtle/70 dark:bg-obsidian-subtle/70 text-charcoal-muted dark:text-cream-muted border-charcoal/12 dark:border-cream/12 hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Upcoming ({upcomingCount})</span>
            </button>

            {/* Completed Tab: Vibrant Purple */}
            <button
              onClick={() => setTimelineFilter('completed')}
              className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-2 border ${
                timelineFilter === 'completed'
                  ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                  : 'bg-canvas-subtle/70 dark:bg-obsidian-subtle/70 text-charcoal-muted dark:text-cream-muted border-charcoal/12 dark:border-cream/12 hover:border-purple-500/50 hover:text-purple-600 dark:hover:text-purple-400'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Completed ({completedCount})</span>
            </button>

            {/* All Tab */}
            <button
              onClick={() => setTimelineFilter('all')}
              className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-2 border ${
                timelineFilter === 'all'
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage shadow-sm'
                  : 'bg-canvas-subtle/70 dark:bg-obsidian-subtle/70 text-charcoal-subtle dark:text-cream-subtle border-charcoal/12 dark:border-cream/12 hover:border-charcoal/30'
              }`}
            >
              <span>All ({events.length})</span>
            </button>
          </div>

          {/* Category Bar: Beautiful subtle pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] uppercase tracking-wider font-mono font-bold text-charcoal-subtle dark:text-cream-subtle mr-1">
              Category:
            </span>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 text-xs font-medium uppercase tracking-wider transition-all border ${
                    active
                      ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage font-bold shadow-sm'
                      : 'bg-canvas-subtle/40 dark:bg-obsidian-subtle/40 text-charcoal-muted dark:text-cream-muted border-charcoal/12 dark:border-cream/12 hover:border-olive/30 dark:hover:border-sage/30 hover:text-charcoal dark:hover:text-cream'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Events Listing: Side-by-Side Blocks (Not Horizontal Rows) */}
      {loading ? (
        <div className="text-center py-20 text-charcoal-subtle dark:text-cream-subtle font-mono text-xs">
          Loading departmental agenda...
        </div>
      ) : displayedEvents.length === 0 ? (
        <div className="text-center py-16 border border-charcoal/15 dark:border-cream/15 max-w-md mx-auto p-8 space-y-3 bg-canvas-subtle dark:bg-obsidian-subtle">
          <Calendar className="w-7 h-7 text-olive dark:text-sage mx-auto" />
          <h3 className="text-base font-bold text-charcoal dark:text-cream">
            No Events Found
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted">
            No events match the selected timeline or category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {displayedEvents.map((evt) => {
            const completed = isCompleted(evt);
            const ongoing = isOngoing(evt);
            const isClosed = completed || evt.is_registration_open !== 1 || new Date(evt.registration_deadline) < now;
            const dateObj = new Date(evt.start_time);
            const monthStr = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = dateObj.getDate().toString().padStart(2, '0');
            const eventImg = getEventImage(evt);

            let branches: string[] = ['CSE'];
            let semesters: number[] = [1, 2, 3, 4, 5, 6, 7, 8];
            try {
              branches = typeof evt.eligible_branches === 'string' ? JSON.parse(evt.eligible_branches) : evt.eligible_branches;
              semesters = Array.isArray(evt.eligible_semesters) ? evt.eligible_semesters : JSON.parse(evt.eligible_semesters);
            } catch {}

            let parsedGallery: any[] = [];
            if (evt.event_gallery) {
              try {
                parsedGallery = typeof evt.event_gallery === 'string' ? JSON.parse(evt.event_gallery) : evt.event_gallery;
              } catch {}
            }

            return (
              <div
                key={evt.id}
                className="flex flex-col justify-between border border-charcoal/12 dark:border-cream/12 bg-canvas-subtle/40 dark:bg-obsidian-subtle/40 hover:border-olive/50 dark:hover:border-sage/50 transition-all duration-200 group overflow-hidden"
              >
                <div>
                  {/* Event Real Magazine Photo Banner if available */}
                  {eventImg ? (
                    <div className="relative h-44 w-full bg-canvas-muted dark:bg-obsidian-muted overflow-hidden border-b border-charcoal/10 dark:border-cream/10">
                      <img
                        src={eventImg}
                        alt={evt.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-[9px] uppercase tracking-wider text-olive dark:text-sage font-bold">
                        {evt.category}
                      </div>
                      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-[10px] font-mono font-bold text-charcoal dark:text-cream">
                        {monthStr} {dayStr}
                      </div>
                    </div>
                  ) : (
                    /* Clean Top Bar when no banner */
                    <div className="p-5 pb-0 flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-mono font-bold px-2 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-olive dark:text-sage">
                        {evt.category}
                      </span>
                      <span className="text-xs font-mono font-bold text-charcoal dark:text-cream">
                        {monthStr} {dayStr}, {dateObj.getFullYear()}
                      </span>
                    </div>
                  )}

                  {/* Body Details */}
                  <div className="p-5 space-y-3">
                    {/* Status Pill */}
                    <div className="flex items-center gap-2">
                      {ongoing ? (
                        <span className="px-2 py-0.5 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-mono uppercase font-bold tracking-wider flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Live Now
                        </span>
                      ) : completed ? (
                        <span className="px-2 py-0.5 bg-purple-600/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 text-[10px] font-mono uppercase font-bold tracking-wider flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Completed
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-blue-600/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-[10px] font-mono uppercase font-bold tracking-wider flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Upcoming
                        </span>
                      )}

                      {evt.is_paid && evt.fee_amount ? (
                        <span className="px-2 py-0.5 bg-olive/10 text-olive dark:text-sage text-[10px] font-mono font-bold">
                          ₹{(evt.fee_amount / 100).toFixed(0)}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                          Free
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3
                      onClick={() => {
                        if (completed) setGlimpseEvent(evt);
                      }}
                      className={`text-base sm:text-lg font-bold text-charcoal dark:text-cream leading-snug line-clamp-2 transition-colors ${
                        completed ? 'cursor-pointer hover:text-olive dark:hover:text-sage' : 'group-hover:text-olive dark:group-hover:text-sage'
                      }`}
                    >
                      {evt.title}
                    </h3>

                    {/* Description */}
                    <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed line-clamp-3">
                      {evt.description}
                    </p>

                    {/* Meta info: Time, Venue, Eligibility */}
                    <div className="space-y-1.5 pt-1 text-xs text-charcoal-subtle dark:text-cream-subtle font-mono">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                        <span>{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                        <span className="truncate">{branches.join(', ')} (Sem: {semesters.join(', ')})</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Area */}
                <div className="p-5 pt-0">
                  <div className="pt-3 border-t border-charcoal/10 dark:border-cream/10">
                    {completed ? (
                      <button
                        onClick={() => setGlimpseEvent(evt)}
                        className="btn-editorial-solid w-full text-xs py-2 flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>View Glimpse</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedEvent(evt)}
                        disabled={isClosed}
                        className="btn-editorial-solid w-full text-xs py-2 flex items-center justify-center gap-1.5 disabled:opacity-30 disabled:pointer-events-none"
                      >
                        {isClosed ? (
                          <span>Registration Closed</span>
                        ) : (
                          <>
                            <span>Register</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Gallery preview if available */}
                {(evt.event_gallery || evt.post_event_report || evt.poster_url) && (
                  <div className="px-5 pb-5 pt-0">
                    <EventGalleryShowcase
                      event={evt}
                      onOpenGlimpse={() => setGlimpseEvent(evt)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Registration Modal for Upcoming Events */}
      <RegisterModal
        event={selectedEvent}
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={() => loadEvents()}
      />

      {/* Full Retrospective Glimpse Modal for Completed Events */}
      <EventGlimpseModal
        event={glimpseEvent}
        isOpen={!!glimpseEvent}
        onClose={() => setGlimpseEvent(null)}
      />
    </div>
  );
};
