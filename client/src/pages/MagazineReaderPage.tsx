import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { api } from '../services/api';
import { MagazineIssue, Article } from '../types';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  AlertCircle,
  ExternalLink,
  BookOpen,
  List,
  X,
  FileText
} from 'lucide-react';

// Configure pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

interface SearchMatch {
  pageNumber: number;
  snippet: string;
}

export const MagazineReaderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [issue, setIssue] = useState<MagazineIssue | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // PDF Document State
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.2);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showSearchPanel, setShowSearchPanel] = useState<boolean>(false);
  const [showToc, setShowToc] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<any>(null);

  // 1. Load Issue Metadata & Fallback Handling
  useEffect(() => {
    async function fetchIssue() {
      if (!id) return;
      setLoading(true);
      setPdfError(null);
      try {
        const res = await api.getIssueById(id);
        setIssue(res.issue);
        setArticles(res.articles || []);
      } catch (err: any) {
        console.error('Failed to load issue metadata:', err);
        setPdfError('Failed to load issue information. The archive service or network may be temporarily unavailable.');
      } finally {
        setLoading(false);
      }
    }
    fetchIssue();
  }, [id]);

  // 2. Load PDF into pdfjs-dist
  useEffect(() => {
    if (!issue) return;

    let isMounted = true;
    const resolvedPdfUrl = issue.pdf_url?.startsWith('http') || issue.pdf_url?.startsWith('/')
      ? issue.pdf_url
      : `/api/v1/issues/${issue.id}/file`;

    // Attempt loading via primary URL, then fallback to backend file stream
    const loadPdf = async () => {
      try {
        setPdfError(null);
        const loadingTask = pdfjsLib.getDocument({
          url: resolvedPdfUrl,
          cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/cmaps/`,
          cMapPacked: true,
        });

        const doc = await loadingTask.promise;
        if (!isMounted) return;

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      } catch (err: any) {
        console.warn('Primary PDF load failed, attempting local fallback stream:', err);
        try {
          // Fallback to local server stream
          const fallbackTask = pdfjsLib.getDocument({
            url: `/api/v1/issues/${issue.id}/file`,
            cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/cmaps/`,
            cMapPacked: true,
          });
          const doc = await fallbackTask.promise;
          if (!isMounted) return;

          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setCurrentPage(1);
        } catch (innerErr: any) {
          console.error('All PDF load strategies exhausted:', innerErr);
          if (isMounted) {
            setPdfError(innerErr.message || 'Could not render PDF document directly in browser.');
          }
        }
      }
    };

    loadPdf();

    return () => {
      isMounted = false;
    };
  }, [issue]);

  // 3. Render Current Page onto HTML5 Canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let isMounted = true;

    async function renderPage() {
      try {
        setRenderingPage(true);

        // Cancel previous render if still in flight
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(currentPage);
        if (!isMounted) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const context = canvas.getContext('2d');
        if (!context) return;

        const viewport = page.getViewport({ scale });
        const pixelRatio = window.devicePixelRatio || 1;

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;

        await task.promise;
        if (isMounted) {
          setRenderingPage(false);
          renderTaskRef.current = null;
        }
      } catch (err: any) {
        if (err.name !== 'RenderingCancelledException') {
          console.error('Error rendering page:', err);
        }
        if (isMounted) {
          setRenderingPage(false);
        }
      }
    }

    renderPage();

    return () => {
      isMounted = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, [pdfDoc, currentPage, scale]);

  // 4. In-Browser Client-Side Text Search across all pages (Zero Backend Cost)
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfDoc || !searchQuery.trim()) return;

    setIsSearching(true);
    setShowSearchPanel(true);
    setSearchResults([]);

    const query = searchQuery.toLowerCase().trim();
    const matches: SearchMatch[] = [];

    try {
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();
        const text = textContent.items.map((i: any) => i.str).join(' ');

        const matchIdx = text.toLowerCase().indexOf(query);
        if (matchIdx !== -1) {
          // Extract full sentence / contextual paragraph around the match
          const start = Math.max(0, matchIdx - 120);
          const end = Math.min(text.length, matchIdx + query.length + 200);
          const snippet = (start > 0 ? '… ' : '') + text.substring(start, end).trim() + (end < text.length ? ' …' : '');

          matches.push({
            pageNumber: p,
            snippet,
          });
        }
      }
      setSearchResults(matches);
    } catch (err) {
      console.error('Error executing in-browser search:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleDownload = async () => {
    if (!issue) return;
    try {
      await api.registerIssueDownload(issue.id);
    } catch (e) {
      // Non-blocking download registration
    }
    const downloadUrl = issue.pdf_url?.startsWith('http') || issue.pdf_url?.startsWith('/')
      ? issue.pdf_url
      : `/api/v1/issues/${issue.id}/file`;

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `COSMOBIT_Vol${issue.volume}_Issue${issue.issue_number}.pdf`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 bg-canvas dark:bg-obsidian text-charcoal dark:text-cream font-mono text-sm">
        <div className="space-y-3 text-center">
          <BookOpen className="w-8 h-8 text-olive dark:text-sage animate-pulse mx-auto" />
          <p>Initialising Zero-Cost Archival Reader...</p>
        </div>
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="min-h-screen max-w-4xl mx-auto px-4 py-20 text-center space-y-6">
        <AlertCircle className="w-12 h-12 text-ochre mx-auto" />
        <h2 className="font-serif text-3xl font-bold">Edition Not Found</h2>
        <p className="text-sm font-sans text-charcoal-muted dark:text-cream-muted">
          The requested magazine issue could not be located in the repository.
        </p>
        <button onClick={() => navigate('/magazine')} className="btn-editorial-solid">
          Return to Magazine Archive
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas dark:bg-obsidian text-charcoal dark:text-cream flex flex-col">
      {/* Top Editorial Control Header */}
      <header className="sticky top-0 z-40 bg-canvas/95 dark:bg-obsidian/95 backdrop-blur-md border-b editorial-rule px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Back & Issue Identity */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/magazine')}
            className="p-2 border border-charcoal/15 dark:border-cream/15 hover:bg-charcoal/10 dark:hover:bg-cream/10 transition text-charcoal dark:text-cream"
            title="Back to Archive"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase font-bold text-olive dark:text-sage tracking-widest">
                COSMOBIT Vol. {issue.volume} • Issue {issue.issue_number}
              </span>
              <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                Session {issue.academic_year}
              </span>
            </div>
            <h1 className="font-serif text-lg sm:text-xl font-bold leading-tight truncate max-w-md">
              {issue.title}
            </h1>
          </div>
        </div>

        {/* Center: Search Bar */}
        <div className="flex-1 max-w-md min-w-[240px]">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across all pages..."
              className="w-full bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 dark:border-cream/20 pl-9 pr-20 py-1.5 text-xs font-sans text-charcoal dark:text-cream focus:outline-none focus:border-olive dark:focus:border-sage transition"
            />
            <Search className="w-4 h-4 text-charcoal-subtle dark:text-cream-subtle absolute left-2.5 pointer-events-none" />
            <button
              type="submit"
              disabled={isSearching || !searchQuery.trim()}
              className="absolute right-1 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-olive dark:bg-sage text-canvas dark:text-obsidian disabled:opacity-50"
            >
              {isSearching ? '...' : 'Find'}
            </button>
          </form>
        </div>

        {/* Right: Zoom & Navigation Tools */}
        <div className="flex items-center gap-2">
          {articles.length > 0 && (
            <button
              onClick={() => setShowToc(!showToc)}
              className={`p-2 border transition flex items-center gap-1.5 text-xs font-mono ${
                showToc
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-transparent font-bold'
                  : 'border-charcoal/15 dark:border-cream/15 hover:bg-charcoal/10 dark:hover:bg-cream/10'
              }`}
              title="Table of Contents"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Index</span>
            </button>
          )}

          <div className="flex items-center border border-charcoal/15 dark:border-cream/15">
            <button
              onClick={() => setScale((s) => Math.max(0.6, s - 0.2))}
              className="p-2 hover:bg-charcoal/10 dark:hover:bg-cream/10 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono px-2 text-charcoal-subtle dark:text-cream-subtle">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => setScale((s) => Math.min(2.5, s + 0.2))}
              className="p-2 hover:bg-charcoal/10 dark:hover:bg-cream/10 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {issue.gdrive_url && (
            <a
              href={issue.gdrive_url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 border border-olive/30 dark:border-sage/30 hover:bg-olive/10 transition flex items-center gap-1.5 text-xs font-mono text-olive dark:text-sage"
              title="Open Original on Google Drive"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden md:inline">Drive ↗</span>
            </a>
          )}

          <button
            onClick={handleDownload}
            className="p-2 border border-charcoal/15 dark:border-cream/15 hover:bg-charcoal/10 dark:hover:bg-cream/10 transition"
            title="Download PDF"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Reader Viewport with Side Panels */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Table of Contents Drawer */}
        {showToc && (
          <aside className="w-80 border-r editorial-rule bg-canvas-subtle dark:bg-obsidian-subtle p-6 overflow-y-auto space-y-4 shrink-0 z-30">
            <div className="flex items-center justify-between pb-3 border-b editorial-rule">
              <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-olive dark:text-sage">
                Table of Contents
              </h3>
              <button onClick={() => setShowToc(false)} className="p-1 text-charcoal-subtle hover:text-charcoal dark:text-cream-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {articles.map((art, idx) => (
                <div
                  key={art.id}
                  className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 space-y-1 hover:border-olive/50 transition cursor-pointer"
                  onClick={() => {
                    // Jump to estimated page or article
                    setCurrentPage(Math.min(numPages, 3 + idx * 3));
                    setShowToc(false);
                  }}
                >
                  <span className="text-[10px] font-mono text-olive dark:text-sage font-bold uppercase">
                    {art.category || 'Article'}
                  </span>
                  <h4 className="font-serif text-xs font-bold leading-snug line-clamp-2">
                    {art.title}
                  </h4>
                  <p className="text-[10px] font-sans text-charcoal-subtle dark:text-cream-subtle">
                    By {art.author_name}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Search Results Drawer */}
        {showSearchPanel && (
          <aside className="w-80 border-r editorial-rule bg-canvas-subtle dark:bg-obsidian-subtle p-6 overflow-y-auto space-y-4 shrink-0 z-30">
            <div className="flex items-center justify-between pb-3 border-b editorial-rule">
              <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-olive dark:text-sage">
                Search Matches ({searchResults.length})
              </h3>
              <button onClick={() => setShowSearchPanel(false)} className="p-1 text-charcoal-subtle hover:text-charcoal dark:text-cream-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>
            {isSearching ? (
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle py-8 text-center animate-pulse">
                Scanning pages via pdfjs...
              </p>
            ) : searchResults.length === 0 ? (
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle py-8 text-center">
                No matching text found for "{searchQuery}".
              </p>
            ) : (
              <div className="space-y-3">
                {searchResults.map((m, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setCurrentPage(m.pageNumber);
                    }}
                    className={`w-full text-left p-3 border text-xs space-y-1.5 transition ${
                      currentPage === m.pageNumber
                        ? 'border-olive dark:border-sage bg-olive/10 dark:bg-sage/10'
                        : 'border-charcoal/10 dark:border-cream/10 bg-canvas dark:bg-obsidian hover:border-charcoal/30'
                    }`}
                  >
                    <span className="text-[10px] font-mono font-bold text-olive dark:text-sage block">
                      Folio / Page {m.pageNumber}
                    </span>
                    <p className="font-sans text-[11px] text-charcoal-muted dark:text-cream-muted leading-relaxed">
                      {m.snippet}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* Canvas Display Viewport */}
        <main className="flex-1 overflow-auto p-4 sm:p-8 flex flex-col items-center justify-start bg-canvas dark:bg-obsidian">
          {pdfError ? (
            /* Graceful Error Boundary: Cloud & Network Resilient Fallback */
            <div className="max-w-2xl w-full my-auto border border-dashed border-ochre/40 bg-ochre/5 p-8 sm:p-12 space-y-6 text-center">
              <AlertCircle className="w-10 h-10 text-ochre mx-auto" />
              <div className="space-y-2">
                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">
                  In-Browser Canvas Reader Unavailable
                </h3>
                <p className="font-sans text-xs text-charcoal-muted dark:text-cream-muted max-w-md mx-auto leading-relaxed">
                  The PDF document cannot be parsed in-browser due to local security or sandbox stream policies ({pdfError}).
                  However, you can still access the complete edition immediately through our zero-cost redundant fallbacks:
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button onClick={handleDownload} className="btn-editorial-solid">
                  <Download className="w-4 h-4" />
                  <span>Download Complete PDF</span>
                </button>
                <a
                  href={`https://docs.google.com/viewer?url=${encodeURIComponent(window.location.origin + `/api/v1/issues/${issue.id}/file`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-editorial-outline inline-flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open via External Web Viewer</span>
                </a>
              </div>

              {articles.length > 0 && (
                <div className="pt-6 border-t border-charcoal/10 dark:border-cream/10 text-left space-y-3">
                  <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-olive dark:text-sage">
                    Extracted Archival Articles in this Edition
                  </h4>
                  <div className="grid grid-cols-1 gap-2">
                    {articles.map((art) => (
                      <Link
                        key={art.id}
                        to={`/articles/${art.slug}`}
                        className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 flex items-center justify-between hover:border-olive transition text-xs"
                      >
                        <span className="font-serif font-bold text-charcoal dark:text-cream">{art.title}</span>
                        <span className="text-[10px] font-mono text-charcoal-subtle">By {art.author_name} &rarr;</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Active PDF Page Canvas */
            <div className="relative shadow-xl transition-all">
              {renderingPage && (
                <div className="absolute inset-0 bg-canvas/40 dark:bg-obsidian/40 backdrop-blur-[1px] flex items-center justify-center z-10">
                  <span className="px-3 py-1 bg-charcoal text-cream dark:bg-cream dark:text-obsidian text-xs font-mono font-bold uppercase tracking-widest">
                    Rendering Folio {currentPage}...
                  </span>
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="bg-white border border-charcoal/20 dark:border-cream/20 max-w-full"
              />
            </div>
          )}
        </main>
      </div>

      {/* Bottom Floating Folio Navigation Controls */}
      {!pdfError && numPages > 0 && (
        <footer className="sticky bottom-0 z-40 bg-canvas/95 dark:bg-obsidian/95 backdrop-blur-md border-t editorial-rule px-4 py-3 flex items-center justify-center gap-4">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1 || renderingPage}
            className="p-2 border border-charcoal/15 dark:border-cream/15 hover:bg-charcoal/10 dark:hover:bg-cream/10 disabled:opacity-40 transition"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span>Folio</span>
            <input
              type="number"
              min={1}
              max={numPages}
              value={currentPage}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (val >= 1 && val <= numPages) {
                  setCurrentPage(val);
                }
              }}
              className="w-12 text-center bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 dark:border-cream/20 py-1 text-xs font-bold text-olive dark:text-sage focus:outline-none"
            />
            <span className="text-charcoal-subtle dark:text-cream-subtle">of {numPages}</span>
          </div>

          <button
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages || renderingPage}
            className="p-2 border border-charcoal/15 dark:border-cream/15 hover:bg-charcoal/10 dark:hover:bg-cream/10 disabled:opacity-40 transition"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </footer>
      )}
    </div>
  );
};
