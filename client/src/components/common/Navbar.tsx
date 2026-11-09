import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  BookOpen,
  FileText,
  Calendar,
  LogIn,
  LogOut,
  Shield,
  Menu,
  X,
  Sun,
  Moon,
  Award,
  Sparkles,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  const currentRoleLabel = user
    ? user.roles.includes('super_admin')
      ? 'HOD / Super Admin'
      : user.roles.includes('admin')
      ? 'Department Head (HOD)'
      : user.roles.includes('faculty_coordinator')
      ? 'COSMOS Coordinator'
      : user.roles.includes('faculty')
      ? 'Faculty Member'
      : user.roles.includes('editor')
      ? 'COSMOBIT Editor'
      : 'CSE Scholar'
    : 'Guest';

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.roles.includes('super_admin') || user.roles.includes('admin')) return '/admin';
    if (user.roles.includes('faculty_coordinator')) return '/coordinator';
    if (user.roles.includes('faculty')) return '/faculty';
    if (user.roles.includes('editor')) return '/admin?tab=issues';
    return '/student';
  };

  const getDashboardLabel = () => {
    if (!user) return 'Sign In';
    if (user.roles.includes('super_admin') || user.roles.includes('admin')) return 'HOD Directorate';
    if (user.roles.includes('faculty_coordinator')) return 'COSMOS Desk';
    if (user.roles.includes('faculty')) return 'Faculty Portal';
    if (user.roles.includes('editor')) return 'Editorial Desk';
    return 'Student Hub';
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b editorial-rule bg-canvas/95 dark:bg-obsidian/95 backdrop-blur-md transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Masthead Brand Identity */}
        <Link to="/" className="flex flex-col group py-1">
          <div className="flex items-baseline gap-2">
            <span className="font-serif font-black text-2xl sm:text-3xl tracking-tight text-olive dark:text-sage group-hover:opacity-85 transition-opacity">
              COSMOSPHERE
            </span>
            <span className="hidden sm:inline-block text-[9px] uppercase tracking-editorial font-mono px-1.5 py-0.5 bg-canvas-muted dark:bg-obsidian-muted text-charcoal dark:text-cream">
              JNNCE CSE
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-sans -mt-0.5">
            Periodical • Forum • Intelligence
          </span>
        </Link>

        {/* Desktop Nav Links - Architectural Minimalist Style */}
        <nav className="hidden lg:flex items-center gap-8 text-xs font-semibold tracking-wider uppercase">
          <Link
            to="/"
            className={`relative py-1 transition-colors ${
              isActive('/')
                ? 'text-olive dark:text-sage font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-olive dark:after:bg-sage'
                : 'text-charcoal-muted dark:text-cream-muted hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Overview
          </Link>
          <Link
            to="/magazine"
            className={`relative py-1 transition-colors flex items-center gap-1.5 ${
              isActive('/magazine')
                ? 'text-olive dark:text-sage font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-olive dark:after:bg-sage'
                : 'text-charcoal-muted dark:text-cream-muted hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>COSMOBIT</span>
          </Link>
          <Link
            to="/articles"
            className={`relative py-1 transition-colors flex items-center gap-1.5 ${
              isActive('/articles')
                ? 'text-olive dark:text-sage font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-olive dark:after:bg-sage'
                : 'text-charcoal-muted dark:text-cream-muted hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Articles</span>
          </Link>
          <Link
            to="/events"
            className={`relative py-1 transition-colors flex items-center gap-1.5 ${
              isActive('/events')
                ? 'text-olive dark:text-sage font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-olive dark:after:bg-sage'
                : 'text-charcoal-muted dark:text-cream-muted hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Events</span>
          </Link>

          {/* Dynamic Role Dashboard Link */}
          {user && (
            <Link
              to={getDashboardPath()}
              className={`py-1 px-3 transition-colors flex items-center gap-1.5 border border-olive dark:border-sage text-olive dark:text-sage ${
                isActive(getDashboardPath())
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                  : 'hover:bg-olive/10 dark:hover:bg-sage/10'
              }`}
            >
              <Shield className="w-3 h-3" />
              <span>{getDashboardLabel()}</span>
            </Link>
          )}
        </nav>

        {/* Right Action: Theme Toggle & Real Auth */}
        <div className="hidden sm:flex items-center gap-4">
          {/* Seamless Light/Dark Mode Toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle visual theme"
            className="p-2 text-charcoal hover:text-olive dark:text-cream dark:hover:text-sage transition border border-transparent hover:border-charcoal/20 dark:hover:border-cream/20"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-sage" />
            ) : (
              <Moon className="w-4 h-4 text-olive" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <Link
                  to={getDashboardPath()}
                  className="text-xs font-semibold text-charcoal dark:text-cream hover:underline block max-w-[140px] truncate"
                >
                  {user.full_name}
                </Link>
                <span className="text-[10px] font-mono uppercase text-olive dark:text-sage block">
                  {currentRoleLabel}
                </span>
              </div>
              <button
                onClick={logout}
                className="p-1.5 text-charcoal-subtle hover:text-red-600 dark:text-cream-subtle dark:hover:text-red-400 transition"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="btn-editorial-solid flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex sm:hidden items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label="Toggle visual theme"
            className="p-2 text-charcoal dark:text-cream"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-sage" /> : <Moon className="w-4 h-4 text-olive" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-charcoal dark:text-cream"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b editorial-rule bg-canvas dark:bg-obsidian px-6 py-6 space-y-4">
          <div className="flex flex-col space-y-2 text-sm font-semibold tracking-wide uppercase">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-charcoal dark:text-cream hover:text-olive dark:hover:text-sage"
            >
              Overview
            </Link>
            <Link
              to="/magazine"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-charcoal dark:text-cream hover:text-olive dark:hover:text-sage flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>COSMOBIT Magazine</span>
            </Link>
            <Link
              to="/articles"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-charcoal dark:text-cream hover:text-olive dark:hover:text-sage flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>Articles</span>
            </Link>
            <Link
              to="/events"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-charcoal dark:text-cream hover:text-olive dark:hover:text-sage flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>Events</span>
            </Link>
            {user && (
              <Link
                to={getDashboardPath()}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-olive dark:text-sage font-bold flex items-center gap-2"
              >
                <Shield className="w-4 h-4" />
                <span>{getDashboardLabel()}</span>
              </Link>
            )}
          </div>

          <div className="pt-4 border-t editorial-rule flex items-center justify-between">
            {user ? (
              <div className="flex items-center justify-between w-full">
                <div>
                  <p className="text-xs font-bold text-charcoal dark:text-cream">{user.full_name}</p>
                  <p className="text-[10px] text-olive dark:text-sage font-mono">{currentRoleLabel}</p>
                </div>
                <button
                  onClick={() => { logout(); setMobileMenuOpen(false); }}
                  className="px-3 py-1 text-xs border border-charcoal/20 dark:border-cream/20 text-red-600 dark:text-red-400 font-semibold"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full btn-editorial-solid text-center flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In with Institutional ID</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
