import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CosmosEvent } from '../types';
import { RegisterModal } from '../components/events/RegisterModal';
import { EventGalleryShowcase } from '../components/events/EventGalleryShowcase';
import { Calendar, MapPin, Users, Clock, ArrowRight, CreditCard, Sparkles } from 'lucide-react';

export const EventsPage: React.FC = () => {
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedEvent, setSelectedEvent] = useState<CosmosEvent | null>(null);

  const categories = ['All', 'Workshop', 'Hackathon', 'Seminar', 'Contest'];

  const loadEvents = async () => {
    try {
      const res = await api.getEvents({
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
      });
      setEvents(res.events);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16">
      {/* Editorial Header */}
      <div className="border-b editorial-rule pb-12 space-y-6">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
            COSMOS Forum Assembly
          </span>
          <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Academic Schedule & Sprints
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-black text-charcoal dark:text-cream tracking-tight leading-[1.05]">
              Symposia, Sprints & Masterclasses
            </h1>
          </div>
          <div className="lg:col-span-4">
            <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
              Participate in 24-hour engineering hackathons, architecture masterclasses, research workshops, and industry assemblies convened by the COSMOS student-faculty board.
            </p>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-6">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle mr-2">
            Discipline:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 text-xs font-mono uppercase tracking-wider transition ${
                selectedCategory === cat
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                  : 'bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal dark:text-cream hover:bg-charcoal/10 dark:hover:bg-cream/10 border border-charcoal/15 dark:border-cream/15'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Events Agenda / Schedule */}
      {loading ? (
        <div className="text-center py-24 text-charcoal-subtle dark:text-cream-subtle font-mono text-sm">
          Loading departmental agenda...
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-24 border border-dashed editorial-rule max-w-lg mx-auto p-12 space-y-3">
          <Calendar className="w-8 h-8 text-olive dark:text-sage mx-auto" />
          <h3 className="font-serif text-lg font-bold text-charcoal dark:text-cream">
            No Scheduled Assemblies
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans">
            There are currently no events registered under the selected discipline.
          </p>
        </div>
      ) : (
        <div className="divide-y editorial-rule">
          {events.map((evt) => {
            const seatsRemaining = Math.max(0, evt.max_capacity - evt.current_count);
            const isFull = seatsRemaining <= 0;
            const isClosed = evt.is_registration_open !== 1 || new Date(evt.registration_deadline) < new Date();
            const dateObj = new Date(evt.start_time);
            const monthStr = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = dateObj.getDate().toString().padStart(2, '0');

            let branches: string[] = ['CSE'];
            let semesters: number[] = [1, 2, 3, 4, 5, 6, 7, 8];
            try {
              branches = typeof evt.eligible_branches === 'string' ? JSON.parse(evt.eligible_branches) : evt.eligible_branches;
              semesters = Array.isArray(evt.eligible_semesters) ? evt.eligible_semesters : JSON.parse(evt.eligible_semesters);
            } catch {}

            return (
              <div
                key={evt.id}
                className="py-12 first:pt-0 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start group"
              >
                {/* Date Plinth (2 Columns) */}
                <div className="lg:col-span-2 flex items-baseline lg:flex-col lg:items-start gap-3">
                  <span className="font-serif text-5xl sm:text-6xl font-black text-olive dark:text-sage">
                    {dayStr}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-mono text-sm font-bold tracking-widest text-charcoal dark:text-cream">
                      {monthStr} {dateObj.getFullYear()}
                    </span>
                    <span className="font-mono text-xs text-charcoal-subtle dark:text-cream-subtle flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>
                  </div>
                </div>

                {/* Event Core Details (7 Columns) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[10px] uppercase font-mono tracking-widest font-bold px-2 py-0.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream">
                      {evt.category}
                    </span>
                    {evt.is_paid && evt.fee_amount ? (
                      <span className="px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian text-[10px] font-mono uppercase font-bold tracking-wider">
                        Fee: ₹{(evt.fee_amount / 100).toFixed(2)}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-[10px] font-mono uppercase text-charcoal-muted dark:text-cream-muted">
                        Free Admission
                      </span>
                    )}
                    <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                      {isFull ? (
                        <span className="text-red-600 dark:text-red-400 font-bold">Booked Out</span>
                      ) : isClosed ? (
                        <span className="text-charcoal-subtle dark:text-cream-subtle font-bold">Registration Closed</span>
                      ) : (
                        <span className="text-olive dark:text-sage font-bold">{seatsRemaining} seats available</span>
                      )}
                    </span>
                  </div>

                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors">
                    {evt.title}
                  </h3>

                  <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal max-w-2xl">
                    {evt.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                      <span className="truncate">{evt.venue}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                      <span>Target: {branches.join(', ')} (Sem: {semesters.join(', ')})</span>
                    </div>
                  </div>
                </div>

                {/* CTA Action Column (3 Columns) */}
                <div className="lg:col-span-3 lg:text-right pt-2 lg:pt-0">
                  <button
                    onClick={() => setSelectedEvent(evt)}
                    disabled={isFull || isClosed}
                    className="btn-editorial-solid w-full sm:w-auto disabled:opacity-30 disabled:pointer-events-none"
                  >
                    {isFull ? (
                      <span>Full Capacity</span>
                    ) : isClosed ? (
                      <span>Closed</span>
                    ) : (
                      <>
                        <span>Register Seat</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                  <p className="mt-2 text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Deadline: {new Date(evt.registration_deadline).toLocaleDateString()}
                  </p>
                </div>

                {/* Event Gallery & Post-Event Highlights Showcase */}
                {(evt.event_gallery || evt.post_event_report) && (
                  <div className="lg:col-span-12 pt-2 border-t border-charcoal/10 dark:border-cream/10">
                    <EventGalleryShowcase event={evt} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Registration Modal */}
      <RegisterModal
        event={selectedEvent}
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={() => loadEvents()}
      />
    </div>
  );
};
