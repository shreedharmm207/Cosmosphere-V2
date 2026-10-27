import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthModal } from './AuthModal';
import {
  Compass,
  BookOpen,
  FileText,
  Calendar,
  Layers,
  LogIn,
  LogOut,
  Shield,
  Menu,
  X,
  ChevronDown,
  User as UserIcon,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout, devLogin, canAccessAdmin } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  const currentRoleLabel = user
    ? user.roles.includes('super_admin')
      ? 'Super Admin'
      : user.roles.includes('admin')
      ? 'Admin'
      : user.roles.includes('faculty_coordinator')
      ? 'Coordinator'
      : user.roles.includes('editor')
      ? 'Editor'
      : 'Student'
    : 'Guest';

  const handleRoleSwitch = async (role: string) => {
    setRoleDropdownOpen(false);
    await devLogin(role);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Identity */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-400 p-0.5 shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Compass className="w-5 h-5 text-blue-400 group-hover:rotate-45 transition-transform duration-300" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-lg tracking-tight text-white">
                  COSMO<span className="text-blue-400">SPHERE</span>
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 bg-blue-950 text-blue-300 border border-blue-800 rounded">
                  JNNCE CSE
                </span>
              </div>
              <p className="text-[10px] text-slate-400 -mt-0.5 font-mono">
                Forum • Magazine • Intelligence
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            <Link
              to="/"
              className={`px-3 py-1.5 rounded-lg transition ${
                isActive('/') ? 'text-blue-400 bg-blue-950/60 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              Overview
            </Link>
            <Link
              to="/magazine"
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                isActive('/magazine') ? 'text-blue-400 bg-blue-950/60 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4 text-blue-400" />
              <span>COSMOBIT</span>
            </Link>
            <Link
              to="/articles"
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                isActive('/articles') ? 'text-blue-400 bg-blue-950/60 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Articles</span>
            </Link>
            <Link
              to="/events"
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                isActive('/events') ? 'text-blue-400 bg-blue-950/60 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>COSMOS Events</span>
            </Link>
            {user && (
              <Link
                to="/my-registrations"
                className={`px-3 py-1.5 rounded-lg transition ${
                  isActive('/my-registrations') ? 'text-blue-400 bg-blue-950/60 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                My Events
              </Link>
            )}
            {canAccessAdmin && (
              <Link
                to="/admin"
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 border border-amber-500/30 ${
                  isActive('/admin')
                    ? 'text-amber-400 bg-amber-950/60 font-bold'
                    : 'text-amber-300 hover:text-amber-200 bg-amber-950/30 hover:bg-amber-900/40'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Admin Console</span>
              </Link>
            )}
          </nav>

          {/* Right Action: Role Switcher & Auth */}
          <div className="hidden md:flex items-center gap-3">
            {/* Quick Interactive Role Switcher (Development / Evaluation Mode Only) */}
            {import.meta.env.DEV && (
              <div className="relative">
                <button
                  onClick={() => setRoleDropdownOpen(!roleDropdownOpen)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-slate-300 transition"
                  title="Switch persona for evaluation"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span className="text-slate-400">Role:</span>
                  <span className="font-semibold text-white">{currentRoleLabel}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {roleDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl py-1 z-50 animate-fadeIn text-xs">
                    <div className="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-800">
                      Switch Test Persona (Dev)
                    </div>
                    <button
                      onClick={() => handleRoleSwitch('super_admin')}
                      className="w-full text-left px-3 py-2 hover:bg-blue-600/20 text-slate-200 flex items-center justify-between"
                    >
                      <span>Super Admin (HOD)</span>
                      <Shield className="w-3 h-3 text-amber-400" />
                    </button>
                    <button
                      onClick={() => handleRoleSwitch('faculty_coordinator')}
                      className="w-full text-left px-3 py-2 hover:bg-blue-600/20 text-slate-200"
                    >
                      COSMOS Coordinator
                    </button>
                    <button
                      onClick={() => handleRoleSwitch('editor')}
                      className="w-full text-left px-3 py-2 hover:bg-blue-600/20 text-slate-200"
                    >
                      COSMOBIT Editor
                    </button>
                    <button
                      onClick={() => handleRoleSwitch('student')}
                      className="w-full text-left px-3 py-2 hover:bg-blue-600/20 text-slate-200"
                    >
                      CSE Student
                    </button>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium hidden lg:inline-block max-w-[120px] truncate">
                  {user.full_name}
                </span>
                <button
                  onClick={logout}
                  className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-900 transition"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition shadow-md shadow-blue-600/20"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="md:hidden flex items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-800 bg-slate-950 px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-900"
              >
                Overview
              </Link>
              <Link
                to="/magazine"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-900 flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4 text-blue-400" />
                <span>COSMOBIT Magazine</span>
              </Link>
              <Link
                to="/articles"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-900 flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-cyan-400" />
                <span>Articles</span>
              </Link>
              <Link
                to="/events"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-900 flex items-center gap-2"
              >
                <Calendar className="w-4 h-4 text-amber-400" />
                <span>COSMOS Events</span>
              </Link>
              {user && (
                <Link
                  to="/my-registrations"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-900"
                >
                  My Registered Events
                </Link>
              )}
              {canAccessAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm text-amber-400 bg-amber-950/40 font-bold border border-amber-800/40"
                >
                  Admin Console
                </Link>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              {user ? (
                <div className="flex items-center justify-between w-full">
                  <div>
                    <p className="text-xs font-semibold text-white">{user.full_name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">Role: {currentRoleLabel}</p>
                  </div>
                  <button
                    onClick={() => { logout(); setMobileMenuOpen(false); }}
                    className="px-3 py-1 bg-red-950 border border-red-800 text-red-300 text-xs rounded-lg"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { setAuthModalOpen(true); setMobileMenuOpen(false); }}
                  className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold"
                >
                  Sign In to COSMOSPHERE
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
};
