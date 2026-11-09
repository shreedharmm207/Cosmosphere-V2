import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Shield, ArrowRight, AlertCircle, CheckCircle2, User, Key, Mail, Sparkles, HelpCircle, Lock, RefreshCw, Phone, UserCheck } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultMode = (searchParams.get('mode') as any) || 'login';

  const [mode, setMode] = useState<'login' | 'first-time' | 'forgot-password' | 'forgot-email'>(defaultMode);

  // Standard Login Form
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign up Flow
  const [firstStep, setFirstStep] = useState<1 | 2>(1); // 1: USN & Email, 2: OTP & Password
  const [ftUsn, setFtUsn] = useState('');
  const [ftEmail, setFtEmail] = useState('');
  const [ftPhone, setFtPhone] = useState('');
  const [ftOtp, setFtOtp] = useState('');
  const [ftPassword, setFtPassword] = useState('');
  const [ftBio, setFtBio] = useState('');
  const [ftStudentName, setFtStudentName] = useState('');
  const [demoOtpNotice, setDemoOtpNotice] = useState<string | null>(null);

  // Forgot Password Flow
  const [fpStep, setFpStep] = useState<1 | 2>(1);
  const [fpIdentifier, setFpIdentifier] = useState('');
  const [fpOtp, setFpOtp] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpDemoOtpNotice, setFpDemoOtpNotice] = useState<string | null>(null);

  // Forgot Email Flow
  const [feUsn, setFeUsn] = useState('');
  const [feResult, setFeResult] = useState<{ full_name: string; masked_email: string; has_completed_first_login: boolean } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const redirectByRole = (roles: string[]) => {
    if (roles.includes('super_admin') || roles.includes('admin')) {
      navigate('/admin');
    } else if (roles.includes('faculty_coordinator')) {
      navigate('/coordinator');
    } else if (roles.includes('faculty')) {
      navigate('/faculty');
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

  // Handle standard login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      await login(loginIdentifier.trim(), loginPassword);
    } catch (err: any) {
      setError(err.message || 'Invalid institutional email/USN or password.');
      setLoading(false);
    }
  };

  // Sign up: Step 1 (Request OTP)
  const handleFirstTimeRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await api.studentFirstLoginRequestOtp({
        usn: ftUsn.trim().toUpperCase(),
        email: ftEmail.trim().toLowerCase(),
        phone: ftPhone.trim() || undefined,
      });
      setFtStudentName(res.student_name);
      if (res.demo_otp) {
        setDemoOtpNotice(res.demo_otp);
      }
      setSuccessMessage(res.message);
      setFirstStep(2);
    } catch (err: any) {
      setError(err.message || 'Unable to verify student USN. Please contact your COSMOS coordinator.');
    } finally {
      setLoading(false);
    }
  };

  // Sign-up: Step 2 (Verify OTP & Complete Setup)
  const handleFirstTimeComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await api.studentFirstLoginComplete({
        usn: ftUsn.trim().toUpperCase(),
        email: ftEmail.trim().toLowerCase(),
        otp: ftOtp.trim(),
        password: ftPassword,
        bio: ftBio.trim() || undefined,
      });
      // Store token and redirect
      localStorage.setItem('cosmo_token', res.token);
      window.location.href = '/student';
    } catch (err: any) {
      setError(err.message || 'OTP verification failed.');
      setLoading(false);
    }
  };

  // Forgot Password: Step 1 (Request OTP)
  const handleForgotPasswordRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await api.forgotPasswordRequestOtp({
        identifier: fpIdentifier.trim(),
      });
      if (res.demo_otp) {
        setFpDemoOtpNotice(res.demo_otp);
      }
      setSuccessMessage(res.message);
      setFpStep(2);
    } catch (err: any) {
      setError(err.message || 'Unable to locate account with this email/USN.');
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password: Step 2 (Reset Password)
  const handleForgotPasswordComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await api.forgotPasswordVerifyReset({
        identifier: fpIdentifier.trim(),
        otp: fpOtp.trim(),
        new_password: fpNewPassword,
      });
      localStorage.setItem('cosmo_token', res.token);
      redirectByRole(res.user.roles);
    } catch (err: any) {
      setError(err.message || 'Invalid or expired OTP.');
      setLoading(false);
    }
  };

  // Forgot Email Lookup
  const handleForgotEmailLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await api.forgotEmailLookup({
        usn: feUsn.trim().toUpperCase(),
      });
      setFeResult({
        full_name: res.full_name,
        masked_email: res.masked_email,
        has_completed_first_login: res.has_completed_first_login,
      });
    } catch (err: any) {
      setError(err.message || 'No student found for this USN.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (id: string, pass: string) => {
    setMode('login');
    setLoginIdentifier(id);
    setLoginPassword(pass);
    setError(null);
    setSuccessMessage(null);
  };

  const populateFirstTimeTest = (usn: string) => {
    setMode('first-time');
    setFirstStep(1);
    setFtUsn(usn);
    setFtEmail(`${usn.toLowerCase()}@jnnce.ac.in`);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Left Column: Editorial Masthead Info (5 Columns) */}
        <div className="lg:col-span-5 space-y-8">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
                Authentication Directorate
              </span>
              <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
            </div>
            <h1 className="font-editorial text-4xl sm:text-5xl font-light text-charcoal dark:text-cream mt-3 tracking-tight">
              Institutional Access Gate.
            </h1>
            <p className="font-sans text-xs sm:text-sm text-charcoal/70 dark:text-cream/70 mt-3 leading-relaxed">
              Unified authentication for the Department of Computer Science & Engineering, JNNCE. Role-based privileges are strictly enforced across HOD administration, COSMOS Forum coordination, faculty absence verification, and scholar portfolios.
            </p>
          </div>

          {/* Quick Demo Access Bar for Evaluation */}
          <div className="pt-6 border-t border-charcoal/10 dark:border-cream/10 space-y-4">
            <div className="flex items-center gap-2 text-olive dark:text-sage">
              <Sparkles className="w-4 h-4" />
              <span className="text-[10px] uppercase tracking-editorial font-mono font-bold">
                Quick Test Personas (Authentic Department Data)
              </span>
            </div>

            <div className="space-y-2">
              <div
                onClick={() => setDemoCredentials('hod.cse@jnnce.ac.in', 'CosmoHod2026!')}
                className="p-3 bg-canvas-alt dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 cursor-pointer hover:border-olive dark:hover:border-sage transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-charcoal dark:text-cream">Dr. Jalesh Kumar (HOD)</span>
                  <span className="text-[9px] font-mono uppercase bg-olive/10 text-olive dark:text-sage px-1.5 py-0.5">Admin & HOD</span>
                </div>
                <div className="text-[10px] font-mono text-charcoal/60 dark:text-cream/60 mt-0.5">
                  hod.cse@jnnce.ac.in • Fixed HOD email, editable profile & faculty manager
                </div>
              </div>

              <div
                onClick={() => setDemoCredentials('sankhya.nayak@jnnce.ac.in', 'CosmoCoord2026!')}
                className="p-3 bg-canvas-alt dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 cursor-pointer hover:border-olive dark:hover:border-sage transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-charcoal dark:text-cream">Dr. Sankhya N Nayak</span>
                  <span className="text-[9px] font-mono uppercase bg-olive/10 text-olive dark:text-sage px-1.5 py-0.5">COSMOS Coordinator</span>
                </div>
                <div className="text-[10px] font-mono text-charcoal/60 dark:text-cream/60 mt-0.5">
                  sankhya.nayak@jnnce.ac.in • Event approval & student USN delegation
                </div>
              </div>

              <div
                onClick={() => setDemoCredentials('ganavi.sm@jnnce.ac.in', 'CosmoFaculty2026!')}
                className="p-3 bg-canvas-alt dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 cursor-pointer hover:border-olive dark:hover:border-sage transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-charcoal dark:text-cream">Dr. Ganavi S M</span>
                  <span className="text-[9px] font-mono uppercase bg-olive/10 text-olive dark:text-sage px-1.5 py-0.5">General Faculty</span>
                </div>
                <div className="text-[10px] font-mono text-charcoal/60 dark:text-cream/60 mt-0.5">
                  ganavi.sm@jnnce.ac.in • Student roster & class absence verification tool
                </div>
              </div>

              <div
                onClick={() => setDemoCredentials('adarsh.shet@jnnce.ac.in', 'CosmoStudent2026!')}
                className="p-3 bg-canvas-alt dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 cursor-pointer hover:border-olive dark:hover:border-sage transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-charcoal dark:text-cream">Mr. Adarsh G Shet</span>
                  <span className="text-[9px] font-mono uppercase bg-olive/10 text-olive dark:text-sage px-1.5 py-0.5">Student Editor & Lead</span>
                </div>
                <div className="text-[10px] font-mono text-charcoal/60 dark:text-cream/60 mt-0.5">
                  USN: 4JN23CS005 • Assigned Valedictory Lead & magazine contributor
                </div>
              </div>
            </div>

            {/* Test Sign-up USN chips */}
            <div className="pt-2">
              <span className="text-[10px] uppercase font-mono tracking-wider text-charcoal/60 dark:text-cream/60 block mb-1.5 font-bold">
                Test First-Time OTP Student Setup:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['4JN23CS120', '4JN23CS112', '4JN24CS116', '4JN25CS001'].map((usn) => (
                  <button
                    key={usn}
                    type="button"
                    onClick={() => populateFirstTimeTest(usn)}
                    className="text-[10px] font-mono px-2 py-1 bg-charcoal/5 dark:bg-cream/5 hover:bg-olive/20 dark:hover:bg-sage/20 border border-charcoal/10 dark:border-cream/10 text-charcoal dark:text-cream"
                  >
                    USN {usn} →
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Form Container (7 Columns) */}
        <div className="lg:col-span-7 bg-canvas-alt dark:bg-obsidian/60 border border-charcoal/10 dark:border-cream/10 p-6 sm:p-10">
          {/* Mode Switcher Tabs */}
          <div className="flex flex-wrap border-b border-charcoal/15 dark:border-cream/15 mb-8 text-xs font-mono">
            <button
              onClick={() => { setMode('login'); setError(null); setSuccessMessage(null); }}
              className={`pb-3 pr-6 font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px ${
                mode === 'login'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage'
                  : 'border-transparent text-charcoal/50 dark:text-cream/50 hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode('first-time'); setFirstStep(1); setError(null); setSuccessMessage(null); }}
              className={`pb-3 px-6 font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px ${
                mode === 'first-time'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage'
                  : 'border-transparent text-charcoal/50 dark:text-cream/50 hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              Student Sign Up
            </button>
            <button
              onClick={() => { setMode('forgot-password'); setFpStep(1); setError(null); setSuccessMessage(null); }}
              className={`pb-3 px-6 font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px ${
                mode === 'forgot-password'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage'
                  : 'border-transparent text-charcoal/50 dark:text-cream/50 hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              Forgot Password
            </button>
            <button
              onClick={() => { setMode('forgot-email'); setFeResult(null); setError(null); setSuccessMessage(null); }}
              className={`pb-3 pl-6 font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px ${
                mode === 'forgot-email'
                  ? 'border-olive dark:border-sage text-olive dark:text-sage'
                  : 'border-transparent text-charcoal/50 dark:text-cream/50 hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              Forgot Email
            </button>
          </div>

          {error && (
            <div className="p-4 mb-6 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-4 mb-6 bg-emerald-950/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-mono flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* 1. STANDARD LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-2 font-bold">
                  Institutional Email or USN
                </label>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="e.g. hod.cse@jnnce.ac.in or 4JN23CS005"
                  className="w-full px-4 py-3 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                    Secure Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot-password'); setFpStep(1); }}
                    className="text-[10px] font-mono text-olive dark:text-sage hover:underline"
                  >
                    Forgot Password?
                  </button>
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
                  className="btn-editorial-solid w-full text-center flex items-center justify-center gap-2"
                >
                  {loading ? 'Authenticating Privileges...' : 'Authenticate & Enter Dashboard'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-charcoal/10 dark:border-cream/10 text-xs font-mono text-charcoal/60 dark:text-cream/60">
                <span>Sign up as a student?</span>
                <button
                  type="button"
                  onClick={() => { setMode('first-time'); setFirstStep(1); }}
                  className="text-olive dark:text-sage font-bold hover:underline"
                >
                  Activate with USN & OTP →
                </button>
              </div>
            </form>
          )}

          {/* 2. FIRST-TIME STUDENT SIGN-IN */}
          {mode === 'first-time' && (
            <div>
              {firstStep === 1 ? (
                <form onSubmit={handleFirstTimeRequestOtp} className="space-y-5">
                  <div className="p-3 bg-olive/10 border border-olive/20 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                    <strong>Step 1 of 2:</strong> Enter your university USN as registered in the department roll. Provide your valid email to receive an instant verification OTP.
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      University Seat Number (USN)
                    </label>
                    <input
                      type="text"
                      required
                      value={ftUsn}
                      onChange={(e) => setFtUsn(e.target.value.toUpperCase())}
                      placeholder="e.g. 4JN23CS120"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono uppercase focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      Your Email Address (For OTP & Future Logins)
                    </label>
                    <input
                      type="email"
                      required
                      value={ftEmail}
                      onChange={(e) => setFtEmail(e.target.value)}
                      placeholder="student@example.com or name@jnnce.ac.in"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                    <span className="text-[10px] font-mono text-charcoal/50 dark:text-cream/50 mt-1 block">
                      Note: To change your email address after sign-up , you must contact the COSMOS coordinator.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      Phone Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={ftPhone}
                      onChange={(e) => setFtPhone(e.target.value)}
                      placeholder="e.g. 9845012345"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-editorial-solid w-full text-center flex items-center justify-center gap-2"
                    >
                      {loading ? 'Validating Roster & Generating OTP...' : 'Send Verification OTP'}
                      <Mail className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleFirstTimeComplete} className="space-y-5">
                  <div className="p-3 bg-olive/10 border border-olive/20 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                    <strong>Step 2 of 2:</strong> Validating for scholar <strong>{ftStudentName}</strong> ({ftUsn}). Enter the 6-digit OTP sent to <strong>{ftEmail}</strong> and set your secure password.
                    {demoOtpNotice && (
                      <div className="mt-2 p-2 bg-charcoal/10 dark:bg-cream/10 border border-olive/30 font-bold text-olive dark:text-sage">
                        Demo Sandbox OTP Code: <span className="text-sm font-mono tracking-widest">{demoOtpNotice}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      6-Digit OTP Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={ftOtp}
                      onChange={(e) => setFtOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-sm font-mono tracking-widest text-center focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      Create Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={ftPassword}
                      onChange={(e) => setFtPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      Brief Bio (Optional - Visible on achievements & events)
                    </label>
                    <textarea
                      rows={2}
                      value={ftBio}
                      onChange={(e) => setFtBio(e.target.value)}
                      placeholder="Tell us about your technical interests, coding passions, or achievements..."
                      className="w-full px-4 py-2 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none resize-none"
                    />
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setFirstStep(1)}
                      className="px-4 py-2.5 text-xs font-mono uppercase border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream hover:bg-charcoal/5"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-editorial-solid flex-1 text-center flex items-center justify-center gap-2"
                    >
                      {loading ? 'Activating Student Profile...' : 'Complete Activation & Sign In'}
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 3. FORGOT PASSWORD */}
          {mode === 'forgot-password' && (
            <div>
              {fpStep === 1 ? (
                <form onSubmit={handleForgotPasswordRequestOtp} className="space-y-5">
                  <div className="p-3 bg-canvas border border-charcoal/10 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                    Enter your registered email address or USN. A secure 6-digit OTP will be dispatched to verify your identity.
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      Registered Institutional Email or USN
                    </label>
                    <input
                      type="text"
                      required
                      value={fpIdentifier}
                      onChange={(e) => setFpIdentifier(e.target.value)}
                      placeholder="e.g. adarsh.shet@jnnce.ac.in or 4JN23CS005"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-editorial-solid w-full text-center flex items-center justify-center gap-2"
                    >
                      {loading ? 'Sending OTP...' : 'Request Password Reset OTP'}
                      <Lock className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="text-xs font-mono text-charcoal/60 dark:text-cream/60 hover:text-charcoal dark:hover:text-cream hover:underline"
                    >
                      ← Back to Login
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleForgotPasswordComplete} className="space-y-5">
                  <div className="p-3 bg-olive/10 border border-olive/20 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                    OTP sent to connected email. Enter code and choose your new password.
                    {fpDemoOtpNotice && (
                      <div className="mt-2 p-2 bg-charcoal/10 dark:bg-cream/10 border border-olive/30 font-bold text-olive dark:text-sage">
                        Demo Sandbox OTP Code: <span className="text-sm font-mono tracking-widest">{fpDemoOtpNotice}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      6-Digit OTP Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={fpOtp}
                      onChange={(e) => setFpOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-sm font-mono tracking-widest text-center focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={fpNewPassword}
                      onChange={(e) => setFpNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                    />
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setFpStep(1)}
                      className="px-4 py-2.5 text-xs font-mono uppercase border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream hover:bg-charcoal/5"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-editorial-solid flex-1 text-center flex items-center justify-center gap-2"
                    >
                      {loading ? 'Resetting Password...' : 'Reset Password & Sign In'}
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 4. FORGOT EMAIL */}
          {mode === 'forgot-email' && (
            <div className="space-y-6">
              <form onSubmit={handleForgotEmailLookup} className="space-y-5">
                <div className="p-3 bg-canvas border border-charcoal/10 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                  Enter your University Seat Number (USN). The system will reveal the email address associated with your student profile.
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                    University Seat Number (USN)
                  </label>
                  <input
                    type="text"
                    required
                    value={feUsn}
                    onChange={(e) => setFeUsn(e.target.value.toUpperCase())}
                    placeholder="e.g. 4JN23CS005"
                    className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono uppercase focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-editorial-solid w-full text-center flex items-center justify-center gap-2"
                  >
                    {loading ? 'Searching Department Roster...' : 'Lookup Connected Email'}
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>
              </form>

              {feResult && (
                <div className="p-4 bg-canvas border border-charcoal/20 dark:border-cream/20 space-y-3">
                  <div className="flex items-center gap-2 text-olive dark:text-sage font-bold font-mono text-xs">
                    <UserCheck className="w-4 h-4" />
                    <span>Student Found: {feResult.full_name}</span>
                  </div>
                  <div className="text-xs font-mono text-charcoal dark:text-cream">
                    Connected Email: <span className="font-bold underline text-sm">{feResult.masked_email}</span>
                  </div>
                  <div className="text-[11px] font-mono text-charcoal/70 dark:text-cream/70 bg-charcoal/5 dark:bg-cream/5 p-2.5 border-l-2 border-olive dark:border-sage">
                    {feResult.has_completed_first_login ? (
                      <>
                        You have already completed your Sign up. Please Login using this email and your password.
                        <br />
                        <em>To change your email address after sign up, please contact the COSMOS coordinator.</em>
                      </>
                    ) : (
                      <>
                        You have not yet completed Sign Up. Use the <strong>Sign up as a student </strong> tab with your USN to set up your account.
                      </>
                    )}
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode(feResult.has_completed_first_login ? 'login' : 'first-time');
                        setLoginIdentifier(feResult.masked_email);
                        setFtUsn(feUsn);
                      }}
                      className="btn-editorial-outline w-full text-center text-xs"
                    >
                      {feResult.has_completed_first_login ? 'Proceed to Sign In' : 'Activate Account Now'} →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
