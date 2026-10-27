import React, { useState } from 'react';
import { Modal } from './Modal';
import { Download, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, BookOpen, ExternalLink, CheckCircle } from 'lucide-react';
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
  const [zoom, setZoom] = useState<number>(100);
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

      // Trigger download using server-authorized download URL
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
      title={`COSMOBIT Vol. ${issue.volume} Issue ${issue.issue_number} — Interactive Reader`}
      maxWidth="max-w-5xl"
    >
      {/* Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('real_pdf')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'real_pdf' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Actual PDF Document
          </button>
          <button
            onClick={() => setViewMode('editorial')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'editorial' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Editorial Canvas
          </button>
        </div>

        {viewMode === 'editorial' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-slate-300 px-2">
              Page <span className="text-blue-400 font-bold">{page}</span> of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition shadow-lg shadow-blue-600/20"
          >
            {downloadSuccess ? (
              <>
                <CheckCircle className="w-4 h-4 text-emerald-300" />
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
        <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
          <iframe
            src={`/api/v1/issues/${issue.id}/file`}
            title={issue.title}
            className="w-full h-[600px] border-0 rounded-xl bg-white"
          />
        </div>
      ) : (
        /* Interactive In-App Document Canvas Preview */
        <div className="relative bg-slate-950 rounded-xl border border-slate-800 p-8 flex flex-col items-center justify-center min-h-[500px] overflow-hidden">
        <div
          style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
          className="transition-transform duration-150 w-full max-w-2xl bg-white text-slate-900 rounded-lg shadow-2xl p-10 min-h-[640px] flex flex-col justify-between"
        >
          {page === 1 ? (
            /* Cover Page Simulation */
            <div className="flex flex-col h-full items-center text-center justify-between border-4 border-slate-900 p-6">
              <div className="w-full border-b-2 border-slate-900 pb-4">
                <span className="text-xs font-black uppercase tracking-widest text-slate-600">
                  Jawaharlal Nehru New College of Engineering — Department of CSE
                </span>
                <h1 className="text-4xl font-extrabold tracking-tight text-blue-900 mt-2 font-display">
                  COSMOBIT
                </h1>
                <p className="text-xs text-slate-500 font-mono mt-1">
                  Volume {issue.volume} • Issue {issue.issue_number} • Academic Year {issue.academic_year}
                </p>
              </div>

              <div className="my-8 w-full max-h-64 overflow-hidden rounded border border-slate-300 shadow">
                <img
                  src={issue.cover_image_url}
                  alt={issue.title}
                  className="w-full h-56 object-cover"
                />
              </div>

              <div className="w-full">
                <h2 className="text-xl font-bold text-slate-900 leading-snug">
                  {issue.title}
                </h2>
                {issue.theme && (
                  <p className="text-xs text-slate-600 italic mt-2 border-t pt-2 border-slate-200">
                    Theme: {issue.theme}
                  </p>
                )}
              </div>

              <div className="w-full border-t border-slate-300 pt-3 flex justify-between text-[11px] text-slate-500">
                <span>Editorial Board • COSMOBIT</span>
                <span>CSE Student Forum COSMOS</span>
              </div>
            </div>
          ) : (
            /* Inside Page Content Simulation */
            <div className="flex flex-col h-full justify-between">
              <div className="flex justify-between border-b pb-2 text-xs font-mono text-slate-400">
                <span>COSMOBIT — Vol {issue.volume} Iss {issue.issue_number}</span>
                <span>Page {page}</span>
              </div>

              <div className="my-6 space-y-4 text-xs leading-relaxed text-slate-700">
                <h3 className="text-base font-bold text-slate-900">
                  {page === 2 ? 'Editorial Note' : `Section Dispatch: Chapter ${page - 2}`}
                </h3>
                <p>
                  {page === 2 && issue.editorial_note
                    ? issue.editorial_note
                    : 'This digital edition brings together student research papers, department symposium archives, algorithmic deep dives, and faculty commentaries published under the auspices of the Computer Science and Engineering Department.'}
                </p>
                <div className="p-4 bg-slate-50 border-l-4 border-blue-600 rounded text-slate-800 font-medium">
                  "One Department. Countless Stories. A Connected Community."
                </div>
                <p>
                  Articles in this issue feature peer-reviewed student contributions on agentic workflows, quantum error mitigation, micro-robotics, distributed stream architectures, and alumni profiles.
                </p>
              </div>

              <div className="border-t pt-2 flex justify-between text-[11px] text-slate-400">
                <span>JNNCE Computer Science & Engineering</span>
                <span>COSMOSPHERE Digital Repository</span>
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
        <span>Verified institutional publication • Download count: {issue.download_count}</span>
        <a
          href={issue.pdf_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:underline flex items-center gap-1"
        >
          <span>Open raw PDF file</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </Modal>
  );
};
