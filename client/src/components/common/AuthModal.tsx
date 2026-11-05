import React, { useState } from 'react';
import { Modal } from './Modal';
import { useAuth } from '../../context/AuthContext';
import { LogIn, UserPlus, Shield, Sparkles, AlertCircle } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, defaultTab = 'login' }) => {
  const { login, register, devLogin } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regUsn, setRegUsn] = useState('');
  const [regSemester, setRegSemester] = useState<number>(6);
  const [regSection, setRegSection] = useState('A');
  const [regPhone, setRegPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({
        full_name: regName,
        email: regEmail,
        password: regPassword,
        usn: regUsn,
        department: 'CSE',
        semester: Number(regSemester),
        section: regSection,
        phone: regPhone,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDevRole = async (role: string) => {
    setError(null);
    setLoading(true);
    try {
      await devLogin(role);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={tab === 'login' ? 'Institutional Access' : 'Student Scholar Enrolment'}>
      {/* Dev Quick Role Switcher */}
      {import.meta.env.DEV && (
        <div className="p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 mb-4">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-mono font-bold text-olive dark:text-sage mb-2">
            <Sparkles className="w-3 h-3" />
            <span>Evaluation Personas (Dev Mode):</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleDevRole('super_admin')}
              className="px-2 py-1.5 bg-canvas dark:bg-obsidian hover:bg-olive/10 dark:hover:bg-sage/10 text-charcoal dark:text-cream text-[10px] font-mono border border-charcoal/20 dark:border-cream/20 transition flex items-center justify-center gap-1"
            >
              <Shield className="w-3 h-3 text-olive dark:text-sage" />
              <span>Super Admin</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('faculty_coordinator')}
              className="px-2 py-1.5 bg-canvas dark:bg-obsidian hover:bg-olive/10 dark:hover:bg-sage/10 text-charcoal dark:text-cream text-[10px] font-mono border border-charcoal/20 dark:border-cream/20 transition flex items-center justify-center gap-1"
            >
              <span>Coordinator</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('editor')}
              className="px-2 py-1.5 bg-canvas dark:bg-obsidian hover:bg-olive/10 dark:hover:bg-sage/10 text-charcoal dark:text-cream text-[10px] font-mono border border-charcoal/20 dark:border-cream/20 transition flex items-center justify-center gap-1"
            >
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('student')}
              className="px-2 py-1.5 bg-canvas dark:bg-obsidian hover:bg-olive/10 dark:hover:bg-sage/10 text-charcoal dark:text-cream text-[10px] font-mono border border-charcoal/20 dark:border-cream/20 transition flex items-center justify-center gap-1"
            >
              <span>Student</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b editorial-rule mb-4">
        <button
          onClick={() => { setTab('login'); setError(null); }}
          className={`flex-1 pb-3 text-xs font-mono uppercase tracking-wider transition border-b-2 flex items-center justify-center gap-2 ${
            tab === 'login'
              ? 'border-olive dark:border-sage text-olive dark:text-sage font-bold'
              : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
          }`}
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign In</span>
        </button>
        <button
          onClick={() => { setTab('register'); setError(null); }}
          className={`flex-1 pb-3 text-xs font-mono uppercase tracking-wider transition border-b-2 flex items-center justify-center gap-2 ${
            tab === 'register'
              ? 'border-olive dark:border-sage text-olive dark:text-sage font-bold'
              : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Student Registration</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'login' ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">
              Institutional Email
            </label>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="e.g. superadmin@jnnce.ac.in or student.cse@jnnce.ac.in"
              className="w-full px-3.5 py-2.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-editorial-solid"
          >
            {loading ? 'Authenticating...' : 'Sign In to COSMOSPHERE'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Full Name</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Student Name"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">VTU USN</label>
              <input
                type="text"
                required
                value={regUsn}
                onChange={(e) => setRegUsn(e.target.value)}
                placeholder="4JN22CS..."
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Email</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="name@jnnce.ac.in"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Semester</label>
              <select
                value={regSemester}
                onChange={(e) => setRegSemester(Number(e.target.value))}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>{s}th Sem</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Section</label>
              <select
                value={regSection}
                onChange={(e) => setRegSection(e.target.value)}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                <option value="A">Sec A</option>
                <option value="B">Sec B</option>
                <option value="C">Sec C</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Mobile</label>
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 btn-editorial-solid"
          >
            {loading ? 'Registering...' : 'Complete Scholar Enrolment'}
          </button>
        </form>
      )}
    </Modal>
  );
};
