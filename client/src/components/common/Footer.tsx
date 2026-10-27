import React from 'react';
import { Compass, BookOpen, Calendar, ShieldCheck, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950 text-slate-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                <Compass className="w-4 h-4" />
              </div>
              <span className="font-display font-extrabold text-base text-white">
                COSMO<span className="text-blue-400">SPHERE</span>
              </span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              JNNCE Computer Science & Engineering Student Activity & Intelligence Platform.
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              Jawaharlal Nehru New College of Engineering, Navule, Shivamogga - 577204, Karnataka.
            </p>
          </div>

          {/* COSMOBIT Magazine */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-blue-400" />
              <span>COSMOBIT Publications</span>
            </h4>
            <p className="text-[11px] text-slate-400 leading-normal">
              The official CSE technical magazine featuring peer-reviewed student research, faculty essays, and innovation chronicles.
            </p>
            <ul className="space-y-1 pt-1">
              <li><Link to="/magazine" className="hover:text-blue-400 transition">Issue Archive</Link></li>
              <li><Link to="/articles" className="hover:text-blue-400 transition">Technical Articles</Link></li>
              <li><Link to="/articles?category=Research" className="hover:text-blue-400 transition">Research Corner</Link></li>
            </ul>
          </div>

          {/* COSMOS Forum */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>COSMOS Forum</span>
            </h4>
            <p className="text-[11px] text-slate-400 leading-normal">
              Student & Faculty Forum driving hackathons, workshops, coding championships, and industry interactions.
            </p>
            <ul className="space-y-1 pt-1">
              <li><Link to="/events" className="hover:text-blue-400 transition">Upcoming Events</Link></li>
              <li><Link to="/events?category=Hackathon" className="hover:text-blue-400 transition">Hackathons & Fests</Link></li>
              <li><Link to="/events?category=Workshop" className="hover:text-blue-400 transition">Hands-on Workshops</Link></li>
            </ul>
          </div>

          {/* Governance & Institutional Handover */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Institutional Continuity</span>
            </h4>
            <p className="text-[11px] text-slate-400 leading-normal">
              Engineered with flexible role delegation, access recovery protocols, and full auditability for seamless departmental handovers.
            </p>
            <div className="pt-2">
              <span className="inline-block px-2.5 py-1 bg-slate-900 border border-slate-800 rounded text-[11px] text-slate-300 font-mono">
                Academic Year 2025-2026
              </span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} Department of Computer Science & Engineering, JNNCE Shivamogga.</p>
          <p className="flex items-center gap-1">
            Built for JNNCE CSE <Heart className="w-3 h-3 text-red-500 fill-red-500" /> One Department. Countless Stories.
          </p>
        </div>
      </div>
    </footer>
  );
};
