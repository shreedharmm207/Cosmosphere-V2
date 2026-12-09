import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full border-t border-charcoal/10 dark:border-cream/10 bg-canvas-subtle dark:bg-obsidian-subtle text-charcoal dark:text-cream text-xs transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center sm:items-start gap-1">
            <span className="font-bold text-lg sm:text-xl tracking-tight text-olive dark:text-sage">
              COSMOSPHERE
            </span>
            <span className="text-[11px] text-charcoal-muted dark:text-cream-muted">
              Department of Computer Science & Engineering
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs font-medium">
            <Link to="/" className="text-charcoal-muted dark:text-cream-muted hover:text-olive dark:hover:text-sage transition">
              Overview
            </Link>
            <Link to="/magazine" className="text-charcoal-muted dark:text-cream-muted hover:text-olive dark:hover:text-sage transition">
              Magazine
            </Link>
            <Link to="/articles" className="text-charcoal-muted dark:text-cream-muted hover:text-olive dark:hover:text-sage transition">
              Articles
            </Link>
            <Link to="/events" className="text-charcoal-muted dark:text-cream-muted hover:text-olive dark:hover:text-sage transition">
              Events
            </Link>
          </div>

          <p className="text-[11px] text-charcoal-subtle dark:text-cream-subtle text-center sm:text-right">
            © 2026-27 Department of Computer Science & Engineering. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};
