import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, ArrowRight, AlertCircle, CheckCircle2, User, Key, BookOpen, Calendar, Sparkles } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regUsn, setRegUsn] = useState('');
  const [regSemester, setRegSemester] = useState<number>(6);
  const [regSection, setRegSection] = useState('A');
  const [regPhone, setRegPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectByRole = (roles: string[]) => {
    if (roles.includes('super_admin') || roles.includes('admin')) {
      navigate('/admin');
    } else if (roles.includes('faculty_coordinator')) {
      navigate('/coordinator');
    } else if (roles.includes('editor')) {
      navigate('/admin?tab=issues');
    } else {
      navigate('/student');
    }
  };

  // If already logged in, redirect
  React.useEffect(() => {
    if (user) {
      redirectByRole(user.roles);
    }
  }, [user]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      // Navigation is handled once auth state resolves
    } catch (err: any) {
      setError(err.message || 'Invalid institutional email or password.');
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({
        full_name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        usn: regUsn.trim().toUpperCase(),
        department: 'CSE',
        semester: Number(regSemester),
        section: regSection.trim().toUpperCase(),
        phone: regPhone.trim(),
      });
      navigate('/student');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
      setLoading(false);
    }
  };

  const setDemoCredentials = (email: string, pass: string) => {
    setLoginEmail(email);
    setLoginPassword(pass);
    setError(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Left Column: Editorial Masthead Info (5 Columns) */}
        <div className="lg:col-span-5 space-y-8">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
                Authentication Directorate
              </span>
              <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
              <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
                JNNCE CSE
              </span>
            </div>
            <h1 className="font-serif text-4xl sm:text-6xl font-black text-charcoal dark:text-cream tracking-tight leading-[1.05] mt-3">
              Institutional Access Portal
            </h1>
            <p className="font-sans text-xs sm:text-sm text-charcoal-muted dark:text-cream-muted leading-relaxed font-normal mt-3">
              Single gateway for students, coordinators, editorial stewards, and department administration. Your privileges dynamically configure your personal operations desk upon signing in.
            </p>
          </div>

          {/* Institutional Credentials Reference Card */}
          <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-4">
            <div className="flex items-center justify-between border-b editorial-rule pb-2">
              <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-olive dark:text-sage flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5" />
                <span>Institutional Demo Passkeys</span>
              </span>
              <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle">Click to fill</span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <button
                type="button"
                onClick={() => setDemoCredentials('superadmin@jnnce.ac.in', 'CosmoAdmin2026!')}
                className="w-full text-left p-2.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 hover:border-olive dark:hover:border-sage transition flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-charcoal dark:text-cream block">Dr. Nirmala (HOD / Super Admin)</span>
                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">superadmin@jnnce.ac.in</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-olive dark:text-sage font-bold group-hover:translate-x-1 transition-transform">Use →</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('coordinator.cosmos@jnnce.ac.in', 'CosmoCoord2026!')}
                className="w-full text-left p-2.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 hover:border-olive dark:hover:border-sage transition flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-charcoal dark:text-cream block">Prof. Chethan (COSMOS Coordinator)</span>
                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">coordinator.cosmos@jnnce.ac.in</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-olive dark:text-sage font-bold group-hover:translate-x-1 transition-transform">Use →</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('editor.cosmobit@jnnce.ac.in', 'CosmoEditor2026!')}
                className="w-full text-left p-2.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 hover:border-olive dark:hover:border-sage transition flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-charcoal dark:text-cream block">Kavya R. Bhat (COSMOBIT Lead Editor)</span>
                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">editor.cosmobit@jnnce.ac.in</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-olive dark:text-sage font-bold group-hover:translate-x-1 transition-transform">Use →</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('student.cse@jnnce.ac.in', 'CosmoStudent2026!')}
                className="w-full text-left p-2.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 hover:border-olive dark:hover:border-sage transition flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-charcoal dark:text-cream block">Aditya Rao (Student & Event Lead)</span>
                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">student.cse@jnnce.ac.in (USN: 4JN22CS012)</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-olive dark:text-sage font-bold group-hover:translate-x-1 transition-transform">Use →</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: High-Contrast Auth Form (7 Columns) */}
        <div className="lg:col-span-7 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 sm:p-12">
          {/* Tabs */}
          <div className="flex border-b editorial-rule mb-8">
            <button
              onClick={() => { setTab('login'); setError(null); }}
              className={`pb-4 px-4 text-xs font-mono uppercase tracking-wider transition border-b-2 flex items-center gap-2 ${
                tab === 'login'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage font-bold'
                  : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              <Key className="w-4 h-4" />
              <span>Sign In with Credentials</span>
            </button>
            <button
              onClick={() => { setTab('register'); setError(null); }}
              className={`pb-4 px-4 text-xs font-mono uppercase tracking-wider transition border-b-2 flex items-center gap-2 ${
                tab === 'register'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage font-bold'
                  : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Student Account Enrolment</span>
            </button>
          </div>

          {error && (
            <div className="p-4 mb-6 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-2 font-bold">
                  Institutional Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="e.g. superadmin@jnnce.ac.in or student.cse@jnnce.ac.in"
                  className="w-full px-4 py-3 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                    Secure Password
                  </label>
                </div>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your account password"
                  className="w-full px-4 py-3 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-editorial-solid w-full text-center"
                >
                  {loading ? 'Authenticating Privileges...' : 'Authenticate & Enter Dashboard'}
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Scholar Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Aditya Rao"
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">VTU USN</label>
                  <input
                    type="text"
                    required
                    value={regUsn}
                    onChange={(e) => setRegUsn(e.target.value)}
                    placeholder="4JN22CS012"
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Institutional Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@jnnce.ac.in"
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Account Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Semester</label>
                  <select
                    value={regSemester}
                    onChange={(e) => setRegSemester(Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>{s}th Sem</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Section</label>
                  <select
                    value={regSection}
                    onChange={(e) => setRegSection(e.target.value)}
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">Mobile</label>
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-editorial-solid w-full text-center"
                >
                  {loading ? 'Creating Student Profile...' : 'Complete Enrolment & Sign In'}
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
