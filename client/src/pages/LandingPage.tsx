import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { MagazineIssue, Article, CosmosEvent, AdminStats, Achievement, NotificationItem } from '../types';
import { PDFViewerModal } from '../components/common/PDFViewerModal';
import { RegisterModal } from '../components/events/RegisterModal';
import {
  BookOpen,
  Calendar,
  ArrowRight,
  Download,
  Clock,
  MapPin,
  ChevronRight,
  FileText,
  Award,
  Sparkles,
  LogIn,
  Bell,
  ShieldCheck,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const [issues, setIssues] = useState<MagazineIssue[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals state
  const [selectedIssue, setSelectedIssue] = useState<MagazineIssue | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CosmosEvent | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [issuesRes, articlesRes, eventsRes, statsRes, achieveRes, notifsRes] = await Promise.all([
          api.getIssues(),
          api.getArticles(),
          api.getEvents({ status: 'upcoming' }),
          api.getAdminStats().catch(() => null),
          api.getAchievements().catch(() => ({ achievements: [] })),
          api.getNotifications().catch(() => ({ notifications: [] })),
        ]);

        setIssues(issuesRes.issues);
        setArticles(articlesRes.articles.slice(0, 4));
        setEvents(eventsRes.events.slice(0, 3));
        setAchievements(achieveRes.achievements || []);
        setNotifications(notifsRes.notifications || []);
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
  const leadArticle = articles[0];
  const secondaryArticles = articles.slice(1, 4);

  return (
    <div className="w-full">
      {/* 1. HERO SECTION: Asymmetric, Editorial, Oversized Serif Hierarchy */}
      <section className="pt-20 sm:pt-32 pb-24 sm:pb-36 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Main Editorial Masthead (8 Columns) */}
          <div className="lg:col-span-8 space-y-8">
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
                Issue Vol. XIII • Academic Year 2025–2026
              </span>
              <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
              <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
                JNNCE CSE
              </span>
            </div>

            <h1 className="font-serif text-5xl sm:text-7xl lg:text-8xl font-black text-olive dark:text-sage leading-[1.02] tracking-tight">
              One Department. <br />
              <span className="italic font-normal text-charcoal dark:text-cream">Countless Stories.</span> <br />
              A Living Commons.
            </h1>

            <p className="font-sans text-base sm:text-xl text-charcoal-muted dark:text-cream-muted max-w-2xl leading-relaxed font-normal">
              COSMOSPHERE is the official digital periodical and intellectual archive of the Department of Computer Science & Engineering at JNNCE. Uniting peer-reviewed student scholarship, technical literature, and the active collegiate assembly.
            </p>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-4">
              <Link
                to="/magazine"
                className="btn-editorial-solid"
              >
                <span>Read COSMOBIT Library</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/login"
                className="btn-editorial-outline flex items-center gap-2"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Department Portal Sign In</span>
              </Link>
              <Link
                to="/events"
                className="link-editorial"
              >
                <span>Explore Events & Assembly</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Column: Editorial Dispatch Note (4 Columns) - Asymmetric Offset */}
          <div className="lg:col-span-4 lg:pt-6 space-y-8 border-t lg:border-t-0 lg:border-l editorial-rule pt-8 lg:pt-0 lg:pl-10">
            <div>
              <span className="text-[9px] uppercase tracking-editorial font-mono font-bold text-charcoal-subtle dark:text-cream-subtle block mb-2">
                Editorial Dispatch
              </span>
              <blockquote className="font-serif italic text-lg sm:text-xl text-charcoal dark:text-cream leading-snug">
                “Computing is neither merely machinery nor algorithms in isolation; it is the discipline through which a department authors its collective future.”
              </blockquote>
              <p className="mt-3 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                — Editorial Board, Vol. XIII
              </p>
            </div>

            <div className="pt-6 border-t editorial-rule space-y-4">
              <span className="text-[9px] uppercase tracking-editorial font-mono font-bold text-charcoal-subtle dark:text-cream-subtle block">
                Departmental Census
              </span>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream block">
                    {stats?.issues.published || issues.filter((i) => i.status === 'published').length || 2}
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Archived Volumes
                  </span>
                </div>
                <div>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream block">
                    {stats?.articles.published || articles.length || 5}+
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Published Papers
                  </span>
                </div>
                <div>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream block">
                    {stats?.events.upcoming || events.length || 3}
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Open Symposia
                  </span>
                </div>
                <div>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream block">
                    {stats?.registrations.total || 120}+
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Student Registrations
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED MAGAZINE SPREAD: Organic Background Transition (No generic rounded card) */}
      {featuredIssue && (
        <section className="w-full bg-canvas-subtle dark:bg-obsidian-subtle py-24 sm:py-32 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Eyebrow */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b editorial-rule">
              <div>
                <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
                  Departmental Technical Periodical
                </span>
                <h2 className="font-serif text-3xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight">
                  COSMOBIT Latest Release
                </h2>
              </div>
              <Link
                to="/magazine"
                className="link-editorial"
              >
                <span>View Complete Issue Archive</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Asymmetrical 2-Column Spread */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              {/* Cover Plinth (5 Columns) */}
              <div className="lg:col-span-5 relative">
                <div className="relative aspect-[3/4] max-w-sm mx-auto lg:max-w-none bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 p-3">
                  <img
                    src={featuredIssue.cover_image_url}
                    alt={featuredIssue.title}
                    className="w-full h-full object-cover grayscale-[15%] contrast-105"
                  />
                  <div className="absolute bottom-6 left-6 right-6 p-4 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-xs font-mono">
                    <span className="text-[10px] uppercase tracking-widest text-olive dark:text-sage font-bold block">
                      Official Docket
                    </span>
                    <span className="text-charcoal dark:text-cream font-bold">
                      Volume {featuredIssue.volume} • Issue {featuredIssue.issue_number}
                    </span>
                  </div>
                </div>
              </div>

              {/* Editorial Narrative (7 Columns) */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-block px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream">
                  Session {featuredIssue.academic_year}
                </div>

                <h3 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal dark:text-cream leading-tight">
                  {featuredIssue.title}
                </h3>

                {featuredIssue.theme && (
                  <p className="font-serif italic text-lg sm:text-xl text-olive dark:text-sage">
                    Theme: “{featuredIssue.theme}”
                  </p>
                )}

                <p className="font-sans text-sm sm:text-base text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
                  {featuredIssue.editorial_note ||
                    'The official periodical of the Department of CSE chronicles breakthroughs in distributed architectures, AI agent topologies, student innovations, and campus milestones.'}
                </p>

                <div className="pt-4 flex flex-wrap items-center gap-4">
                  <button
                    onClick={() => setSelectedIssue(featuredIssue)}
                    className="btn-editorial-solid"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Open Interactive Reader</span>
                  </button>
                  <button
                    onClick={() => setSelectedIssue(featuredIssue)}
                    className="btn-editorial-outline"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Edition PDF ({Math.round((featuredIssue.pdf_size_bytes || 2400000) / 1000000)} MB)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. COSMOS FORUM EVENTS: Asymmetric Editorial Agenda (No AI card grids) */}
      <section className="py-24 sm:py-36 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b editorial-rule">
          <div>
            <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
              Collegiate Assembly & Competitions
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight">
              Upcoming Forum Events
            </h2>
          </div>
          <Link
            to="/events"
            className="link-editorial"
          >
            <span>Full Semester Calendar</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Timetable / Agenda rows with hairline division */}
        <div className="divide-y editorial-rule">
          {events.map((evt, idx) => {
            const seatsRemaining = Math.max(0, evt.max_capacity - evt.current_count);
            const dateObj = new Date(evt.start_time);
            const monthStr = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = dateObj.getDate().toString().padStart(2, '0');

            return (
              <div
                key={evt.id}
                className="py-10 first:pt-0 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start group"
              >
                {/* Date Plaque (2 Columns) */}
                <div className="lg:col-span-2 flex items-baseline lg:flex-col lg:items-start gap-3">
                  <span className="font-serif text-4xl sm:text-5xl font-black text-olive dark:text-sage">
                    {dayStr}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-mono text-xs font-bold tracking-widest text-charcoal dark:text-cream">
                      {monthStr}
                    </span>
                    <span className="font-mono text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                      {dateObj.getFullYear()}
                    </span>
                  </div>
                </div>

                {/* Event Description & Title (7 Columns) */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage">
                      {evt.category}
                    </span>
                    <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                      • {seatsRemaining > 0 ? `${seatsRemaining} seats available` : 'Full capacity'}
                    </span>
                  </div>

                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors">
                    {evt.title}
                  </h3>

                  <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed max-w-2xl font-normal">
                    {evt.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{evt.venue}</span>
                    </div>
                  </div>
                </div>

                {/* Event Registration CTA (3 Columns) */}
                <div className="lg:col-span-3 lg:text-right pt-2 lg:pt-0">
                  <button
                    onClick={() => setSelectedEvent(evt)}
                    className="btn-editorial-solid w-full sm:w-auto"
                  >
                    <span>Register Seat</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. INTEL & RESEARCH ARTICLES: High-Contrast Magazine Broadsheet Layout */}
      {articles.length > 0 && (
        <section className="w-full bg-canvas-subtle dark:bg-obsidian-subtle py-24 sm:py-36 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b editorial-rule">
              <div>
                <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
                  Departmental Intel & Scholarship
                </span>
                <h2 className="font-serif text-3xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight">
                  Featured Essays & Papers
                </h2>
              </div>
              <Link
                to="/articles"
                className="link-editorial"
              >
                <span>Browse All Dispatches</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Asymmetrical Broadsheet Grid: 1 Hero Story + 3 Secondary Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
              {/* Lead Article (7 Columns) */}
              {leadArticle && (
                <div className="lg:col-span-7 space-y-6">
                  {leadArticle.cover_image_url && (
                    <div className="aspect-[16/9] w-full bg-canvas dark:bg-obsidian overflow-hidden border border-charcoal/15 dark:border-cream/15">
                      <img
                        src={leadArticle.cover_image_url}
                        alt={leadArticle.title}
                        className="w-full h-full object-cover grayscale-[10%]"
                      />
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-olive dark:text-sage">
                        {leadArticle.category}
                      </span>
                      <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                        • {leadArticle.read_time_minutes} min read
                      </span>
                    </div>

                    <h3 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal dark:text-cream leading-tight hover:text-olive dark:hover:text-sage transition-colors">
                      <Link to={`/articles/${leadArticle.slug}`}>
                        {leadArticle.title}
                      </Link>
                    </h3>

                    <p className="font-sans text-sm sm:text-base text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
                      {leadArticle.excerpt}
                    </p>

                    <div className="pt-3 flex items-center justify-between">
                      <div className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                        By <span className="font-bold text-charcoal dark:text-cream">{leadArticle.author_name}</span> ({leadArticle.author_role})
                      </div>
                      <Link
                        to={`/articles/${leadArticle.slug}`}
                        className="link-editorial"
                      >
                        <span>Read Full Paper</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Secondary Articles Stack (5 Columns) */}
              <div className="lg:col-span-5 space-y-8 divide-y editorial-rule">
                {secondaryArticles.map((art, idx) => (
                  <article
                    key={art.id}
                    className="pt-8 first:pt-0 space-y-2 group"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-mono uppercase tracking-widest font-bold text-olive dark:text-sage">
                        {art.category}
                      </span>
                      <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                        {art.read_time_minutes} min read
                      </span>
                    </div>

                    <h4 className="font-serif text-xl sm:text-2xl font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors">
                      <Link to={`/articles/${art.slug}`}>
                        {art.title}
                      </Link>
                    </h4>

                    <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted line-clamp-2 leading-relaxed">
                      {art.excerpt}
                    </p>

                    <div className="pt-1 flex items-center justify-between text-xs font-mono">
                      <span className="text-charcoal-subtle dark:text-cream-subtle">
                        {art.author_name}
                      </span>
                      <Link
                        to={`/articles/${art.slug}`}
                        className="link-editorial text-xs"
                      >
                        <span>Examine</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. HALL OF FAME & DEPARTMENTAL HIGHLIGHTS: Extracted from Magazine Publishes */}
      {achievements.length > 0 && (
        <section className="py-24 sm:py-36 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b editorial-rule">
            <div>
              <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
                Extracted from Official COSMOBIT Publications
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight">
                Departmental Hall of Fame & Highlights
              </h2>
            </div>
            <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
              Public Ledger of Excellence
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className="p-8 bg-canvas-subtle dark:bg-obsidian-subtle border-t-2 border-olive dark:border-sage space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                    <span className="font-bold text-olive dark:text-sage">{ach.category}</span>
                    <span>{ach.academic_year}</span>
                  </div>

                  <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream leading-snug">
                    {ach.title}
                  </h3>

                  <div className="text-xs font-mono font-bold text-charcoal dark:text-cream">
                    {ach.recipient_name}
                  </div>

                  <p className="text-xs font-sans text-charcoal-muted dark:text-cream-muted leading-relaxed">
                    {ach.description}
                  </p>
                </div>

                {ach.magazine_issue_id && (
                  <div className="pt-4 border-t border-charcoal/10 dark:border-cream/10 text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle flex items-center justify-between">
                    <span>COSMOBIT Gazette Record</span>
                    <span className="text-olive dark:text-sage">Verified ✓</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. LIVE NOTICES & BROADCAST FEED: Cultural, Sports & Technical Announcements */}
      {notifications.length > 0 && (
        <section className="w-full bg-canvas-subtle dark:bg-obsidian-subtle py-20 px-4 sm:px-6 lg:px-8 border-t editorial-rule">
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-charcoal/15 dark:border-cream/15">
              <div>
                <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
                  Real-Time Collegiate Wire
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-black text-charcoal dark:text-cream tracking-tight">
                  Timely Reminders & Category Notices
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                <Bell className="w-3.5 h-3.5 text-olive dark:text-sage" />
                <span>Automated student broadcast system</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {notifications.slice(0, 3).map((n) => (
                <div
                  key={n.id}
                  className="p-6 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest">
                    <span className="px-2 py-0.5 bg-olive/10 dark:bg-sage/10 text-olive dark:text-sage font-bold">
                      {n.category}
                    </span>
                    <span className="text-charcoal-subtle dark:text-cream-subtle">
                      {new Date(n.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="font-serif font-bold text-base text-charcoal dark:text-cream mt-2">
                    {n.title}
                  </h4>
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted line-clamp-3">
                    {n.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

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
