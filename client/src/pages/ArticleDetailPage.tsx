import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Article, MagazineIssue } from '../types';
import { Clock, Eye, Calendar, ArrowLeft, BookOpen, Share2, Check } from 'lucide-react';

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
    return <div className="text-center py-20 text-slate-400 text-sm">Loading article...</div>;
  }

  if (error || !article) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-white">Article Unavailable</h2>
        <p className="text-xs text-slate-400">{error || 'This article could not be loaded.'}</p>
        <Link to="/articles" className="inline-block px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold">
          Return to Articles
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Back button */}
      <div>
        <Link
          to="/articles"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Articles</span>
        </Link>
      </div>

      {/* Header Info */}
      <div className="space-y-4 border-b border-slate-800 pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-cyan-950/80 border border-cyan-800 text-cyan-300">
            {article.category}
          </span>
          {issue && (
            <Link
              to="/magazine"
              className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-blue-950/80 border border-blue-800 text-blue-300 hover:underline flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" />
              <span>COSMOBIT Vol {issue.volume} Iss {issue.issue_number}</span>
            </Link>
          )}
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-white font-display leading-tight">
          {article.title}
        </h1>

        <p className="text-base text-slate-300 leading-relaxed font-medium">
          {article.excerpt}
        </p>

        {/* Author Byline & Stats */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 text-xs text-slate-400 border-t border-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-white text-sm">
              {article.author_name.charAt(0)}
            </div>
            <div>
              <span className="text-white font-semibold block">{article.author_name}</span>
              <span className="text-[11px] text-slate-400">{article.author_role}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{article.read_time_minutes} min read</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span>{article.views_count} views</span>
            </div>
            <button
              onClick={handleShare}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              title="Copy link"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Featured Image */}
      {article.cover_image_url && (
        <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl max-h-[420px]">
          <img src={article.cover_image_url} alt={article.title} className="w-full h-full object-cover" />
        </div>
      )}

      {/* Article Body Content */}
      <div className="text-slate-200 space-y-6 leading-relaxed text-sm sm:text-base font-normal">
        {article.content.split('\n\n').map((paragraph, idx) => {
          if (paragraph.startsWith('### ')) {
            return (
              <h3 key={idx} className="text-lg sm:text-xl font-bold text-white pt-4 font-display">
                {paragraph.replace('### ', '')}
              </h3>
            );
          }
          if (paragraph.startsWith('## ')) {
            return (
              <h2 key={idx} className="text-xl sm:text-2xl font-bold text-white pt-6 border-b border-slate-800 pb-2 font-display">
                {paragraph.replace('## ', '')}
              </h2>
            );
          }
          if (paragraph.startsWith('```')) {
            const cleanCode = paragraph.replace(/```[a-z]*\n?/g, '').trim();
            return (
              <pre key={idx} className="p-4 bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto text-xs font-mono text-blue-300">
                <code>{cleanCode}</code>
              </pre>
            );
          }
          return <p key={idx}>{paragraph}</p>;
        })}
      </div>

      {/* Author Card Footer */}
      <div className="p-6 rounded-2xl cosmic-card border border-slate-800 mt-12 space-y-2">
        <h4 className="text-xs uppercase tracking-wider font-bold text-slate-400">Published Under</h4>
        <p className="text-sm font-semibold text-white">
          COSMOSPHERE — JNNCE Computer Science & Engineering Department
        </p>
        <p className="text-xs text-slate-400 leading-relaxed">
          Student submissions are reviewed and authorized under the supervision of the COSMOBIT Editorial Board and COSMOS Faculty Advisors.
        </p>
      </div>
    </article>
  );
};
