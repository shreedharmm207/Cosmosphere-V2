import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { EventRegistration } from '../types';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { Calendar, Copy, Check, MapPin, Clock, ArrowRight } from 'lucide-react';

export const MyRegistrationsPage: React.FC = () => {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadRegistrations = async () => {
    try {
      const res = await api.getMyRegistrations();
      setRegistrations(res.registrations);
    } catch (err) {
      console.error('Failed to load my registrations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegistrations();
  }, []);

  const handleCopy = (ref: string) => {
    navigator.clipboard.writeText(ref);
    setCopiedId(ref);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel your seat registration? This will release your pass back to the departmental pool.')) {
      return;
    }
    setCancellingId(id);
    try {
      await api.cancelRegistration(id);
      await loadRegistrations();
    } catch (err: any) {
      alert(err.message || 'Cancellation failed');
    } finally {
      setCancellingId(null);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-24 px-4 text-center space-y-4">
        <h2 className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
          Authentication Required
        </h2>
        <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
          Please sign in to view your departmental admission passes.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
      {/* Editorial Header */}
      <div className="border-b editorial-rule pb-8 space-y-3">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
            Departmental Admission Ledger
          </span>
          <span className="h-px w-12 bg-charcoal/20 dark:bg-cream/20"></span>
          <span className="text-[10px] uppercase tracking-widest font-mono text-charcoal-subtle dark:text-cream-subtle">
            Student Docket
          </span>
        </div>

        <h1 className="font-serif text-4xl sm:text-6xl font-black text-charcoal dark:text-cream tracking-tight">
          My Assembly Passes
        </h1>
        <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
          Enrolled scholar: <span className="text-charcoal dark:text-cream font-bold">{user.full_name}</span> ({user.usn || user.email})
        </p>
      </div>

      {loading ? (
        <div className="text-center py-24 text-charcoal-subtle dark:text-cream-subtle font-mono text-sm">
          Retrieving admission docket...
        </div>
      ) : registrations.length === 0 ? (
        <div className="border border-dashed editorial-rule p-12 text-center max-w-lg mx-auto space-y-4">
          <Calendar className="w-8 h-8 text-olive dark:text-sage mx-auto" />
          <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream">
            No Active Registrations
          </h3>
          <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans max-w-sm mx-auto">
            You do not currently hold confirmed admission passes for upcoming COSMOS symposiums or hackathons.
          </p>
          <div className="pt-2">
            <Link
              to="/events"
              className="btn-editorial-solid"
            >
              <span>Browse Open Assemblies</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {registrations.map((reg) => (
            <div
              key={reg.id}
              className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 group"
            >
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                  <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                    reg.status === 'confirmed'
                      ? 'bg-canvas dark:bg-obsidian text-olive dark:text-sage border border-olive/30 dark:border-sage/30'
                      : 'bg-canvas dark:bg-obsidian text-red-600 dark:text-red-400 border border-red-500/30'
                  }`}>
                    {reg.status}
                  </span>
                  <div className="flex items-center gap-1.5 text-charcoal dark:text-cream">
                    <span className="text-charcoal-subtle dark:text-cream-subtle">Pass ID:</span>
                    <span className="font-bold">{reg.registration_ref}</span>
                    <button
                      onClick={() => handleCopy(reg.registration_ref)}
                      className="p-1 hover:bg-charcoal/10 dark:hover:bg-cream/10 transition"
                      title="Copy code"
                    >
                      {copiedId === reg.registration_ref ? (
                        <Check className="w-3.5 h-3.5 text-olive dark:text-sage" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-charcoal-subtle dark:text-cream-subtle" />
                      )}
                    </button>
                  </div>
                </div>

                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">
                  {reg.event_title || 'COSMOS Symposium Event'}
                </h3>

                <div className="flex flex-wrap items-center gap-6 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle pt-1">
                  {reg.start_time && (
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(reg.start_time).toLocaleString()}</span>
                    </div>
                  )}
                  {reg.venue && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{reg.venue}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action column */}
              <div className="flex items-center gap-4 w-full md:w-auto justify-end border-t md:border-t-0 editorial-rule pt-4 md:pt-0">
                {reg.status === 'confirmed' && (
                  <button
                    onClick={() => handleCancel(reg.id)}
                    disabled={cancellingId === reg.id}
                    className="text-xs font-mono uppercase tracking-wider text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                  >
                    {cancellingId === reg.id ? 'Releasing...' : 'Relinquish Pass'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
