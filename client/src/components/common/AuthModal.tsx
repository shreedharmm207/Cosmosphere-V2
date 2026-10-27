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
    <Modal isOpen={isOpen} onClose={onClose} title={tab === 'login' ? 'Institutional Sign In' : 'Student Account Registration'}>
      {/* Dev Quick Role Switcher (Development Only) */}
      {import.meta.env.DEV && (
        <div className="p-3 bg-blue-950/40 border border-blue-500/20 rounded-xl mb-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-400 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Evaluation Switcher (Development Mode):</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleDevRole('super_admin')}
              className="px-2.5 py-1.5 bg-blue-900/60 hover:bg-blue-800 text-blue-200 text-xs rounded-lg font-medium border border-blue-700/50 transition flex items-center justify-center gap-1"
            >
              <Shield className="w-3 h-3 text-amber-400" />
              <span>Super Admin</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('faculty_coordinator')}
              className="px-2.5 py-1.5 bg-blue-900/60 hover:bg-blue-800 text-blue-200 text-xs rounded-lg font-medium border border-blue-700/50 transition flex items-center justify-center gap-1"
            >
              <span>Coordinator</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('editor')}
              className="px-2.5 py-1.5 bg-blue-900/60 hover:bg-blue-800 text-blue-200 text-xs rounded-lg font-medium border border-blue-700/50 transition flex items-center justify-center gap-1"
            >
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => handleDevRole('student')}
              className="px-2.5 py-1.5 bg-blue-900/60 hover:bg-blue-800 text-blue-200 text-xs rounded-lg font-medium border border-blue-700/50 transition flex items-center justify-center gap-1"
            >
              <span>Student</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-800 mb-4">
        <button
          onClick={() => { setTab('login'); setError(null); }}
          className={`flex-1 pb-3 text-sm font-semibold transition border-b-2 flex items-center justify-center gap-2 ${
            tab === 'login'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In</span>
        </button>
        <button
          onClick={() => { setTab('register'); setError(null); }}
          className={`flex-1 pb-3 text-sm font-semibold transition border-b-2 flex items-center justify-center gap-2 ${
            tab === 'register'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>New Student Sign Up</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800/60 rounded-xl text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'login' ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Institutional Email
            </label>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="e.g. superadmin@jnnce.ac.in or student.cse@jnnce.ac.in"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-blue-600/25"
          >
            {loading ? 'Authenticating...' : 'Sign In to COSMOSPHERE'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Student Name"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">VTU USN</label>
              <input
                type="text"
                required
                value={regUsn}
                onChange={(e) => setRegUsn(e.target.value)}
                placeholder="4JN22CS..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="name@jnnce.ac.in"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Semester</label>
              <select
                value={regSemester}
                onChange={(e) => setRegSemester(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>{s}th Sem</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Section</label>
              <select
                value={regSection}
                onChange={(e) => setRegSection(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              >
                <option value="A">Sec A</option>
                <option value="B">Sec B</option>
                <option value="C">Sec C</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Mobile</label>
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-blue-600/25"
          >
            {loading ? 'Creating Account...' : 'Complete Student Registration'}
          </button>
        </form>
      )}
    </Modal>
  );
};
