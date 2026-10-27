import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { MagazineIssue } from '../types';
import { PDFViewerModal } from '../components/common/PDFViewerModal';
import { BookOpen, Download, Calendar, Layers, Sparkles } from 'lucide-react';

export const MagazinePage: React.FC = () => {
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

  const years = ['All', ...Array.from(new Set(issues.map((i) => i.academic_year)))];
  const filtered = selectedYear === 'All' ? issues : issues.filter((i) => i.academic_year === selectedYear);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-500/20 text-xs font-semibold text-blue-400">
          <BookOpen className="w-3.5 h-3.5" />
          <span>COSMOBIT Repository</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white font-display">
          Departmental Magazine Library
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          COSMOBIT is the official technical and cultural periodical of the Computer Science and Engineering Department at JNNCE. Read digital editions or download archived PDF issues.
        </p>

        {/* Academic Year Filter */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
          {years.map((year) => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedYear === year
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {year === 'All' ? 'All Academic Years' : `Session ${year}`}
            </button>
          ))}
        </div>
      </div>

      {/* Issues Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-sm">
          Loading COSMOBIT library...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 cosmic-card rounded-2xl max-w-md mx-auto p-8">
          <BookOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">No issues found for this filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((issue) => (
            <div
              key={issue.id}
              className="cosmic-card rounded-2xl overflow-hidden flex flex-col justify-between group border border-slate-800 hover:border-blue-500/40"
            >
              {/* Cover Art */}
              <div className="relative h-64 overflow-hidden bg-slate-950">
                <img
                  src={issue.cover_image_url}
                  alt={issue.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                <div className="absolute top-3 right-3">
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    issue.status === 'published' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800' : 'bg-amber-950/80 text-amber-400 border border-amber-800'
                  }`}>
                    {issue.status}
                  </span>
                </div>
                <div className="absolute bottom-3 left-4 right-4">
                  <span className="text-[11px] font-mono text-blue-300 font-bold">
                    Volume {issue.volume} • Issue {issue.issue_number}
                  </span>
                </div>
              </div>

              {/* Details */}
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                    <span>Academic Year: {issue.academic_year}</span>
                  </div>

                  <h3 className="text-lg font-bold text-white font-display leading-snug group-hover:text-blue-300 transition-colors">
                    {issue.title}
                  </h3>

                  {issue.theme && (
                    <p className="text-xs text-blue-300/80 italic line-clamp-2">
                      Theme: {issue.theme}
                    </p>
                  )}

                  <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                    {issue.editorial_note || 'Official publication of the CSE department covering research papers and campus achievements.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setSelectedIssue(issue)}
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Read Issue</span>
                  </button>
                  <button
                    onClick={() => setSelectedIssue(issue)}
                    className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-xl transition"
                    title="Download Issue"
                  >
                    <Download className="w-4 h-4" />
                  </button>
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
