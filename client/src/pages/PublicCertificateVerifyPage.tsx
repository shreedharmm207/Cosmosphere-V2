import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Certificate } from '../types';
import { ShieldCheck, AlertCircle, Award, Printer, ArrowLeft, CheckCircle2, Share2 } from 'lucide-react';

export const PublicCertificateVerifyPage: React.FC = () => {
  const { ref } = useParams<{ ref: string }>();
  const [cert, setCert] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ref) {
      setError('No certificate reference specified.');
      setLoading(false);
      return;
    }

    async function verify() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.verifyPublicCertificate(ref!);
        setCert(res.certificate);
      } catch (err: any) {
        setError(err.message || 'Invalid or revoked certificate reference.');
      } finally {
        setLoading(false);
      }
    }

    verify();
  }, [ref]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
      <div className="mb-8 flex items-center justify-between">
        <Link
          to="/"
          className="text-xs font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle hover:text-olive dark:hover:text-sage flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Cosmosphere</span>
        </Link>

        {cert && (
          <button
            onClick={handlePrint}
            className="btn-editorial-outline text-xs py-1.5 px-4 flex items-center gap-2 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Official Credential</span>
          </button>
        )}
      </div>

      {loading && (
        <div className="py-24 text-center">
          <div className="w-8 h-8 border-2 border-olive dark:border-sage border-t-transparent animate-spin mx-auto mb-4"></div>
          <p className="font-mono text-xs uppercase tracking-widest text-charcoal-muted dark:text-cream-muted">
            Verifying credential against institutional ledger...
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="p-8 bg-red-500/10 border-2 border-red-600 dark:border-red-400 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-600 dark:text-red-400 mx-auto" />
          <h2 className="font-serif font-black text-2xl text-red-900 dark:text-red-200">
            Unverified Credential Reference
          </h2>
          <p className="font-sans text-xs text-red-800 dark:text-red-300 max-w-md mx-auto">
            The reference code <code className="font-mono font-bold">{ref}</code> could not be validated against the JNNCE Department of Computer Science & Engineering official certificate records.
          </p>
        </div>
      )}

      {cert && !loading && (
        <div className="space-y-8">
          {/* Certificate Masthead */}
          <div className="relative p-10 sm:p-14 bg-canvas-surface dark:bg-obsidian-surface border-4 border-olive dark:border-sage text-center space-y-8 shadow-none">
            {/* Corner Decorative Brackets */}
            <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-olive dark:border-sage"></div>
            <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-olive dark:border-sage"></div>
            <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-olive dark:border-sage"></div>
            <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-olive dark:border-sage"></div>

            {/* Department Header */}
            <div>
              <div className="text-[11px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
                Jawaharlal Nehru National College of Engineering
              </div>
              <div className="text-xs uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-mono mt-1">
                Department of Computer Science & Engineering • COSMOS Forum
              </div>
              <div className="h-0.5 w-24 bg-olive dark:bg-sage mx-auto mt-4"></div>
            </div>

            {/* Title */}
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] font-mono text-charcoal-subtle dark:text-cream-subtle">
                Certificate of
              </span>
              <h1 className="font-serif font-black text-3xl sm:text-5xl text-charcoal dark:text-cream tracking-tight uppercase mt-2">
                {cert.certificate_type === 'winner'
                  ? 'First Place & Excellence'
                  : cert.certificate_type === 'runner_up'
                  ? 'Runner Up & Distinction'
                  : cert.certificate_type === 'coordinator'
                  ? 'Leadership & Organization'
                  : cert.certificate_type === 'merit'
                  ? 'Meritorious Achievement'
                  : 'Active Participation'}
              </h1>
            </div>

            {/* Recipient Details */}
            <div className="space-y-3 max-w-xl mx-auto">
              <p className="text-xs font-serif italic text-charcoal-muted dark:text-cream-muted">
                This institutional credential certifies that
              </p>
              <h2 className="font-serif font-black text-2xl sm:text-4xl text-olive dark:text-sage tracking-wide underline decoration-olive/30 dark:decoration-sage/30 underline-offset-8">
                {cert.recipient_name}
              </h2>
              <p className="text-xs font-mono tracking-widest text-charcoal dark:text-cream font-bold">
                USN: {cert.recipient_usn}
              </p>
              <p className="text-xs font-sans text-charcoal-muted dark:text-cream-muted leading-relaxed pt-2">
                has successfully participated and distinguished themselves in{' '}
                <span className="font-bold text-charcoal dark:text-cream">{cert.event_title}</span>
                {cert.position_title && (
                  <span> as <strong className="text-olive dark:text-sage">{cert.position_title}</strong></span>
                )}
                , conducted under the aegis of the COSMOS Forum and Department of Computer Science & Engineering.
              </p>
            </div>

            {/* Official Signatures & Verification Badge */}
            <div className="pt-10 border-t border-charcoal/15 dark:border-cream/15 grid grid-cols-1 sm:grid-cols-3 gap-8 items-end text-xs font-mono">
              <div className="space-y-1">
                <div className="h-px w-28 bg-charcoal/30 dark:bg-cream/30 mx-auto mb-2"></div>
                <div className="font-bold text-charcoal dark:text-cream">Faculty Coordinator</div>
                <div className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">COSMOS Forum, JNNCE</div>
              </div>

              <div className="flex flex-col items-center">
                <div className="p-3 bg-olive/10 dark:bg-sage/10 border border-olive dark:border-sage rounded-full mb-2">
                  <ShieldCheck className="w-8 h-8 text-olive dark:text-sage" />
                </div>
                <span className="text-[9px] uppercase tracking-widest font-bold text-olive dark:text-sage">
                  Cryptographically Verified
                </span>
                <span className="text-[9px] text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Ref: {cert.certificate_ref}
                </span>
              </div>

              <div className="space-y-1">
                <div className="h-px w-28 bg-charcoal/30 dark:bg-cream/30 mx-auto mb-2"></div>
                <div className="font-bold text-charcoal dark:text-cream">Head of Department</div>
                <div className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">Dept. of Computer Science & Engg.</div>
              </div>
            </div>

            <div className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
              Date of Issuance: {new Date(cert.issue_date || cert.issued_at || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>

          {/* Verification Audit Card */}
          <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-olive dark:text-sage shrink-0" />
              <div>
                <div className="text-xs font-mono font-bold text-charcoal dark:text-cream uppercase">
                  Institutional Ledger Verification
                </div>
                <div className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                  Official tamper-proof certificate published by JNNCE CSE.
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                alert('Public verification URL copied to clipboard!');
              }}
              className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy Public Verification Link</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
