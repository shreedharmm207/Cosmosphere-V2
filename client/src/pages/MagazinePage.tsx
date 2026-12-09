import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { MagazineIssue } from '../types';
import { PDFViewerModal } from '../components/common/PDFViewerModal';
import { BookOpen, Download, Calendar, ArrowRight, ExternalLink } from 'lucide-react';

export const MagazinePage: React.FC = () => {
  const navigate = useNavigate();
  const [issues, setIssues] = useState<MagazineIssue[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedIssue, setSelectedIssue] = useState<MagazineIssue | null>(null);
  const [selectedYear, setSelectedYear] = useState<string>('All');

  useEffect(() => {
    async function loadIssues() {
      try {
        const res = await api.getIssues();
        setIssues(res.issues);
      } catch (err) {
        console.error('Failed to load issues:', err);
      } finally {
        setLoading(false);
      }
    }
    loadIssues();
  }, []);

  const years = ['All', ...Array.from(new Set(issues.map((i) => i.academic_year || '2026-27')))];
  const filtered = selectedYear === 'All' ? issues : issues.filter((i) => (i.academic_year || '2026-27') === selectedYear);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12 animate-fadeIn">
      {/* Editorial Page Header with Modern Dividing Border */}
      <div className="border-b border-charcoal/10 dark:border-cream/10 pb-8 space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage">
            COSMOBIT Archive &amp; Repository
          </span>
          <span className="h-px w-8 bg-charcoal/20 dark:bg-cream/20"></span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Academic Session 2026-27
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8">
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal dark:text-cream tracking-tight leading-snug">
              Departmental Magazine Publications &amp; Volumes
            </h1>
          </div>
          <div className="lg:col-span-4">
            <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal">
              COSMOBIT is the official technical and cultural periodical of the Computer Science and Engineering Department at JNNCE. Preserving student scholarship, innovations, and departmental memory.
            </p>
          </div>
        </div>

        {/* Academic Year Filter Bar - Clean architectural tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-4">
          <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-charcoal-subtle dark:text-cream-subtle mr-2">
            Filter Session:
          </span>
          {years.map((year) => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
                selectedYear === year
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold shadow-sm'
                  : 'bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal dark:text-cream hover:bg-charcoal/10 dark:hover:bg-cream/10 border border-charcoal/15 dark:border-cream/15'
              }`}
            >
              {year === 'All' ? 'All Editions' : `Session ${year}`}
            </button>
          ))}
        </div>
      </div>

      {/* Issues Catalog */}
      {loading ? (
        <div className="text-center py-20 text-charcoal-subtle dark:text-cream-subtle font-mono text-xs">
          Retrieving archival editions...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 border border-charcoal/15 dark:border-cream/15 max-w-lg mx-auto p-8 space-y-3 bg-canvas-subtle dark:bg-obsidian-subtle">
          <BookOpen className="w-7 h-7 text-olive dark:text-sage mx-auto" />
          <h3 className="font-serif text-base font-bold text-charcoal dark:text-cream">
            No Archival Editions Found
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans">
            No published editions correspond to the selected session filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10">
          {filtered.map((issue) => (
            <div
              key={issue.id}
              className="flex flex-col justify-between p-6 border border-charcoal/12 dark:border-cream/12 bg-canvas-subtle/40 dark:bg-obsidian-subtle/40 hover:border-olive/40 dark:hover:border-sage/40 transition-colors group"
            >
              {/* Reduced book folio cover container */}
              <div className="relative aspect-[3/4] max-w-[210px] w-full mx-auto bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 p-2 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                <img
                  src={issue.cover_image_url}
                  alt={issue.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute top-3 right-3">
                  <span className={`px-2 py-0.5 text-[9px] font-mono uppercase tracking-widest font-bold ${
                    issue.status === 'published'
                      ? 'bg-canvas/90 dark:bg-obsidian/90 text-olive dark:text-sage border border-olive/30 dark:border-sage/30'
                      : 'bg-canvas/90 dark:bg-obsidian/90 text-ochre border border-ochre/30'
                  }`}>
                    {issue.status}
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 p-2 bg-canvas/95 dark:bg-obsidian/95 backdrop-blur-sm border border-charcoal/10 dark:border-cream/10 text-xs font-mono">
                  <span className="text-charcoal dark:text-cream font-bold block text-[11px]">
                    Vol. {issue.volume} • Issue {issue.issue_number}
                  </span>
                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                    Session {issue.academic_year || '2026-27'}
                  </span>
                </div>
              </div>

              {/* Publication Details */}
              <div className="space-y-3 flex-1 flex flex-col justify-between pt-5">
                <div className="space-y-2">
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-charcoal dark:text-cream leading-snug group-hover:text-olive dark:group-hover:text-sage transition-colors">
                    {issue.title}
                  </h3>

                  {issue.theme && (
                    <p className="font-serif italic text-xs sm:text-sm text-olive dark:text-sage">
                      Theme: “{issue.theme}”
                    </p>
                  )}

                  <p className="font-sans text-xs text-charcoal-muted dark:text-cream-muted line-clamp-3 leading-relaxed">
                    {issue.editorial_note || 'Official annual compilation of student engineering essays, faculty notes, and departmental research.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-charcoal/10 dark:border-cream/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      onClick={() => navigate(`/magazines/${issue.id}`)}
                      className="btn-editorial-solid flex-1 text-xs py-2"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Read Volume</span>
                    </button>
                    <button
                      onClick={() => setSelectedIssue(issue)}
                      className="btn-editorial-outline px-3 py-2"
                      title="Quick Preview & Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                  {issue.gdrive_url && (
                    <a
                      href={issue.gdrive_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full text-center py-1.5 px-3 border border-olive/30 dark:border-sage/30 hover:bg-olive/10 text-[10px] font-mono uppercase tracking-wider text-olive dark:text-sage flex items-center justify-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Read on Google Drive ↗</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PDF Viewer */}
      <PDFViewerModal
        issue={selectedIssue}
        isOpen={!!selectedIssue}
        onClose={() => setSelectedIssue(null)}
      />
    </div>
  );
};
