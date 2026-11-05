import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Article, MagazineIssue } from '../types';
import { Clock, Eye, ArrowLeft, BookOpen, Share2, Check } from 'lucide-react';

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
      <div className="space-y-6 border-b editorial-rule pb-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold px-2 py-0.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-olive dark:text-sage">
            {article.category}
          </span>
          {issue && (
            <Link
              to="/magazine"
              className="text-[10px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle hover:text-olive dark:hover:text-sage flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" />
              <span>COSMOBIT Vol. {issue.volume} Issue {issue.issue_number}</span>
            </Link>
          )}
        </div>

        <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-black text-charcoal dark:text-cream leading-[1.05] tracking-tight">
          {article.title}
        </h1>

        <p className="font-serif italic text-lg sm:text-2xl text-charcoal-muted dark:text-cream-muted leading-relaxed">
          {article.excerpt}
        </p>

        {/* Scholar Byline & Reading Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-6 pt-6 border-t editorial-rule text-xs font-mono">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-olive text-canvas dark:bg-sage dark:text-obsidian flex items-center justify-center font-serif font-black text-base">
              {article.author_name.charAt(0)}
            </div>
            <div>
              <span className="font-bold text-charcoal dark:text-cream block font-sans">
                {article.author_name}
              </span>
              <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                {article.author_role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-6 text-charcoal-subtle dark:text-cream-subtle">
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

      {/* Featured Graphic/Cover */}
      {article.cover_image_url && (
        <div className="w-full aspect-[16/9] bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 overflow-hidden">
          <img
            src={article.cover_image_url}
            alt={article.title}
            className="w-full h-full object-cover grayscale-[10%]"
          />
        </div>
      )}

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

      {/* Editorial Colophon Footnote */}
      <div className="p-8 bg-canvas-subtle dark:bg-obsidian-subtle border-t-2 border-olive dark:border-sage mt-16 space-y-3">
        <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage block">
          Editorial Attribution & Archival Registry
        </span>
        <h4 className="font-serif text-lg font-bold text-charcoal dark:text-cream">
          COSMOSPHERE Scholarly Series — Department of CSE, JNNCE
        </h4>
        <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed font-sans">
          All peer submissions undergo rigorous editorial evaluation under the counsel of the COSMOBIT Editorial Directorate and COSMOS Faculty Advisors.
        </p>
      </div>
    </article>
  );
};
