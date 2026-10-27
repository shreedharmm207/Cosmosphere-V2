import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { MagazineIssue, Article, CosmosEvent, AdminStats } from '../types';
import { PDFViewerModal } from '../components/common/PDFViewerModal';
import { RegisterModal } from '../components/events/RegisterModal';
import {
  Compass,
  BookOpen,
  FileText,
  Calendar,
  Sparkles,
  ArrowRight,
  Download,
  Users,
  Award,
  ChevronRight,
  MapPin,
  Clock,
  Layers,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const [issues, setIssues] = useState<MagazineIssue[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals state
  const [selectedIssue, setSelectedIssue] = useState<MagazineIssue | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CosmosEvent | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [issuesRes, articlesRes, eventsRes, statsRes] = await Promise.all([
          api.getIssues(),
          api.getArticles(),
          api.getEvents({ status: 'upcoming' }),
          api.getAdminStats().catch(() => null),
        ]);

        setIssues(issuesRes.issues);
        setArticles(articlesRes.articles.slice(0, 4));
        setEvents(eventsRes.events.slice(0, 3));
        if (statsRes) setStats(statsRes.stats);
      } catch (err) {
        console.error('Failed to load landing page data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const featuredIssue = issues.find((i) => i.status === 'published') || issues[0];

  return (
    <div className="relative overflow-hidden space-y-16 pb-20">
      {/* Background Celestial Ambience */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-blue-600/10 via-indigo-600/5 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Hero Section */}
      <section className="pt-12 sm:pt-20 px-4 max-w-7xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-950/60 border border-blue-500/20 text-xs text-blue-300 font-medium shadow-inner animate-fadeIn">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>JNNCE Computer Science & Engineering</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight font-display text-white max-w-4xl mx-auto leading-tight">
          One Department. <span className="cosmic-gradient-text">Countless Stories.</span> A Connected Community.
        </h1>

        <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Welcome to <strong className="text-white font-semibold">COSMOSPHERE</strong> — the unified digital platform connecting <span className="text-blue-400 font-semibold">COSMOBIT</span> departmental publications, <span className="text-amber-400 font-semibold">COSMOS</span> forum hackathons, student research, and institutional intelligence.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/magazine"
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition shadow-xl shadow-blue-600/20 hover:scale-[1.02]"
          >
            <BookOpen className="w-4 h-4" />
            <span>Read COSMOBIT Library</span>
          </Link>
          <Link
            to="/events"
            className="flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-xl text-sm font-semibold transition hover:scale-[1.02]"
          >
            <Calendar className="w-4 h-4 text-amber-400" />
            <span>Explore COSMOS Events</span>
          </Link>
        </div>

        {/* Quick Metrics Bar */}
        <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 backdrop-blur">
            <span className="text-2xl font-bold text-white font-display">
              {stats?.issues.published || issues.filter((i) => i.status === 'published').length || 2}
            </span>
            <p className="text-xs text-slate-400 font-medium">Published Volumes</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 backdrop-blur">
            <span className="text-2xl font-bold text-white font-display">
              {stats?.articles.published || 5}+
            </span>
            <p className="text-xs text-slate-400 font-medium">Research Articles</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 backdrop-blur">
            <span className="text-2xl font-bold text-white font-display">
              {stats?.events.upcoming || 3}
            </span>
            <p className="text-xs text-slate-400 font-medium">Active Events</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 backdrop-blur">
            <span className="text-2xl font-bold text-white font-display">
              {stats?.registrations.total || 120}+
            </span>
            <p className="text-xs text-slate-400 font-medium">Enrolled Students</p>
          </div>
        </div>
      </section>

      {/* Featured Magazine Section */}
      {featuredIssue && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400">
                <BookOpen className="w-4 h-4" />
                <span>Departmental Magazine</span>
              </div>
              <h2 className="text-2xl font-bold text-white font-display mt-0.5">
                COSMOBIT Latest Release
              </h2>
            </div>
            <Link
              to="/magazine"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>View All Issues</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="p-6 sm:p-8 rounded-2xl cosmic-card flex flex-col md:flex-row gap-8 items-center">
            {/* Cover Image */}
            <div className="w-full md:w-1/3 max-w-[280px] flex-shrink-0 group relative overflow-hidden rounded-xl border border-slate-700/60 shadow-2xl">
              <img
                src={featuredIssue.cover_image_url}
                alt={featuredIssue.title}
                className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />
              <div className="absolute bottom-3 left-3 right-3 text-xs text-white font-mono">
                Vol. {featuredIssue.volume} • Issue {featuredIssue.issue_number}
              </div>
            </div>

            {/* Issue Description */}
            <div className="space-y-4 flex-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-blue-950/80 border border-blue-800/40 text-[11px] font-mono text-blue-300">
                <span>Academic Session {featuredIssue.academic_year}</span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-white font-display leading-tight">
                {featuredIssue.title}
              </h3>

              {featuredIssue.theme && (
                <p className="text-sm text-blue-300/90 font-medium">
                  Theme: {featuredIssue.theme}
                </p>
              )}

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {featuredIssue.editorial_note ||
                  'The official magazine of the Department of CSE chronicles breakthroughs in distributed architectures, AI agent topologies, student innovations, and campus milestones.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => setSelectedIssue(featuredIssue)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-blue-600/20"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Open Interactive Reader</span>
                </button>
                <button
                  onClick={() => setSelectedIssue(featuredIssue)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF ({Math.round(featuredIssue.pdf_size_bytes / 1000000)} MB)</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Upcoming Events Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Calendar className="w-4 h-4" />
              <span>COSMOS Student Forum</span>
            </div>
            <h2 className="text-2xl font-bold text-white font-display mt-0.5">
              Upcoming Department Events
            </h2>
          </div>
          <Link
            to="/events"
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1"
          >
            <span>See Event Calendar</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {events.map((evt) => {
            const seatsRemaining = Math.max(0, evt.max_capacity - evt.current_count);
            return (
              <div
                key={evt.id}
                className="cosmic-card p-6 rounded-2xl flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-950/80 border border-amber-800 text-amber-300">
                      {evt.category}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-800/40">
                      {seatsRemaining} Seats Left
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-white font-display leading-snug line-clamp-2">
                    {evt.title}
                  </h4>

                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {evt.description}
                  </p>

                  <div className="space-y-1 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      <span>{new Date(evt.start_time).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-red-400" />
                      <span className="truncate">{evt.venue}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedEvent(evt)}
                  className="w-full py-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <span>Register for Event</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Departmental Articles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
              <FileText className="w-4 h-4" />
              <span>Departmental Intel</span>
            </div>
            <h2 className="text-2xl font-bold text-white font-display mt-0.5">
              Featured Articles & Research
            </h2>
          </div>
          <Link
            to="/articles"
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
          >
            <span>Browse All Articles</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {articles.map((art) => (
            <Link
              key={art.id}
              to={`/articles/${art.slug}`}
              className="cosmic-card p-6 rounded-2xl flex flex-col justify-between space-y-4 group hover:border-cyan-500/40"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 text-[10px] font-bold rounded bg-cyan-950/70 border border-cyan-800 text-cyan-300">
                    {art.category}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {art.read_time_minutes} min read
                  </span>
                </div>

                <h4 className="text-lg font-bold text-white font-display group-hover:text-cyan-300 transition-colors leading-snug">
                  {art.title}
                </h4>

                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                  {art.excerpt}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <div>
                  <span className="text-slate-200 font-medium">{art.author_name}</span>
                  <span className="text-slate-500 block text-[10px]">{art.author_role}</span>
                </div>
                <span className="text-cyan-400 font-semibold flex items-center gap-1 text-[11px] group-hover:translate-x-1 transition-transform">
                  <span>Read Paper</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* In-App Modals */}
      <PDFViewerModal
        issue={selectedIssue}
        isOpen={!!selectedIssue}
        onClose={() => setSelectedIssue(null)}
      />

      <RegisterModal
        event={selectedEvent}
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
};
