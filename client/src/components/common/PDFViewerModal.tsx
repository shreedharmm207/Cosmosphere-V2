import React, { useState } from 'react';
import { Modal } from './Modal';
import { Download, ChevronLeft, ChevronRight, ExternalLink, CheckCircle } from 'lucide-react';
import { MagazineIssue } from '../../types';
import { api } from '../../services/api';

interface PDFViewerModalProps {
  issue: MagazineIssue | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PDFViewerModal: React.FC<PDFViewerModalProps> = ({ issue, isOpen, onClose }) => {
  const [viewMode, setViewMode] = useState<'real_pdf' | 'editorial'>('real_pdf');
  const [page, setPage] = useState<number>(1);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);

  if (!issue) return null;

  const totalPages = 28;

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const res = await api.registerIssueDownload(issue.id);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);

      const link = document.createElement('a');
      link.href = res.downloadUrl || `/api/v1/issues/${issue.id}/file`;
      link.download = `COSMOBIT-Vol${issue.volume}-Iss${issue.issue_number}.pdf`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      console.error('Download registration failed:', err);
      alert(err.message || 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`COSMOBIT Vol. ${issue.volume} Issue ${issue.issue_number} — Archival Reader`}
      maxWidth="max-w-5xl"
    >
      {/* Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('real_pdf')}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              viewMode === 'real_pdf'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'bg-canvas dark:bg-obsidian text-charcoal dark:text-cream border border-charcoal/15 dark:border-cream/15'
            }`}
          >
            PDF Document
          </button>
          <button
            onClick={() => setViewMode('editorial')}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              viewMode === 'editorial'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'bg-canvas dark:bg-obsidian text-charcoal dark:text-cream border border-charcoal/15 dark:border-cream/15'
            }`}
          >
            Editorial Folio
          </button>
        </div>

        {viewMode === 'editorial' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 disabled:opacity-40 text-charcoal dark:text-cream"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-charcoal dark:text-cream px-2">
              Folio <span className="text-olive dark:text-sage font-bold">{page}</span> / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 disabled:opacity-40 text-charcoal dark:text-cream"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="btn-editorial-solid"
          >
            {downloadSuccess ? (
              <>
                <CheckCircle className="w-4 h-4" />
                <span>Downloaded!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Issue PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {viewMode === 'real_pdf' ? (
        /* Real PDF Viewer */
        <div className="bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 overflow-hidden">
          <iframe
            src={`/api/v1/issues/${issue.id}/file`}
            title={issue.title}
            className="w-full h-[600px] border-0 bg-white"
          />
        </div>
      ) : (
        /* Interactive In-App Document Canvas Preview */
        <div className="relative bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 p-8 flex flex-col items-center justify-center min-h-[500px]">
          <div className="w-full max-w-2xl bg-canvas-surface dark:bg-obsidian-surface text-charcoal dark:text-cream border border-charcoal/20 dark:border-cream/20 p-10 min-h-[640px] flex flex-col justify-between">
            {page === 1 ? (
              /* Cover Page Simulation */
              <div className="flex flex-col h-full items-center text-center justify-between border-2 border-charcoal dark:border-cream p-6">
                <div className="w-full border-b border-charcoal dark:border-cream pb-4">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-olive dark:text-sage">
                    Jawaharlal Nehru National College of Engineering — Department of CSE
                  </span>
                  <h1 className="font-serif text-4xl sm:text-5xl font-black tracking-tight text-charcoal dark:text-cream mt-3">
                    COSMOBIT
                  </h1>
                  <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                    Volume {issue.volume} • Issue {issue.issue_number} • Academic Year {issue.academic_year}
                  </p>
                </div>

                <div className="my-6 w-full max-h-64 overflow-hidden border border-charcoal/20 dark:border-cream/20">
                  <img
                    src={issue.cover_image_url}
                    alt={issue.title}
                    className="w-full h-56 object-cover grayscale-[10%]"
                  />
                </div>

                <div className="w-full">
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-charcoal dark:text-cream leading-snug">
                    {issue.title}
                  </h2>
                  {issue.theme && (
                    <p className="font-serif italic text-xs text-olive dark:text-sage mt-2 border-t editorial-rule pt-2">
                      Theme: “{issue.theme}”
                    </p>
                  )}
                </div>

                <div className="w-full border-t editorial-rule pt-3 flex justify-between text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                  <span>COSMOBIT Publication</span>
                  <span>Session {issue.academic_year || '2026-27'}</span>
                </div>
              </div>
            ) : (
              /* Inside Page Content Simulation */
              <div className="flex flex-col h-full justify-between">
                <div className="flex justify-between border-b editorial-rule pb-2 text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                  <span>COSMOBIT — Vol. {issue.volume} Issue {issue.issue_number}</span>
                  <span>Folio {page}</span>
                </div>

                <div className="my-6 space-y-4 text-xs leading-relaxed text-charcoal-muted dark:text-cream-muted font-sans">
                  <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream">
                    {page === 2 ? 'Editorial Preface' : `Section Dispatch: Chapter ${page - 2}`}
                  </h3>
                  <p>
                    {page === 2 && issue.editorial_note
                      ? issue.editorial_note
                      : 'This digital edition chronicles student research manuscripts, departmental symposium proceedings, algorithmic inquiries, and faculty retrospectives published under the auspices of the Computer Science and Engineering Department.'}
                  </p>
                  <blockquote className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-2 border-olive dark:border-sage text-charcoal dark:text-cream font-serif italic text-sm">
                    “One Department. Countless Stories. An Intellectual Commons.”
                  </blockquote>
                  <p>
                    Contributions in this folio represent peer-reviewed work on distributed consensus, neuro-symbolic reasoning, compiler optimizations, and collegiate development projects.
                  </p>
                </div>

                <div className="border-t editorial-rule pt-2 flex justify-between text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                  <span>JNNCE Computer Science & Engineering</span>
                  <span>COSMOSPHERE Archival System</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle pt-2 border-t editorial-rule">
        <span>Verified institutional publication • Download count: {issue.download_count}</span>
        <a
          href={issue.pdf_url}
          target="_blank"
          rel="noopener noreferrer"
          className="link-editorial text-xs"
        >
          <span>Open raw PDF stream</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </Modal>
  );
};
