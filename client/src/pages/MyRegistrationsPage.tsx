import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { EventRegistration } from '../types';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, XCircle, Copy, Check, MapPin, Clock, ArrowRight } from 'lucide-react';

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
    if (!window.confirm('Are you sure you want to cancel your seat registration? This will free your seat for another student.')) {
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
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold text-white">Sign In Required</h2>
        <p className="text-xs text-slate-400">Please sign in to view your registered department events.</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-500/20 text-xs font-semibold text-blue-400">
          <Calendar className="w-3.5 h-3.5" />
          <span>Student Portal</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white font-display mt-2">
          My Event Registrations
        </h1>
        <p className="text-xs text-slate-400">
          Official enrollment records for <span className="text-white font-semibold">{user.full_name}</span> ({user.usn || user.email})
        </p>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-400 text-sm">
          Loading your registrations...
        </div>
      ) : registrations.length === 0 ? (
        <div className="cosmic-card p-12 text-center rounded-2xl max-w-md mx-auto space-y-3">
          <Calendar className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No Active Registrations</h3>
          <p className="text-xs text-slate-400">
            You have not registered for any upcoming COSMOS events yet.
          </p>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold transition mt-2"
          >
            <span>Browse Upcoming Events</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {registrations.map((reg) => (
            <div
              key={reg.id}
              className="cosmic-card p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-slate-800"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    reg.status === 'confirmed'
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800'
                      : 'bg-red-950/80 text-red-400 border border-red-800'
                  }`}>
                    {reg.status}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-blue-400 font-mono">
                    <span className="text-slate-500">Ref:</span>
                    <span className="font-bold">{reg.registration_ref}</span>
                    <button
                      onClick={() => handleCopy(reg.registration_ref)}
                      className="p-1 hover:bg-slate-800 rounded transition"
                      title="Copy code"
                    >
                      {copiedId === reg.registration_ref ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-bold text-white font-display">
                  {reg.event_title || 'COSMOS Event'}
                </h3>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  {reg.venue && (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-red-400" />
                      <span>{reg.venue}</span>
                    </div>
                  )}
                  {reg.start_time && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-400" />
                      <span>{new Date(reg.start_time).toLocaleString()}</span>
                    </div>
                  )}
                  <span className="text-slate-500 font-mono">
                    Enrolled on {new Date(reg.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Action */}
              <div>
                {reg.status === 'confirmed' && (
                  <button
                    onClick={() => handleCancel(reg.id)}
                    disabled={cancellingId === reg.id}
                    className="px-3.5 py-1.5 bg-red-950/60 hover:bg-red-900 border border-red-800 text-red-300 rounded-xl text-xs font-semibold transition"
                  >
                    {cancellingId === reg.id ? 'Cancelling...' : 'Cancel Registration'}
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
