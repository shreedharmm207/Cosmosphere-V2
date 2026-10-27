import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Article } from '../types';
import { FileText, Search, Clock, ArrowRight, Tag } from 'lucide-react';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/70 border border-cyan-500/20 text-xs font-semibold text-cyan-400">
          <FileText className="w-3.5 h-3.5" />
          <span>Departmental Publications</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white font-display">
          Articles, Papers & Spotlights
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Explore technical insights, student research breakthroughs, alumni perspectives, and campus commentary curated by the CSE editorial board.
        </p>

        {/* Search Bar */}
        <div className="pt-4 max-w-md mx-auto">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, keyword, or author..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                category === cat
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/20'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-sm">
          Loading articles...
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-20 cosmic-card rounded-2xl max-w-md mx-auto p-8">
          <FileText className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">No articles match your criteria</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((art) => {
            let tags: string[] = [];
            try {
              tags = JSON.parse(art.tags || '[]');
            } catch {
              tags = [];
            }

            return (
              <Link
                key={art.id}
                to={`/articles/${art.slug}`}
                className="cosmic-card rounded-2xl p-6 flex flex-col justify-between group border border-slate-800 hover:border-cyan-500/40"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 text-[10px] font-bold rounded bg-cyan-950/80 border border-cyan-800 text-cyan-300">
                      {art.category}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{art.read_time_minutes} min read</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white font-display leading-snug group-hover:text-cyan-300 transition-colors">
                    {art.title}
                  </h3>

                  <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                    {art.excerpt}
                  </p>

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {tags.slice(0, 3).map((t) => (
                        <span key={t} className="text-[10px] px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <div>
                    <span className="text-slate-200 font-medium block">{art.author_name}</span>
                    <span className="text-slate-500 text-[10px]">{art.author_role}</span>
                  </div>
                  <span className="text-cyan-400 font-semibold flex items-center gap-1 text-[11px] group-hover:translate-x-1 transition-transform">
                    <span>Read</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
