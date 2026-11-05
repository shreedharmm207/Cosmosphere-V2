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
      title={confirmedReg ? 'Admission Pass Confirmed' : `Enrolment: ${event.title}`}
    >
      {confirmedReg ? (
        <div className="text-center py-4 space-y-6 animate-fadeIn">
          <div className="w-14 h-14 bg-olive text-canvas dark:bg-sage dark:text-obsidian flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-olive dark:text-sage font-bold block">
              COSMOS Assembly Pass Issued
            </span>
            <h4 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
              Admission Registered
            </h4>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1 font-sans">
              You are officially registered for <span className="font-semibold text-charcoal dark:text-cream">{event.title}</span>.
            </p>
          </div>

          {/* Reference Receipt Card */}
          <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-left space-y-4">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                Pass Docket Identifier
              </span>
              <button
                onClick={copyRefCode}
                className="flex items-center gap-1 text-xs text-olive dark:text-sage font-mono hover:opacity-80"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="text-center py-2">
              <span className="font-mono text-3xl font-black tracking-widest text-charcoal dark:text-cream">
                {confirmedReg.registration_ref}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono pt-3 border-t editorial-rule text-charcoal dark:text-cream">
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Scholar:</span>
                <span className="font-bold">{confirmedReg.student_name}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">VTU USN:</span>
                <span className="font-bold">{confirmedReg.usn}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Assembly Hall:</span>
                <span>{event.venue}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Session Schedule:</span>
                <span>{new Date(event.start_time).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
            Present this Pass ID at the symposium entrance or attendance verification terminal.
          </p>

          <button
            onClick={handleClose}
            className="w-full btn-editorial-solid"
          >
            Acknowledge & Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Event Summary */}
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-2 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
            <div className="flex items-center gap-2 text-charcoal dark:text-cream font-bold">
              <Calendar className="w-3.5 h-3.5 text-olive dark:text-sage" />
              <span>{new Date(event.start_time).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage" />
              <span>{event.venue}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-olive dark:text-sage" />
              <span>
                Capacity: {event.current_count} / {event.max_capacity} seats filled
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Scholar Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student Name"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">VTU USN</label>
              <input
                type="text"
                required
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                placeholder="4JN22CS..."
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@jnnce.ac.in"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Mobile Contact</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                <option value="CSE">CSE</option>
                <option value="ISE">ISE</option>
                <option value="AIML">AIML</option>
                <option value="ECE">ECE</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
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
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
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
            className="w-full btn-editorial-solid mt-2"
          >
            {loading ? 'Reserving Pass...' : 'Confirm Admission Pass'}
          </button>
        </form>
      )}
    </Modal>
  );
};
