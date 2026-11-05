import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Article } from '../types';
import { Search, Clock, ArrowRight, FileText } from 'lucide-react';

const CATEGORIES = [
  'All',
  'Technical',
  'Research',
  'Campus Life',
  'Alumni Spotlight',
  'Creative',
  'Editorial',
];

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
        setArticles(res.articles);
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16">
      {/* Editorial Header */}
      <div className="border-b editorial-rule pb-12 space-y-6">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
            COSMOBIT Dispatch & Intel
          </span>
          <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Essays, Papers & Commentaries
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-black text-charcoal dark:text-cream tracking-tight leading-[1.05]">
              Essays, Research & Dispatches
            </h1>
          </div>
          <div className="lg:col-span-4">
            <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
              Peer-reviewed technical inquiries, student innovation treatises, faculty retrospectives, and commentary curated by the CSE editorial board.
            </p>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="pt-6 space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-subtle dark:text-cream-subtle" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search essays by keyword, topic, or scholar..."
              className="w-full pl-10 pr-4 py-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream placeholder:text-charcoal-subtle/60 dark:placeholder:text-cream-subtle/60 text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle mr-2">
              Topic:
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
                  category === cat
                    ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                    : 'bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal dark:text-cream hover:bg-charcoal/10 dark:hover:bg-cream/10 border border-charcoal/15 dark:border-cream/15'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Articles Feed: Magazine Broadsheet Layout */}
      {loading ? (
        <div className="text-center py-24 text-charcoal-subtle dark:text-cream-subtle font-mono text-sm">
          Indexing dispatches...
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-24 border border-dashed editorial-rule max-w-lg mx-auto p-12 space-y-3">
          <FileText className="w-8 h-8 text-olive dark:text-sage mx-auto" />
          <h3 className="font-serif text-lg font-bold text-charcoal dark:text-cream">
            No Published Dispatches Found
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans">
            No articles match the current search or category query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12 lg:gap-16">
          {articles.map((art) => {
            let tags: string[] = [];
            try {
              tags = JSON.parse(art.tags || '[]');
            } catch {
              tags = [];
            }

            return (
              <article
                key={art.id}
                className="flex flex-col justify-between space-y-5 group"
              >
                {art.cover_image_url && (
                  <div className="aspect-[16/10] bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 overflow-hidden">
                    <img
                      src={art.cover_image_url}
                      alt={art.title}
                      className="w-full h-full object-cover grayscale-[15%] group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                )}

                <div className="space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="uppercase tracking-widest font-bold text-olive dark:text-sage">
                        {art.category}
                      </span>
                      <span className="text-charcoal-subtle dark:text-cream-subtle flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{art.read_time_minutes} min read</span>
                      </span>
                    </div>

                    <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors">
                      <Link to={`/articles/${art.slug}`}>
                        {art.title}
                      </Link>
                    </h3>

                    <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted line-clamp-3 leading-relaxed font-normal">
                      {art.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t editorial-rule flex items-center justify-between text-xs font-mono">
                    <div>
                      <span className="font-bold text-charcoal dark:text-cream block">
                        {art.author_name}
                      </span>
                      <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                        {art.author_role}
                      </span>
                    </div>
                    <Link
                      to={`/articles/${art.slug}`}
                      className="link-editorial text-xs"
                    >
                      <span>Read Essay</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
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
