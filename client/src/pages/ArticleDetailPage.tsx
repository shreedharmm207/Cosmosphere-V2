import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Article, MagazineIssue } from '../types';
import { Clock, Eye, ArrowLeft, BookOpen, Share2, Check } from 'lucide-react';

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

export const ArticleDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [issue, setIssue] = useState<MagazineIssue | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    async function loadArticle() {
      if (!slug) return;
      try {
        const res = await api.getArticleBySlug(slug);
        setArticle(res.article);
        if (res.issue) setIssue(res.issue);
      } catch (err: any) {
        setError(err.message || 'Article not found');
      } finally {
        setLoading(false);
      }
    }
    loadArticle();
  }, [slug]);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="text-center py-24 text-charcoal-subtle dark:text-cream-subtle font-mono text-sm">
        Opening scholarly dispatch...
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="max-w-2xl mx-auto py-24 px-4 text-center space-y-6">
        <h2 className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
          Dispatch Unavailable
        </h2>
        <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
          {error || 'This article could not be retrieved from the departmental archive.'}
        </p>
        <Link to="/articles" className="btn-editorial-solid">
          Return to Article Index
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-12">
      {/* Editorial Navigation */}
      <div>
        <Link
          to="/articles"
          className="link-editorial text-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Dispatches Archive</span>
        </Link>
      </div>

      {/* Header Info */}
      <div className="space-y-6 border-b border-charcoal/10 dark:border-cream/10 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold px-2 py-0.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-olive dark:text-sage">
            {article.category}
          </span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Academic Session 2026-27
          </span>
          {issue && (
            <Link
              to={`/magazines/${issue.id}`}
              className="text-[10px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle hover:text-olive dark:hover:text-sage flex items-center gap-1 border-l border-charcoal/15 dark:border-cream/15 pl-3"
            >
              <BookOpen className="w-3 h-3" />
              <span>COSMOBIT Vol. {issue.volume} • Issue {issue.issue_number}</span>
            </Link>
          )}
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal dark:text-cream leading-tight tracking-tight">
          {article.title}
        </h1>

        <p className="font-serif italic text-base sm:text-xl text-charcoal-muted dark:text-cream-muted leading-relaxed">
          {article.excerpt}
        </p>

        {/* Scholar Byline & Reading Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-6 pt-6 border-t border-charcoal/10 dark:border-cream/10 text-xs font-mono">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-olive text-canvas dark:bg-sage dark:text-obsidian flex items-center justify-center font-serif font-bold text-sm">
              {article.author_name.charAt(0)}
            </div>
            <div>
              <span className="font-bold text-charcoal dark:text-cream block font-sans">
                {article.author_name}
              </span>
              <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                {article.author_role} • Dept. of CSE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-5 text-charcoal-subtle dark:text-cream-subtle">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{article.read_time_minutes} min read</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              <span>{article.views_count} views</span>
            </div>
            <button
              onClick={handleShare}
              className="px-2.5 py-1 border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream hover:bg-charcoal/5 dark:hover:bg-cream/5 transition flex items-center gap-1"
              title="Copy share link"
            >
              {copied ? <Check className="w-3 h-3 text-olive dark:text-sage" /> : <Share2 className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Original Magazine Plate */}
      <div className="w-full aspect-[16/9] max-h-[460px] bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 overflow-hidden relative">
        <img
          src={getOriginalMagazineImage(article)}
          alt={article.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 left-3 px-2 py-0.5 bg-canvas/90 dark:bg-obsidian/90 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-[9px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold">
          Original COSMOBIT Publication Plate
        </div>
      </div>

      {/* Article Body Content */}
      <div className="text-charcoal dark:text-cream space-y-6 leading-relaxed text-base sm:text-lg font-sans font-normal pt-4">
        {article.content.split('\n\n').map((paragraph, idx) => {
          if (paragraph.startsWith('### ')) {
            return (
              <h3 key={idx} className="font-serif text-2xl sm:text-3xl font-bold text-charcoal dark:text-cream pt-6 pb-2">
                {paragraph.replace('### ', '')}
              </h3>
            );
          }
          if (paragraph.startsWith('## ')) {
            return (
              <h2 key={idx} className="font-serif text-3xl sm:text-4xl font-bold text-charcoal dark:text-cream pt-10 pb-3 border-b editorial-rule">
                {paragraph.replace('## ', '')}
              </h2>
            );
          }
          if (paragraph.startsWith('```')) {
            const cleanCode = paragraph.replace(/```[a-z]*\n?/g, '').trim();
            return (
              <pre key={idx} className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 overflow-x-auto text-xs font-mono text-olive dark:text-sage">
                <code>{cleanCode}</code>
              </pre>
            );
          }
          // Apply drop cap to the very first regular paragraph
          return (
            <p key={idx} className={idx === 0 ? 'drop-cap leading-relaxed text-lg sm:text-xl' : 'leading-relaxed'}>
              {paragraph}
            </p>
          );
        })}
      </div>

      {/* Article Footer Navigation */}
      <div className="pt-8 border-t border-charcoal/10 dark:border-cream/10 mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-charcoal-subtle dark:text-cream-subtle">
        <span>COSMOBIT Publication • Session 2026-27</span>
        <Link to="/articles" className="link-editorial text-xs">
          <span>&larr; Back to all articles</span>
        </Link>
      </div>
    </article>
  );
};
