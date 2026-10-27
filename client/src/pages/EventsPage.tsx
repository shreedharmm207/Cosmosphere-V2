import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CosmosEvent } from '../types';
import { RegisterModal } from '../components/events/RegisterModal';
import { Calendar, MapPin, Users, Clock, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/70 border border-amber-500/20 text-xs font-semibold text-amber-400">
          <Calendar className="w-3.5 h-3.5" />
          <span>COSMOS Event Schedule</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white font-display">
          Departmental Events & Hackathons
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Participate in hands-on workshops, coding sprints, 24-hour hackathons, and guest lectures organized by the COSMOS student-faculty forum.
        </p>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Events List */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-sm">
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-20 cosmic-card rounded-2xl max-w-md mx-auto p-8">
          <Calendar className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">No events found for this filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {events.map((evt) => {
            const seatsRemaining = Math.max(0, evt.max_capacity - evt.current_count);
            const isFull = seatsRemaining <= 0;
            const isClosed = evt.is_registration_open !== 1 || new Date(evt.registration_deadline) < new Date();

            let branches: string[] = ['CSE'];
            let semesters: number[] = [1, 2, 3, 4, 5, 6, 7, 8];
            try {
              branches = JSON.parse(evt.eligible_branches);
              semesters = JSON.parse(evt.eligible_semesters);
            } catch {}

            return (
              <div
                key={evt.id}
                className="cosmic-card rounded-2xl overflow-hidden flex flex-col justify-between group border border-slate-800 hover:border-amber-500/40"
              >
                {/* Banner / Category header */}
                <div className="relative h-48 bg-slate-950 overflow-hidden">
                  {evt.banner_url ? (
                    <img
                      src={evt.banner_url}
                      alt={evt.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-slate-900 to-amber-950/40 flex items-center justify-center">
                      <Calendar className="w-12 h-12 text-slate-700" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-950/80 border border-amber-800 text-amber-300">
                      {evt.category}
                    </span>
                  </div>
                  <div className="absolute top-3 right-3">
                    {isFull ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950/80 border border-red-800 text-red-400">
                        Full Capacity
                      </span>
                    ) : isClosed ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 border border-slate-700 text-slate-400">
                        Closed
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 border border-emerald-800 text-emerald-400">
                        {seatsRemaining} Seats Open
                      </span>
                    )}
                  </div>
                </div>

                {/* Event Details */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-white font-display leading-snug group-hover:text-amber-300 transition-colors">
                      {evt.title}
                    </h3>

                    <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                      {evt.description}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-300 pt-3 border-t border-slate-800/80">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        <span>{new Date(evt.start_time).toLocaleString()}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span>Eligible: {branches.join(', ')} (Sem: {semesters.join(', ')})</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800">
                    <button
                      onClick={() => setSelectedEvent(evt)}
                      disabled={isFull || isClosed}
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20"
                    >
                      {isFull ? (
                        <span>Event Booked Out</span>
                      ) : isClosed ? (
                        <span>Registration Closed</span>
                      ) : (
                        <>
                          <span>Register for Seat</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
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
