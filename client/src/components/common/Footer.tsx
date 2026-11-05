import React from 'react';
import { BookOpen, Calendar, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full border-t editorial-rule bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal dark:text-cream text-xs transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        {/* Editorial Top Headline Banner */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b editorial-rule">
          <div>
            <span className="text-[10px] uppercase tracking-editorial font-mono text-olive dark:text-sage font-bold block mb-1">
              Department of Computer Science & Engineering
            </span>
            <h3 className="font-serif text-3xl sm:text-5xl font-black tracking-tight text-charcoal dark:text-cream">
              COSMOSPHERE
            </h3>
          </div>
          <p className="max-w-md text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-sans">
            A unified scholarly and participatory medium documenting engineering breakthroughs, student research, and collegiate life at JNNCE.
          </p>
        </div>

        {/* Multi-column colophon */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 pt-12">
          {/* Institutional Info */}
          <div className="space-y-4">
            <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold block">
              Colophon & Seat
            </span>
            <p className="text-charcoal dark:text-cream font-serif text-sm leading-relaxed">
              Jawaharlal Nehru National College of Engineering
            </p>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans leading-relaxed">
              Navule, Savalanga Road, Shivamogga — 577204, Karnataka, India.
            </p>
            <div className="pt-2">
              <span className="inline-block py-1 text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                Affiliated to VTU Belagavi • AICTE Approved
              </span>
            </div>
          </div>

          {/* COSMOBIT Magazine */}
          <div className="space-y-3">
            <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>COSMOBIT Press</span>
            </span>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed">
              Peer-reviewed departmental technical journal published annually with student manuscripts and faculty chronicles.
            </p>
            <ul className="space-y-2 pt-1 font-semibold uppercase text-[11px] tracking-wider">
              <li>
                <Link to="/magazine" className="hover:text-olive dark:hover:text-sage transition">
                  Issue Catalog
                </Link>
              </li>
              <li>
                <Link to="/articles" className="hover:text-olive dark:hover:text-sage transition">
                  Selected Papers
                </Link>
              </li>
              <li>
                <Link to="/articles?category=Research" className="hover:text-olive dark:hover:text-sage transition">
                  Research Dossier
                </Link>
              </li>
            </ul>
          </div>

          {/* COSMOS Forum */}
          <div className="space-y-3">
            <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>COSMOS Assembly</span>
            </span>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed">
              Departmental assembly stewarding hackathons, technical symposia, coding leagues, and community masterclasses.
            </p>
            <ul className="space-y-2 pt-1 font-semibold uppercase text-[11px] tracking-wider">
              <li>
                <Link to="/events" className="hover:text-olive dark:hover:text-sage transition">
                  Calendar of Events
                </Link>
              </li>
              <li>
                <Link to="/events?category=Hackathon" className="hover:text-olive dark:hover:text-sage transition">
                  Hackathons & Sprints
                </Link>
              </li>
              <li>
                <Link to="/events?category=Workshop" className="hover:text-olive dark:hover:text-sage transition">
                  Technical Workshops
                </Link>
              </li>
            </ul>
          </div>

          {/* Governance & Integrity */}
          <div className="space-y-3">
            <span className="text-[10px] uppercase tracking-widest font-mono text-olive dark:text-sage font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Institutional Continuity</span>
            </span>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed">
              Structured succession architecture ensuring uninterrupted archival storage, cryptographic role verification, and permanent records.
            </p>
            <div className="pt-2">
              <span className="inline-block px-2 py-1 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream">
                Academic Year 2025–2026
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Colophon line */}
        <div className="mt-16 pt-8 border-t editorial-rule flex flex-col sm:flex-row items-baseline justify-between text-[11px] text-charcoal-subtle dark:text-cream-subtle font-mono gap-4">
          <p>© {new Date().getFullYear()} Department of Computer Science & Engineering, JNNCE.</p>
          <p className="uppercase tracking-wider">
            Curated with Editorial Discipline • Published for Knowledge
          </p>
        </div>
      </div>
    </footer>
  );
};
