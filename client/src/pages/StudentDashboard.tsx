import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { EventItem, Badge, Certificate, NotificationItem } from '../types';
import { getGoogleCalendarUrl, downloadICSFile } from '../utils/calendar';
import {
  Calendar,
  Award,
  CheckCircle2,
  Clock,
  Sparkles,
  ExternalLink,
  PlusCircle,
  AlertCircle,
  FileText,
  Bell,
  Download,
  BookOpen,
  Send,
  Users,
  ShieldCheck,
} from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'passes' | 'badges' | 'certificates' | 'propose' | 'delegated' | 'notices'>('passes');

  const [registrations, setRegistrations] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<EventItem[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [myProposals, setMyProposals] = useState<EventItem[]>([]);

  // Delegated events state
  const [delegatedEvents, setDelegatedEvents] = useState<EventItem[]>([]);
  const [selectedDelegatedEventId, setSelectedDelegatedEventId] = useState<string>('');
  const [delegatedAttendance, setDelegatedAttendance] = useState<any[]>([]);

  // Propose Event Form
  const [propTitle, setPropTitle] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propCategory, setPropCategory] = useState<'Technical' | 'Cultural' | 'Sports'>('Technical');
  const [propDate, setPropDate] = useState('2026-12-10T10:00');
  const [propVenue, setPropVenue] = useState('CSE Seminar Hall');
  const [propCapacity, setPropCapacity] = useState(100);
  const [propSemesters, setPropSemesters] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    loadStudentData();
  }, [user]);

  const loadStudentData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [regsRes, eventsRes, badgesRes, certsRes, notifsRes] = await Promise.all([
        api.getMyRegistrations().catch(() => ({ registrations: [] })),
        api.getEvents({ status: 'upcoming' }).catch(() => ({ events: [] })),
        api.getMyBadges().catch(() => ({ badges: [] })),
        api.getMyCertificates().catch(() => ({ certificates: [] })),
        api.getNotifications().catch(() => ({ notifications: [] })),
      ]);

      setRegistrations(regsRes.registrations || []);
      const allEvents = eventsRes.events || [];
      setUpcomingEvents(allEvents);
      setBadges(badgesRes.badges || []);
      setCertificates(certsRes.certificates || []);
      setNotifications(notifsRes.notifications || []);

      // Check proposals and delegated events
      if (user) {
        const userProposals = allEvents.filter((e: any) => e.proposed_by === user.id);
        setMyProposals(userProposals);

        // Check if student is coordinator for any event
        const delegated: EventItem[] = [];
        for (const evt of allEvents) {
          try {
            const coords = await api.getEventCoordinators(evt.id);
            if (coords.coordinators?.some((c: any) => c.user_id === user.id)) {
              delegated.push(evt);
            }
          } catch (e) {
            // Ignore
          }
        }
        setDelegatedEvents(delegated);
        if (delegated.length > 0) {
          setSelectedDelegatedEventId(delegated[0].id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load student dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDelegatedEventId && activeTab === 'delegated') {
      loadDelegatedAttendance(selectedDelegatedEventId);
    }
  }, [selectedDelegatedEventId, activeTab]);

  const loadDelegatedAttendance = async (eventId: string) => {
    try {
      const res = await api.getEventRegistrations(eventId);
      setDelegatedAttendance(res.attendees || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handle1ClickRegister = async (eventId: string) => {
    setError(null);
    try {
      await api.registerForEventQuick(eventId);
      setSuccessMsg('One-Click Pass generated instantly using your CSE student record!');
      await loadStudentData();
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    }
  };

  const handleProposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.proposeEvent({
        title: propTitle.trim(),
        description: propDesc.trim(),
        category: propCategory,
        event_date: new Date(propDate).toISOString(),
        registration_deadline: new Date(Date.now() + 86400000 * 5).toISOString(),
        venue: propVenue.trim(),
        capacity: Number(propCapacity),
        eligible_semesters: propSemesters,
      });
      setSuccessMsg('Event proposal submitted to Faculty Coordinators for review.');
      setPropTitle('');
      setPropDesc('');
      await loadStudentData();
      setActiveTab('propose');
    } catch (err: any) {
      setError(err.message || 'Proposal submission failed.');
    }
  };

  const handleDelegatedAttendanceToggle = async (regId: string, currentStatus: boolean) => {
    try {
      await api.markAttendance(regId, !currentStatus);
      setDelegatedAttendance((prev) =>
        prev.map((r) =>
          r.id === regId
            ? { ...r, attended: !currentStatus, attended_at: !currentStatus ? new Date().toISOString() : null }
            : r
        )
      );
    } catch (err: any) {
      setError(err.message || 'Attendance action failed.');
    }
  };

  const registeredEventIds = new Set(registrations.map((r) => r.event_id));
  const availableToRegister = upcomingEvents.filter((e) => !registeredEventIds.has(e.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Editorial Student Identity Card */}
      <div className="border-b editorial-rule pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
              Department of Computer Science & Engineering
            </span>
            <span className="h-px w-10 bg-charcoal/20 dark:bg-cream/20"></span>
            <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
              Student Activity Hub
            </span>
          </div>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-5xl text-charcoal dark:text-cream tracking-tight mt-2">
            {user?.full_name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
            <span className="font-bold text-olive dark:text-sage">USN: {user?.usn || '4JN23CS001'}</span>
            <span>•</span>
            <span>Sem {user?.semester || 6} (Section {user?.section || 'A'})</span>
            <span>•</span>
            <span>{user?.email}</span>
            {delegatedEvents.length > 0 && (
              <span className="px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian text-[10px] uppercase font-bold tracking-wider">
                Event Lead Active ({delegatedEvents.length})
              </span>
            )}
          </div>
        </div>

        {/* Quick Stats Pill Bar */}
        <div className="flex items-center gap-6 text-center border-t md:border-t-0 md:border-l border-charcoal/10 dark:border-cream/10 pt-4 md:pt-0 md:pl-8">
          <div>
            <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
              {registrations.length}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
              Events
            </div>
          </div>
          <div>
            <div className="font-serif font-black text-2xl text-olive dark:text-sage">
              {badges.length}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
              Badges
            </div>
          </div>
          <div>
            <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
              {certificates.length}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
              Credentials
            </div>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border-l-4 border-red-600 dark:border-red-400 text-red-800 dark:text-red-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}
      {successMsg && (
        <div className="mb-6 p-4 bg-olive/10 dark:bg-sage/10 border-l-4 border-olive dark:border-sage text-olive dark:text-sage text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Student Nav Tabs */}
      <div className="flex flex-wrap gap-2 sm:gap-4 border-b editorial-rule pb-3 mb-8 text-xs font-mono uppercase tracking-wider">
        {[
          { key: 'passes', label: 'My Event Passes', count: registrations.length },
          { key: 'badges', label: 'Rewarding Badges', count: badges.length },
          { key: 'certificates', label: 'Verifiable Certificates', count: certificates.length },
          { key: 'propose', label: 'Propose Event', count: myProposals.length },
          ...(delegatedEvents.length > 0 ? [{ key: 'delegated', label: 'Delegated Operations', count: delegatedEvents.length }] : []),
          { key: 'notices', label: 'Notices & Reminders', count: notifications.length },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key as any)}
            className={`py-1.5 px-3 transition-colors flex items-center gap-2 ${
              activeTab === t.key
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-muted dark:text-cream-muted hover:text-charcoal dark:hover:text-cream hover:bg-canvas-subtle dark:hover:bg-obsidian-subtle'
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.2 ${
                activeTab === t.key
                  ? 'bg-canvas text-olive dark:bg-obsidian dark:text-sage'
                  : 'bg-charcoal/10 dark:bg-cream/10 text-charcoal dark:text-cream'
              }`}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Passes & 1-Click Registration */}
      {activeTab === 'passes' && (
        <div className="space-y-12">
          {/* Section A: 1-Click Registration Spotlight */}
          {availableToRegister.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                    1-Click Fast Pass Registration
                  </h3>
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-0.5">
                    No repetitive forms. Claim your entry badge instantly using your verified student identity.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableToRegister.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border-t-2 border-olive dark:border-sage flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle mb-2">
                        <span className="font-bold text-olive dark:text-sage">{evt.category}</span>
                        <span>{new Date(evt.start_time || evt.event_date || Date.now()).toLocaleDateString()}</span>
                      </div>
                      <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                        {evt.title}
                      </h4>
                      <p className="mt-2 text-xs text-charcoal-muted dark:text-cream-muted line-clamp-2">
                        {evt.description}
                      </p>
                      <div className="mt-3 text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle space-y-1">
                        <div>Venue: {evt.venue || 'Campus Auditorium'}</div>
                        <div>Slots: {evt.capacity ? `${evt.registered_count || 0}/${evt.capacity}` : 'Open'}</div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-charcoal/10 dark:border-cream/10 flex items-center justify-between">
                      <button
                        onClick={() => handle1ClickRegister(evt.id)}
                        className="btn-editorial-solid text-xs py-1.5 px-4 flex items-center gap-1.5 w-full justify-center"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>1-Click Fast Register</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section B: My Active Registered Passes */}
          <div>
            <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream mb-4">
              My Active Passes & Verified Participation
            </h3>

            {registrations.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
                <Calendar className="w-8 h-8 text-olive dark:text-sage mx-auto mb-2 opacity-50" />
                <p className="font-serif text-charcoal dark:text-cream font-bold">No Event Registrations Yet</p>
                <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                  Use the 1-Click Fast Pass options above to register for upcoming Technical, Cultural, and Sports events.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {registrations.map((reg) => {
                  const evtDate = new Date(reg.event_date || Date.now());
                  const googleCalUrl = getGoogleCalendarUrl(
                    reg.event_title || 'COSMOS Event',
                    reg.event_description || 'JNNCE Department of Computer Science & Engineering',
                    reg.venue || 'JNNCE Campus',
                    evtDate,
                    new Date(evtDate.getTime() + 7200000)
                  );

                  return (
                    <div
                      key={reg.id}
                      className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 flex flex-col md:flex-row md:items-center justify-between gap-6"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold">
                            {reg.event_category || 'Technical'}
                          </span>
                          <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                            Ref #{reg.id.slice(-6).toUpperCase()}
                          </span>
                          {reg.attended ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-olive dark:text-sage uppercase font-mono px-2 py-0.5 bg-olive/10 dark:bg-sage/10">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Verified Present</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                              Confirmed Registration
                            </span>
                          )}
                        </div>

                        <h4 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                          {reg.event_title}
                        </h4>

                        <div className="flex flex-wrap gap-4 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                          <div>Date: {evtDate.toLocaleDateString()} at {evtDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          <div>Venue: {reg.venue || 'CSE Seminar Hall'}</div>
                        </div>
                      </div>

                      {/* Calendar and Action Buttons */}
                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <a
                          href={googleCalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Google Calendar</span>
                        </a>
                        <button
                          onClick={() =>
                            downloadICSFile(
                              reg.event_title || 'COSMOS Event',
                              reg.event_description || 'JNNCE Department of Computer Science & Engineering',
                              reg.venue || 'JNNCE Campus',
                              evtDate,
                              new Date(evtDate.getTime() + 7200000)
                            )
                          }
                          className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                          title="Download Apple / Outlook .ICS Calendar entry"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>.ICS File</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Rewarding Badges */}
      {activeTab === 'badges' && (
        <div className="space-y-6">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Participation & Excellence Badges
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Earned dynamically by attending hackathons, presenting papers, participating in cultural showcases, and contributing to the departmental magazine.
            </p>
          </div>

          {badges.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
              <Award className="w-8 h-8 text-olive dark:text-sage mx-auto mb-2 opacity-50" />
              <p className="font-serif text-charcoal dark:text-cream font-bold">No Badges Unlocked Yet</p>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                Your first verified attendance at an event or article publication will unlock your starter badges!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {badges.map((b) => (
                <div
                  key={b.id}
                  className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 flex items-start gap-4"
                >
                  <div className="text-3xl p-3 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 shrink-0">
                    {b.icon || '🎖️'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-mono uppercase tracking-widest px-1.5 py-0.5 bg-olive/10 dark:bg-sage/10 text-olive dark:text-sage font-bold">
                        {b.tier}
                      </span>
                      {b.earned_at && (
                        <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                          {new Date(b.earned_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream mt-1">
                      {b.title}
                    </h4>
                    <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1 leading-relaxed">
                      {b.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Verifiable Certificates */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Verifiable Credentials & Merit Certificates
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Issued for event winners, student leads, and verified attendees. Each credential carries an immutable public verification code.
            </p>
          </div>

          {certificates.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
              <ShieldCheck className="w-8 h-8 text-olive dark:text-sage mx-auto mb-2 opacity-50" />
              <p className="font-serif text-charcoal dark:text-cream font-bold">No Certificates Issued Yet</p>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                Certificates are issued following event completion by the COSMOS Faculty Coordinators.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {certificates.map((c) => (
                <div
                  key={c.id}
                  className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border-2 border-olive/30 dark:border-sage/30 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                      <span className="font-bold text-olive dark:text-sage">
                        {(c.certificate_type || c.type || 'participation').toUpperCase()}
                      </span>
                      <span>Ref: {c.certificate_ref}</span>
                    </div>

                    <h4 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                      {c.event_title}
                    </h4>

                    {c.position_title && (
                      <div className="text-xs font-mono font-bold text-olive dark:text-sage">
                        {c.position_title}
                      </div>
                    )}

                    <div className="text-xs font-mono text-charcoal-muted dark:text-cream-muted space-y-1 pt-2 border-t border-charcoal/10 dark:border-cream/10">
                      <div>Issued to: {c.recipient_name} ({c.recipient_usn})</div>
                      <div>Date of Issue: {new Date(c.issue_date || c.issued_at || Date.now()).toLocaleDateString()}</div>
                      <div>Authority: JNNCE CSE Department</div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-charcoal/10 dark:border-cream/10 flex items-center justify-between">
                    <Link
                      to={`/verify/${c.certificate_ref}`}
                      className="text-xs font-mono font-bold text-olive dark:text-sage hover:underline flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Public Certificate</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Propose an Event */}
      {activeTab === 'propose' && (
        <div className="space-y-8">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Student Event Proposal Desk
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Have an idea for a hackathon, cultural celebration, or sports tournament? Submit your proposal here for review by the COSMOS Faculty Coordinator.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Submit Proposal Form */}
            <form
              onSubmit={handleProposeSubmit}
              className="lg:col-span-6 p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4"
            >
              <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                Submit New Event Proposal
              </h4>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Event Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Technical', 'Cultural', 'Sports'] as const).map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setPropCategory(cat)}
                      className={`py-2 text-xs font-mono uppercase tracking-wider border transition ${
                        propCategory === cat
                          ? 'border-olive bg-olive text-canvas dark:border-sage dark:bg-sage dark:text-obsidian font-bold'
                          : 'border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Proposed Event Title
                </label>
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="e.g. Algorithmic Speed Coding Clash 2026"
                  className="input-editorial text-xs w-full py-2"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Detailed Description & Objectives
                </label>
                <textarea
                  required
                  rows={4}
                  value={propDesc}
                  onChange={(e) => setPropDesc(e.target.value)}
                  placeholder="Outline rounds, timeline, technical requirements, and target outcomes..."
                  className="input-editorial text-xs w-full py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                    Proposed Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={propDate}
                    onChange={(e) => setPropDate(e.target.value)}
                    className="input-editorial text-xs w-full py-2"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                    Venue / Lab
                  </label>
                  <input
                    type="text"
                    required
                    value={propVenue}
                    onChange={(e) => setPropVenue(e.target.value)}
                    placeholder="e.g. CSE Project Lab 3"
                    className="input-editorial text-xs w-full py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Expected Participant Capacity
                </label>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={propCapacity}
                  onChange={(e) => setPropCapacity(Number(e.target.value))}
                  className="input-editorial text-xs w-full py-2"
                />
              </div>

              <button type="submit" className="btn-editorial-solid text-xs w-full py-2.5">
                <Send className="w-3.5 h-3.5" />
                <span>Submit Proposal for Faculty Clearance</span>
              </button>
            </form>

            {/* My Proposals Status Tracker */}
            <div className="lg:col-span-6 space-y-4">
              <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                My Submitted Proposals Status
              </h4>

              {myProposals.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono">
                    You haven't proposed any events yet.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {myProposals.map((prop) => (
                    <div
                      key={prop.id}
                      className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest">
                        <span className="text-olive dark:text-sage font-bold">{prop.category}</span>
                        <span
                          className={`px-2 py-0.5 font-bold ${
                            prop.approval_status === 'approved'
                              ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian'
                              : prop.approval_status === 'rejected'
                              ? 'bg-red-600 text-white'
                              : 'bg-charcoal/15 dark:bg-cream/15 text-charcoal dark:text-cream'
                          }`}
                        >
                          {prop.approval_status || 'PENDING'}
                        </span>
                      </div>

                      <h5 className="font-serif font-bold text-base text-charcoal dark:text-cream">
                        {prop.title}
                      </h5>

                      <p className="text-xs text-charcoal-muted dark:text-cream-muted line-clamp-2">
                        {prop.description}
                      </p>

                      {prop.rejection_reason && (
                        <div className="p-2.5 bg-red-500/10 border-l-2 border-red-600 text-[11px] font-mono text-red-800 dark:text-red-200 mt-2">
                          <span className="font-bold">Faculty Feedback:</span> {prop.rejection_reason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Delegated Operations (If Student is Event Lead) */}
      {activeTab === 'delegated' && delegatedEvents.length > 0 && (
        <div className="space-y-8">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Delegated Event Coordinator Desk
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Faculty coordinators have delegated operational responsibility to you for the following events. You can manage registrations, mark spot attendance, and verify attendee check-ins.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <span className="text-xs font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle">
              Manage Delegated Event:
            </span>
            <select
              value={selectedDelegatedEventId}
              onChange={(e) => setSelectedDelegatedEventId(e.target.value)}
              className="input-editorial text-xs py-1.5 px-3 min-w-[260px]"
            >
              {delegatedEvents.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.category})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                Spot Attendance Desk: {delegatedEvents.find((e) => e.id === selectedDelegatedEventId)?.title}
              </h4>
              <span className="text-xs font-mono text-olive dark:text-sage font-bold">
                Total Registered: {delegatedAttendance.length}
              </span>
            </div>

            {delegatedAttendance.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
                <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                  No registered attendees yet for this event.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-charcoal/10 dark:border-cream/10">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule uppercase tracking-wider text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                    <tr>
                      <th className="p-3">USN</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Sem/Sec</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Attendance Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal/5 dark:divide-cream/5">
                    {delegatedAttendance.map((att) => (
                      <tr key={att.id} className="hover:bg-olive/5 dark:hover:bg-sage/5 transition">
                        <td className="p-3 font-bold text-charcoal dark:text-cream">{att.usn || 'N/A'}</td>
                        <td className="p-3 font-sans font-medium text-charcoal dark:text-cream">{att.full_name}</td>
                        <td className="p-3">{att.semester ? `Sem ${att.semester} - ${att.section || ''}` : 'N/A'}</td>
                        <td className="p-3">
                          {att.attended ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-olive dark:text-sage uppercase">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Present</span>
                            </span>
                          ) : (
                            <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle uppercase">
                              Registered
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => handleDelegatedAttendanceToggle(att.id, !!att.attended)}
                            className={`text-[11px] font-mono px-3 py-1 border transition ${
                              att.attended
                                ? 'border-red-600/30 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                                : 'border-olive dark:border-sage text-olive dark:text-sage hover:bg-olive/10 dark:hover:bg-sage/10 font-bold'
                            }`}
                          >
                            {att.attended ? 'Revoke' : 'Mark Present ✓'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 6: Notices & Broadcasts */}
      {activeTab === 'notices' && (
        <div className="space-y-6">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Departmental Notices & Timely Reminders
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Broadcasts from Faculty Coordinators and Event Leads regarding Cultural, Sports, and Technical activities.
            </p>
          </div>

          {notifications.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
              <Bell className="w-8 h-8 text-olive dark:text-sage mx-auto mb-2 opacity-50" />
              <p className="font-serif text-charcoal dark:text-cream font-bold">No Active Notices</p>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                You are all caught up on departmental broadcasts.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border-l-2 border-olive dark:border-sage space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                    <span className="font-bold text-olive dark:text-sage">{n.category}</span>
                    <span>{new Date(n.created_at).toLocaleDateString()}</span>
                  </div>
                  <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                    {n.title}
                  </h4>
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans leading-relaxed">
                    {n.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
