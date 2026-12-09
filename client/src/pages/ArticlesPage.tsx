import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Article } from '../types';
import { Search, Clock, ArrowRight, FileText, BookOpen, X, Sparkles, User } from 'lucide-react';

const CATEGORIES = [
  'All',
  'Technical',
  'Research',
  'Campus Life',
  'Alumni Spotlight',
  'Faculty Corner',
  'Non-Technical',
  'Editorial',
];

// Helper to guarantee authentic original magazine photo instead of black SVGs or Unsplash
const getOriginalMagazineImage = (art: Article): string => {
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

export const ArticlesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'All';

  const [articles, setArticles] = useState<Article[]>([]);
  const [category, setCategory] = useState<string>(initialCategory);
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadArticles() {
      setLoading(true);
      try {
        const res = await api.getArticles({
          category: category !== 'All' ? category : undefined,
          search: search.trim() || undefined,
        });
        setArticles(res.articles || []);
      } catch (err) {
        console.error('Failed to load articles:', err);
      } finally {
        setLoading(false);
      }
    }

    const timer = setTimeout(() => {
      loadArticles();
    }, 200);

    return () => clearTimeout(timer);
  }, [category, search]);

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    if (cat === 'All') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', cat);
    }
    setSearchParams(searchParams);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 animate-fadeIn">
      {/* 1. TOP-CENTER PLACED SEARCH BAR & DISCIPLINE BAR */}
      <div className="space-y-4">
        {/* Top-Centered Search Bar */}
        <div className="max-w-2xl mx-auto w-full">
          <div className="relative flex items-center">
            <Search className="absolute left-4 w-4 h-4 text-charcoal-subtle dark:text-cream-subtle pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search published articles, technical topics, or authors..."
              className="w-full pl-11 pr-24 py-3 bg-canvas-subtle/80 dark:bg-obsidian-subtle/80 border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream placeholder:text-charcoal-subtle/70 dark:placeholder:text-cream-subtle/70 text-sm focus:border-olive dark:focus:border-sage focus:outline-none transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-14 p-1 text-charcoal-subtle hover:text-charcoal dark:text-cream-subtle dark:hover:text-cream transition"
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <span className="absolute right-3 text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle px-2 py-0.5 border border-charcoal/10 dark:border-cream/10 bg-canvas dark:bg-obsidian">
              {loading ? '...' : `${articles.length}`}
            </span>
          </div>
        </div>

        {/* Beautiful Centered Discipline / Category Bar */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`px-3 py-1 text-xs uppercase tracking-wider font-medium transition-all border ${
                  active
                    ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage font-bold shadow-sm'
                    : 'bg-canvas-subtle/50 dark:bg-obsidian-subtle/50 text-charcoal-muted dark:text-cream-muted border-charcoal/12 dark:border-cream/12 hover:border-olive/40 dark:hover:border-sage/40 hover:text-charcoal dark:hover:text-cream'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. SECTION HEADER WITH LIGHT MODERN HAIRLINE BORDER */}
      <div className="border-b border-charcoal/10 dark:border-cream/10 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage">
              COSMOBIT Archive
            </span>
            <span className="text-charcoal-subtle dark:text-cream-subtle">•</span>
            <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
              Session 2026-27
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream tracking-tight">
            Articles &amp; Scholarly Papers
          </h1>
        </div>

        <p className="text-xs text-charcoal-muted dark:text-cream-muted max-w-sm sm:text-right">
          Departmental technical essays and research publications from official COSMOBIT volumes.
        </p>
      </div>

      {/* 3. ARTICLES LISTING: SIDE-BY-SIDE MEDIUM-SIZED BLOCK CARDS */}
      {loading ? (
        <div className="text-center py-20 text-charcoal-subtle dark:text-cream-subtle font-mono text-xs">
          Loading published articles...
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-16 border border-charcoal/15 dark:border-cream/15 max-w-md mx-auto p-8 space-y-3 bg-canvas-subtle dark:bg-obsidian-subtle">
          <FileText className="w-7 h-7 text-olive dark:text-sage mx-auto" />
          <h3 className="text-base font-bold text-charcoal dark:text-cream">
            No Articles Found
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted">
            {search ? `No articles match "${search}".` : 'No articles in this category.'}
          </p>
          {search && (
            <button
              onClick={() => { setSearch(''); setCategory('All'); }}
              className="btn-editorial-solid text-xs py-1.5 px-4 mt-2"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {articles.map((art) => {
            const originalImage = getOriginalMagazineImage(art);
            const academicYear = art.issue_academic_year || '2026-27';
            const issueVolume = art.issue_volume || 5;

            return (
              <article
                key={art.id}
                className="flex flex-col justify-between border border-charcoal/12 dark:border-cream/12 bg-canvas-subtle/40 dark:bg-obsidian-subtle/40 hover:border-olive/50 dark:hover:border-sage/50 transition-all duration-200 group overflow-hidden"
              >
                {/* Real Original Magazine Photo (Medium Size, Not Black) */}
                <div className="relative h-48 sm:h-52 w-full bg-canvas-muted dark:bg-obsidian-muted overflow-hidden border-b border-charcoal/10 dark:border-cream/10">
                  <img
                    src={originalImage}
                    alt={art.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  {/* Category Chip Overlay */}
                  <div className="absolute top-3 left-3 px-2 py-0.5 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-[9px] uppercase tracking-wider text-olive dark:text-sage font-bold">
                    {art.category}
                  </div>
                </div>

                {/* Article Block Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    {/* Meta info */}
                    <div className="flex items-center justify-between text-[11px] text-charcoal-subtle dark:text-cream-subtle font-mono">
                      <span>Vol. {issueVolume} • Session {academicYear}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{art.read_time_minutes} min read</span>
                      </span>
                    </div>

                    {/* Title */}
                    <h2 className="text-base sm:text-lg font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors line-clamp-2">
                      <Link to={`/articles/${art.slug}`}>
                        {art.title}
                      </Link>
                    </h2>

                    {/* Excerpt */}
                    <p className="text-xs sm:text-[13px] text-charcoal-muted dark:text-cream-muted leading-relaxed line-clamp-3">
                      {art.excerpt}
                    </p>

                    {search && (
                      <div className="p-1.5 bg-olive/10 dark:bg-sage/10 border border-olive/20 dark:border-sage/20 text-[10px] font-mono text-olive dark:text-sage flex items-center gap-1">
                        <Sparkles className="w-3 h-3 flex-shrink-0" />
                        <span>Matched query "{search}"</span>
                      </div>
                    )}
                  </div>

                  {/* Author Credentials & Actions */}
                  <div className="pt-3 border-t border-charcoal/10 dark:border-cream/10 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-olive/10 dark:bg-sage/10 border border-olive/20 dark:border-sage/20 flex items-center justify-center text-olive dark:text-sage flex-shrink-0">
                        <User className="w-3 h-3" />
                      </div>
                      <div className="truncate">
                        <span className="font-semibold text-charcoal dark:text-cream block truncate text-xs">
                          {art.author_name}
                        </span>
                        <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle block truncate">
                          {art.author_role}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link
                        to={`/articles/${art.slug}`}
                        className="btn-editorial-solid text-xs py-1.5 px-2.5 flex items-center gap-1"
                      >
                        <span>Read</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                      <Link
                        to="/magazine"
                        className="p-1.5 border border-charcoal/15 dark:border-cream/15 text-charcoal-muted hover:text-charcoal dark:text-cream-muted dark:hover:text-cream hover:bg-charcoal/5 dark:hover:bg-cream/5 transition"
                        title="View Magazine"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-olive dark:text-sage" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
