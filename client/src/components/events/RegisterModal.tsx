import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { CosmosEvent, EventRegistration } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { CheckCircle2, AlertCircle, Copy, Check, Calendar, MapPin, Users } from 'lucide-react';

interface RegisterModalProps {
  event: CosmosEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  event,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [name, setName] = useState(user?.full_name || '');
  const [usn, setUsn] = useState(user?.usn || '');
  const [email, setEmail] = useState(user?.email || '');
  const [department, setDepartment] = useState(user?.department || 'CSE');
  const [semester, setSemester] = useState<number>(user?.semester || 6);
  const [section, setSection] = useState(user?.section || 'A');
  const [phone, setPhone] = useState(user?.phone || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedReg, setConfirmedReg] = useState<EventRegistration | null>(null);
  const [copied, setCopied] = useState(false);

  if (!event) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.registerForEvent(event.id, {
        student_name: name,
        usn: usn.trim().toUpperCase(),
        email: email.trim(),
        department,
        semester: Number(semester),
        section: section.trim().toUpperCase(),
        phone: phone.trim(),
      });

      setConfirmedReg(res.registration);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const copyRefCode = () => {
    if (confirmedReg?.registration_ref) {
      navigator.clipboard.writeText(confirmedReg.registration_ref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClose = () => {
    setConfirmedReg(null);
    setError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={confirmedReg ? 'Registration Confirmed!' : `Register: ${event.title}`}
    >
      {confirmedReg ? (
        <div className="text-center py-4 space-y-4 animate-fadeIn">
          <div className="w-16 h-16 rounded-full bg-emerald-950/80 border-2 border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/10">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h4 className="text-xl font-bold text-white font-display">Seat Confirmed</h4>
            <p className="text-xs text-slate-400 mt-1">
              You are officially registered for <span className="text-slate-200 font-semibold">{event.title}</span>.
            </p>
          </div>

          {/* Reference Receipt Card */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-left space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                Official Reference ID
              </span>
              <button
                onClick={copyRefCode}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 font-mono"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="text-center py-1">
              <span className="font-mono text-2xl font-black tracking-widest text-blue-400">
                {confirmedReg.registration_ref}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-900 text-slate-300">
              <div>
                <span className="text-slate-500 block">Student:</span>
                <span className="font-semibold">{confirmedReg.student_name}</span>
              </div>
              <div>
                <span className="text-slate-500 block">USN:</span>
                <span className="font-mono font-semibold">{confirmedReg.usn}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Venue:</span>
                <span>{event.venue}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Date & Time:</span>
                <span>{new Date(event.start_time).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Please show this Reference ID at the event venue entry or registration desk.
          </p>

          <button
            onClick={handleClose}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Event Summary */}
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-blue-400 font-semibold">
              <Calendar className="w-3.5 h-3.5" />
              <span>{new Date(event.start_time).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <MapPin className="w-3.5 h-3.5" />
              <span>{event.venue}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <Users className="w-3.5 h-3.5" />
              <span>
                Capacity: {event.current_count} / {event.max_capacity} enrolled
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-950/70 border border-red-800 rounded-xl text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student Name"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">VTU USN</label>
              <input
                type="text"
                required
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@jnnce.ac.in"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Mobile</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              >
                <option value="CSE">CSE</option>
                <option value="ISE">ISE</option>
                <option value="AIML">AIML</option>
                <option value="ECE">ECE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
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
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-xs focus:border-blue-500 focus:outline-none"
              >
                <option value="A">Sec A</option>
                <option value="B">Sec B</option>
                <option value="C">Sec C</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-blue-600/25"
          >
            {loading ? 'Validating & Reserving Seat...' : 'Confirm Registration'}
          </button>
        </form>
      )}
    </Modal>
  );
};
