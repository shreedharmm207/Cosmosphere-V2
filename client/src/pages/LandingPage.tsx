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

// Helper to guarantee authentic original magazine photo instead of black SVGs or Unsplash
const getOriginalMagazineImage = (art?: Article | null): string => {
  if (!art) return '/magazines/articles/photo_humans_ai.jpg';
  const cover = art.cover_image_url || '';
  if (cover.endsWith('.jpg') || cover.endsWith('.png') || cover.endsWith('.webp')) {
    return cover;
  }
  const slug = (art.slug || '').toLowerCase();
  if (slug.includes('human') || slug.includes('handshake')) {
    return '/magazines/articles/photo_humans_ai.jpg';
  }
  if (slug.includes('copilot') || slug.includes('mcp')) {
    return '/magazines/articles/photo_copilot_mcp.jpg';
  }
  if (slug.includes('agent')) {
    return '/magazines/articles/photo_ai_agents.jpg';
  }
  if (slug.includes('hft') || slug.includes('speed') || slug.includes('cloud')) {
    return '/magazines/articles/photo_hft_cloud.jpg';
  }
  if (slug.includes('steganography')) {
    return '/magazines/articles/photo_steganography.jpg';
  }
  if (slug.includes('mental-health') && !slug.includes('sports')) {
    return '/magazines/articles/photo_mental_health.jpg';
  }
  if (slug.includes('sports')) {
    return '/magazines/articles/photo_sports_mental.jpg';
  }
  if (slug.includes('cry') || slug.includes('tear')) {
    return '/magazines/articles/photo_why_humans_cry.jpg';
  }
  if (slug.includes('farmer') || slug.includes('hope')) {
    return '/magazines/articles/photo_farmers_journey.jpg';
  }
  if (slug.includes('generative-ai') || slug.includes('beyond-intelligence')) {
    return '/magazines/articles/photo_generative_ai.jpg';
  }
  if (slug.includes('memory-safe') || slug.includes('automotive')) {
    return '/magazines/articles/photo_automotive_controllers.jpg';
  }
  return '/magazines/articles/photo_humans_ai.jpg';
};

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
      {/* 1. HERO SECTION: Clean Architectural Balance with Refined Heading Size */}
      <section className="pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Main Editorial Masthead (8 Columns) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage">
                Issue Vol. XIII • Academic Year 2026–27
              </span>
              <span className="h-px w-8 bg-charcoal/20 dark:bg-cream/20"></span>
              <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
                JNNCE CSE
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-olive dark:text-sage leading-[1.1] tracking-tight">
              One Department. <br />
              <span className="italic font-normal text-charcoal dark:text-cream">Countless Stories.</span> <br />
              A Connected Community.
            </h1>

            <p className="font-sans text-sm sm:text-lg text-charcoal-muted dark:text-cream-muted max-w-2xl leading-relaxed font-normal">
              COSMOSPHERE is the official digital periodical and intellectual archive of the Department of Computer Science &amp; Engineering at JNNCE. Uniting peer-reviewed student scholarship, technical literature, and the active collegiate assembly.
            </p>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-2">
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
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Column: Editorial Dispatch Note (4 Columns) */}
          <div className="lg:col-span-4 lg:pt-4 space-y-6 border-t lg:border-t-0 lg:border-l border-charcoal/10 dark:border-cream/10 pt-6 lg:pt-0 lg:pl-8">
            <div>
              <span className="text-[9px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle block mb-2">
                Editorial Dispatch
              </span>
              <blockquote className="font-serif italic text-base sm:text-lg text-charcoal dark:text-cream leading-snug">
                “Computing is neither merely machinery nor algorithms in isolation; it is the discipline through which a department authors its collective future.”
              </blockquote>
              <p className="mt-2.5 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                — Editorial Board, Vol. XIII
              </p>
            </div>

            <div className="pt-5 border-t border-charcoal/10 dark:border-cream/10 space-y-4">
              <span className="text-[9px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle block">
                Departmental Census
              </span>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream block">
                    {stats?.issues.published || issues.filter((i) => i.status === 'published').length || 2}
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Archived Volumes
                  </span>
                </div>
                <div>
                  <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream block">
                    {stats?.articles.published || articles.length || 5}+
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Published Papers
                  </span>
                </div>
                <div>
                  <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream block">
                    {stats?.events.upcoming || events.length || 3}
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Open Symposia
                  </span>
                </div>
                <div>
                  <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream block">
                    {stats?.registrations.total || 120}+
                  </span>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal-subtle dark:text-cream-subtle">
                    Registrations
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED MAGAZINE SPREAD: Reduced Cover Footprint & Modern Hairline Borders */}
      {featuredIssue && (
        <section className="w-full bg-canvas-subtle/60 dark:bg-obsidian-subtle/60 py-16 sm:py-20 border-t border-b border-charcoal/10 dark:border-cream/10 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Eyebrow */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-10 border-b border-charcoal/10 dark:border-cream/10">
              <div>
                <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold block mb-1">
                  Departmental Technical Periodical
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
                  COSMOBIT Latest Release
                </h2>
              </div>
              <Link
                to="/magazine"
                className="link-editorial text-xs"
              >
                <span>View Complete Issue Archive</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Asymmetrical 2-Column Spread with Reduced Image Size */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              {/* Cover Plinth (Reduced size, authentic book folio) */}
              <div className="lg:col-span-4 flex justify-center">
                <div className="relative aspect-[3/4] max-w-[210px] sm:max-w-[240px] w-full bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 p-2 shadow-sm">
                  <img
                    src={featuredIssue.cover_image_url}
                    alt={featuredIssue.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4 right-4 p-2.5 bg-canvas/95 dark:bg-obsidian/95 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-xs font-mono">
                    <span className="text-[9px] uppercase tracking-widest text-olive dark:text-sage font-bold block">
                      Official Docket
                    </span>
                    <span className="text-charcoal dark:text-cream font-bold text-[11px]">
                      Volume {featuredIssue.volume} • Issue {featuredIssue.issue_number}
                    </span>
                  </div>
                </div>
              </div>

              {/* Editorial Narrative (8 Columns) */}
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-block px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream">
                  Session {featuredIssue.academic_year || '2026-27'}
                </div>

                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream leading-tight">
                  {featuredIssue.title}
                </h3>

                {featuredIssue.theme && (
                  <p className="font-serif italic text-base sm:text-lg text-olive dark:text-sage">
                    Theme: “{featuredIssue.theme}”
                  </p>
                )}

                <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
                  {featuredIssue.editorial_note ||
                    'The official periodical of the Department of CSE chronicles breakthroughs in distributed architectures, AI agent topologies, student innovations, and campus milestones.'}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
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

      {/* 3. DEPARTMENT EVENTS: Modern Block Grid */}
      <section className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-charcoal/10 dark:border-cream/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-charcoal/10 dark:border-cream/10">
          <div>
            <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold block mb-1">
              Department Events &amp; Competitions
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
              Upcoming Events
            </h2>
          </div>
          <Link
            to="/events"
            className="link-editorial text-xs"
          >
            <span>Full Semester Calendar</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Highlighted Event Cards in Block Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((evt) => {
            const dateObj = new Date(evt.start_time);
            const monthStr = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = dateObj.getDate().toString().padStart(2, '0');

            return (
              <div
                key={evt.id}
                className="p-5 sm:p-6 border border-charcoal/12 dark:border-cream/12 bg-canvas-subtle/40 dark:bg-obsidian-subtle/40 hover:border-olive/50 dark:hover:border-sage/50 transition-all flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  {/* Top Bar: Date plaque & Category */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider font-mono font-bold px-2 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-olive dark:text-sage">
                      {evt.category}
                    </span>
                    <div className="text-right">
                      <span className="text-xs font-bold text-charcoal dark:text-cream block">
                        {monthStr} {dayStr}, {dateObj.getFullYear()}
                      </span>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-base sm:text-lg font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors line-clamp-2">
                    {evt.title}
                  </h3>

                  {/* Description */}
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed line-clamp-3">
                    {evt.description}
                  </p>

                  {/* Meta details */}
                  <div className="space-y-1.5 pt-1 text-xs text-charcoal-subtle dark:text-cream-subtle font-mono">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                      <span>{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage flex-shrink-0" />
                      <span className="truncate">{evt.venue}</span>
                    </div>
                  </div>
                </div>

                {/* Event Registration CTA */}
                <div className="pt-3 border-t border-charcoal/10 dark:border-cream/10">
                  <button
                    onClick={() => setSelectedEvent(evt)}
                    className="btn-editorial-solid w-full text-xs py-2 flex items-center justify-center gap-1.5"
                  >
                    <span>Register</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. INTEL & RESEARCH ARTICLES: Side-by-Side Medium Size Block Cards */}
      {articles.length > 0 && (
        <section className="w-full bg-canvas-subtle/60 dark:bg-obsidian-subtle/60 py-14 sm:py-18 border-t border-b border-charcoal/10 dark:border-cream/10 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-charcoal/10 dark:border-cream/10">
              <div>
                <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold block mb-1">
                  Departmental Scholarship
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
                  Featured Articles
                </h2>
              </div>
              <Link
                to="/articles"
                className="link-editorial text-xs"
              >
                <span>Browse All Articles</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Side by Side Grid of Medium Cards with Real Magazine Photos */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.slice(0, 6).map((art) => (
                <article
                  key={art.id}
                  className="flex flex-col justify-between border border-charcoal/12 dark:border-cream/12 bg-canvas dark:bg-obsidian hover:border-olive/50 dark:hover:border-sage/50 transition-all group overflow-hidden"
                >
                  <div className="relative h-44 w-full bg-canvas-muted dark:bg-obsidian-muted overflow-hidden border-b border-charcoal/10 dark:border-cream/10">
                    <img
                      src={getOriginalMagazineImage(art)}
                      alt={art.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-[9px] uppercase tracking-wider text-olive dark:text-sage font-bold">
                      {art.category}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-charcoal-subtle dark:text-cream-subtle font-mono">
                        <span>{art.read_time_minutes} min read</span>
                        <span>{art.author_name}</span>
                      </div>
                      <h3 className="text-base font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors line-clamp-2">
                        <Link to={`/articles/${art.slug}`}>
                          {art.title}
                        </Link>
                      </h3>
                      <p className="text-xs text-charcoal-muted dark:text-cream-muted line-clamp-2 leading-relaxed">
                        {art.excerpt}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-charcoal/10 dark:border-cream/10 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-charcoal-subtle dark:text-cream-subtle truncate max-w-[150px]">
                        {art.author_role}
                      </span>
                      <Link
                        to={`/articles/${art.slug}`}
                        className="link-editorial text-xs flex-shrink-0"
                      >
                        <span>Read</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. HALL OF FAME & DEPARTMENTAL HIGHLIGHTS */}
      {achievements.length > 0 && (
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-charcoal/10 dark:border-cream/10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-charcoal/10 dark:border-cream/10">
            <div>
              <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold block mb-1">
                Extracted from Official COSMOBIT Publications
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
                Departmental Hall of Fame &amp; Highlights
              </h2>
            </div>
            <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
              Academic Session 2026-27
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className="p-6 bg-canvas-subtle/50 dark:bg-obsidian-subtle/50 border border-charcoal/10 dark:border-cream/10 border-t-2 border-t-olive dark:border-t-sage space-y-3 flex flex-col justify-between hover:border-olive/40 dark:hover:border-sage/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                    <span className="font-bold text-olive dark:text-sage">{ach.category}</span>
                    <span>{ach.academic_year || '2026-27'}</span>
                  </div>

                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream leading-snug">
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
