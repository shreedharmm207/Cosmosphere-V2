import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { EventItem, EventCoordinator, User } from '../types';
import {
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  Award,
  Send,
  UserPlus,
  Trash2,
  Clock,
  ShieldCheck,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Search,
  Sparkles,
} from 'lucide-react';

export const CoordinatorDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'events' | 'proposals' | 'coordinators' | 'attendance' | 'certificates' | 'broadcast'>('events');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Proposals
  const [proposals, setProposals] = useState<EventItem[]>([]);
  const [rejectReason, setRejectReason] = useState<{ [id: string]: string }>({});

  // Event Coordinators
  const [coordinators, setCoordinators] = useState<EventCoordinator[]>([]);
  const [candidateStudents, setCandidateStudents] = useState<User[]>([]);
  const [newCoordUserId, setNewCoordUserId] = useState('');
  const [newCoordRoleDesc, setNewCoordRoleDesc] = useState('Student Lead Coordinator');

  // Attendance
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [attendanceSearch, setAttendanceSearch] = useState('');

  // Certificate Issuance
  const [certRecipientName, setCertRecipientName] = useState('');
  const [certRecipientUsn, setCertRecipientUsn] = useState('');
  const [certType, setCertType] = useState<'participation' | 'merit' | 'winner' | 'runner_up' | 'coordinator'>('participation');
  const [certPosition, setCertPosition] = useState('');

  // Broadcast
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastCategory, setBroadcastCategory] = useState<'Cultural' | 'Sports' | 'Technical' | 'General'>('Technical');

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      if (activeTab === 'coordinators') loadCoordinators(selectedEventId);
      if (activeTab === 'attendance') loadAttendance(selectedEventId);
    }
  }, [selectedEventId, activeTab]);

  const loadInitialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [eventsRes, proposalsRes, usersRes] = await Promise.all([
        api.getEvents({ status: 'all' }),
        api.getPendingProposals().catch(() => ({ proposals: [] })),
        api.getAdminUsers().catch(() => ({ users: [] })),
      ]);

      setEvents(eventsRes.events || []);
      setProposals(proposalsRes.proposals || []);
      const studentsOnly = (usersRes.users || []).filter((u: User) =>
        u.roles.includes('student') || !u.roles.some((r) => ['super_admin', 'admin', 'faculty_coordinator'].includes(r))
      );
      setCandidateStudents(studentsOnly);

      if (eventsRes.events?.length > 0 && !selectedEventId) {
        setSelectedEventId(eventsRes.events[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load coordinator data.');
    } finally {
      setLoading(false);
    }
  };

  const loadCoordinators = async (eventId: string) => {
    try {
      const res = await api.getEventCoordinators(eventId);
      setCoordinators(res.coordinators || []);
    } catch (err: any) {
      console.error(err);
    }
  };

  const loadAttendance = async (eventId: string) => {
    try {
      const res = await api.getEventRegistrations(eventId);
      setRegistrations(res.attendees || []);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleApproveProposal = async (id: string) => {
    setError(null);
    try {
      await api.approveProposal(id);
      setSuccessMsg('Event proposal approved and added to active events.');
      await loadInitialData();
    } catch (err: any) {
      setError(err.message || 'Approval failed.');
    }
  };

  const handleRejectProposal = async (id: string) => {
    setError(null);
    const reason = rejectReason[id] || 'Does not align with current department schedule.';
    try {
      await api.rejectProposal(id, reason);
      setSuccessMsg('Event proposal returned to student with remarks.');
      await loadInitialData();
    } catch (err: any) {
      setError(err.message || 'Rejection failed.');
    }
  };

  const handleAddCoordinator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !newCoordUserId) return;
    setError(null);
    try {
      await api.addEventCoordinator(selectedEventId, newCoordUserId, newCoordRoleDesc);
      setSuccessMsg('Student event coordinator access granted successfully.');
      setNewCoordUserId('');
      await loadCoordinators(selectedEventId);
    } catch (err: any) {
      setError(err.message || 'Failed to assign coordinator.');
    }
  };

  const handleRemoveCoordinator = async (userId: string) => {
    if (!selectedEventId) return;
    try {
      await api.removeEventCoordinator(selectedEventId, userId);
      setSuccessMsg('Coordinator delegation revoked.');
      await loadCoordinators(selectedEventId);
    } catch (err: any) {
      setError(err.message || 'Failed to remove coordinator.');
    }
  };

  const handleToggleAttendance = async (regId: string, currentStatus: boolean) => {
    try {
      await api.markAttendance(regId, !currentStatus);
      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === regId
            ? { ...r, attended: !currentStatus, attended_at: !currentStatus ? new Date().toISOString() : null }
            : r
        )
      );
    } catch (err: any) {
      setError(err.message || 'Failed to update attendance.');
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !certRecipientName.trim()) return;
    setError(null);
    try {
      const res = await api.issueCertificate({
        event_id: selectedEventId,
        recipient_name: certRecipientName.trim(),
        recipient_usn: certRecipientUsn.trim().toUpperCase(),
        certificate_type: certType,
        position_title: certPosition.trim() || undefined,
      });
      setSuccessMsg(`Certificate generated! Reference: ${res.certificate.certificate_ref}`);
      setCertRecipientName('');
      setCertRecipientUsn('');
      setCertPosition('');
    } catch (err: any) {
      setError(err.message || 'Failed to issue certificate.');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
    setError(null);
    try {
      await api.broadcastNotification({
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
        category: broadcastCategory,
        event_id: selectedEventId || undefined,
      });
      setSuccessMsg(`Broadcast dispatches successfully to all registered students.`);
      setBroadcastTitle('');
      setBroadcastMessage('');
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch broadcast.');
    }
  };

  const filteredRegistrations = registrations.filter((r) => {
    const q = attendanceSearch.toLowerCase();
    return (
      r.full_name?.toLowerCase().includes(q) ||
      r.usn?.toLowerCase().includes(q) ||
      r.section?.toLowerCase().includes(q)
    );
  });

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Editorial Header */}
      <div className="border-b editorial-rule pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-editorial font-mono font-bold text-olive dark:text-sage">
              COSMOS Operations Desk
            </span>
            <span className="h-px w-10 bg-charcoal/20 dark:bg-cream/20"></span>
            <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
              Official Faculty & Event Governance
            </span>
          </div>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-5xl text-charcoal dark:text-cream tracking-tight mt-2">
            Coordinator Workspace
          </h1>
          <p className="mt-2 text-sm text-charcoal-muted dark:text-cream-muted max-w-2xl font-serif italic">
            Approve student proposals, delegate event roles to student leads, conduct spot attendance verification, and dispatch verifiable credentials.
          </p>
        </div>

        {/* Global Event Selector */}
        {events.length > 0 && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle">
              Active Context:
            </span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="input-editorial text-xs py-1.5 px-3 min-w-[240px] font-medium"
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.category})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Alerts */}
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

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 sm:gap-4 border-b editorial-rule pb-3 mb-8 text-xs font-mono uppercase tracking-wider">
        {[
          { key: 'events', label: 'All Events', count: events.length },
          { key: 'proposals', label: 'Student Proposals', count: proposals.length, alert: proposals.length > 0 },
          { key: 'coordinators', label: 'Delegate Student Leads' },
          { key: 'attendance', label: 'Spot Attendance Verification' },
          { key: 'certificates', label: 'Issue Certificates' },
          { key: 'broadcast', label: 'Timely Broadcast Reminders' },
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
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-none ${
                  t.alert
                    ? 'bg-red-600 text-white font-bold'
                    : activeTab === t.key
                    ? 'bg-canvas text-olive dark:bg-obsidian dark:text-sage'
                    : 'bg-charcoal/10 dark:bg-cream/10 text-charcoal dark:text-cream'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: All Events Overview */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border-t-2 border-olive dark:border-sage flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle mb-2">
                    <span className="font-bold text-olive dark:text-sage">{evt.category}</span>
                    <span>{evt.status}</span>
                  </div>
                  <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                    {evt.title}
                  </h3>
                  <p className="mt-2 text-xs text-charcoal-muted dark:text-cream-muted line-clamp-3">
                    {evt.description}
                  </p>
                  <div className="mt-4 pt-4 border-t border-charcoal/10 dark:border-cream/10 space-y-1.5 text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    <div>Venue: {evt.venue || 'CSE Seminar Hall'}</div>
                    <div>Date: {new Date(evt.start_time || evt.event_date || Date.now()).toLocaleDateString()}</div>
                    <div>Capacity: {evt.registered_count || evt.current_count || 0} / {evt.capacity || evt.max_capacity || '∞'}</div>
                    {evt.approval_status && (
                      <div className="text-olive dark:text-sage font-bold">
                        Status: {evt.approval_status.toUpperCase()}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-charcoal/10 dark:border-cream/10 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setSelectedEventId(evt.id);
                      setActiveTab('attendance');
                    }}
                    className="text-xs font-mono font-bold text-olive dark:text-sage hover:underline"
                  >
                    View Attendance →
                  </button>
                  <button
                    onClick={() => {
                      setSelectedEventId(evt.id);
                      setActiveTab('coordinators');
                    }}
                    className="text-xs font-mono text-charcoal-muted dark:text-cream-muted hover:underline"
                  >
                    Manage Team
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Student Proposals Queue */}
      {activeTab === 'proposals' && (
        <div className="space-y-6">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Student Event Proposal Verification
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Students can propose technical, cultural, or sports activities. Faculty coordinators review feasibility, venue availability, and approve or return with revision remarks.
            </p>
          </div>

          {proposals.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-charcoal/20 dark:border-cream/20">
              <CheckCircle2 className="w-8 h-8 text-olive dark:text-sage mx-auto mb-2 opacity-60" />
              <p className="font-serif text-charcoal dark:text-cream font-bold">Proposal Queue Clear</p>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                No student event proposals pending faculty coordinator action.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {proposals.map((prop) => (
                <div
                  key={prop.id}
                  className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-charcoal/10 dark:border-cream/10 pb-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold">
                        {prop.category} Track
                      </span>
                      <h4 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                        {prop.title}
                      </h4>
                    </div>
                    <div className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                      Proposed by: <span className="font-bold text-charcoal dark:text-cream">{prop.proposed_by_name || 'Student Coordinator'}</span>
                    </div>
                  </div>

                  <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans leading-relaxed">
                    {prop.description}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                    <div>Date: {new Date(prop.start_time || prop.event_date || Date.now()).toLocaleDateString()}</div>
                    <div>Venue: prop.venue || 'Campus Auditorium'</div>
                    <div>Capacity: {prop.capacity || prop.max_capacity || 100} attendees</div>
                    <div>Eligibility: Sem {Array.isArray(prop.eligible_semesters) ? prop.eligible_semesters.join(', ') : (prop.eligible_semesters || 'All')}</div>
                  </div>

                  <div className="pt-4 border-t border-charcoal/10 dark:border-cream/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                    <input
                      type="text"
                      placeholder="Feedback / Rejection remark (if rejecting)..."
                      value={rejectReason[prop.id] || ''}
                      onChange={(e) =>
                        setRejectReason({ ...rejectReason, [prop.id]: e.target.value })
                      }
                      className="input-editorial text-xs py-1.5 flex-1"
                    />
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => handleRejectProposal(prop.id)}
                        className="py-1.5 px-4 text-xs font-mono text-red-600 dark:text-red-400 border border-red-600/30 hover:bg-red-500/10 transition"
                      >
                        Reject Proposal
                      </button>
                      <button
                        onClick={() => handleApproveProposal(prop.id)}
                        className="btn-editorial-solid text-xs py-1.5 px-5"
                      >
                        Approve & Publish Event
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Delegate Student Event Coordinators */}
      {activeTab === 'coordinators' && (
        <div className="space-y-8">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Event Coordinator Delegation Desk: {selectedEvent?.title}
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Cosmos forum coordinators can grant specific student coordinators access to manage registrations, track attendance, and execute their designated event.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Add Delegation Form */}
            <form
              onSubmit={handleAddCoordinator}
              className="lg:col-span-5 p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4"
            >
              <h4 className="font-serif font-bold text-base text-charcoal dark:text-cream">
                Grant Student Coordinator Access
              </h4>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Select Student
                </label>
                <select
                  value={newCoordUserId}
                  onChange={(e) => setNewCoordUserId(e.target.value)}
                  required
                  className="input-editorial text-xs w-full py-2"
                >
                  <option value="">-- Choose Candidate Student --</option>
                  {candidateStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.usn || s.email}) - Sem {s.semester} {s.section}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Assigned Operational Role
                </label>
                <input
                  type="text"
                  value={newCoordRoleDesc}
                  onChange={(e) => setNewCoordRoleDesc(e.target.value)}
                  placeholder="e.g., Student Lead Coordinator, Registration Lead, Logistics"
                  required
                  className="input-editorial text-xs w-full py-2"
                />
              </div>

              <button type="submit" className="btn-editorial-solid text-xs w-full py-2.5">
                <UserPlus className="w-3.5 h-3.5" />
                <span>Delegate Event Operations Access</span>
              </button>
            </form>

            {/* Current Delegated Coordinators Roster */}
            <div className="lg:col-span-7 space-y-4">
              <h4 className="font-serif font-bold text-base text-charcoal dark:text-cream">
                Active Event Coordinators for {selectedEvent?.title}
              </h4>

              {coordinators.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
                  <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono">
                    No student coordinators delegated yet for this event.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {coordinators.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-serif font-bold text-sm text-charcoal dark:text-cream">
                          {c.full_name}
                        </div>
                        <div className="text-xs font-mono text-olive dark:text-sage mt-0.5">
                          {c.role_description || 'Student Lead'}
                        </div>
                        <div className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                          USN: {c.usn || 'N/A'} • {c.email}
                        </div>
                      </div>

                      <button
                        onClick={() => handleRemoveCoordinator(c.user_id)}
                        className="p-2 text-charcoal-subtle hover:text-red-600 dark:text-cream-subtle dark:hover:text-red-400 transition"
                        title="Revoke Delegation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Spot Attendance Verification */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                Attendance Verification: {selectedEvent?.title}
              </h3>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-0.5">
                Marking attendance immediately awards participation badges and qualifies student for certified credentials.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-charcoal-subtle dark:text-cream-subtle" />
                <input
                  type="text"
                  placeholder="Filter USN, student name..."
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  className="input-editorial text-xs pl-8 pr-3 py-1.5 w-60"
                />
              </div>
              <a
                href={api.getAttendanceCsvExportUrl(selectedEventId)}
                className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                download
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </a>
            </div>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
              <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                No registered participants found for this event matching filter criteria.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-charcoal/10 dark:border-cream/10">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule uppercase tracking-wider text-[10px] text-charcoal-subtle dark:text-cream-subtle">
                  <tr>
                    <th className="p-3">USN</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Sem / Sec</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Verification Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal/5 dark:divide-cream/5">
                  {filteredRegistrations.map((reg) => (
                    <tr key={reg.id} className="hover:bg-olive/5 dark:hover:bg-sage/5 transition">
                      <td className="p-3 font-bold text-charcoal dark:text-cream">{reg.usn || 'N/A'}</td>
                      <td className="p-3 font-sans font-medium text-charcoal dark:text-cream">{reg.full_name}</td>
                      <td className="p-3">{reg.semester ? `Sem ${reg.semester} - ${reg.section || ''}` : 'N/A'}</td>
                      <td className="p-3 text-charcoal-subtle dark:text-cream-subtle">{reg.email}</td>
                      <td className="p-3">
                        {reg.attended ? (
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
                          onClick={() => handleToggleAttendance(reg.id, !!reg.attended)}
                          className={`text-[11px] font-mono px-3 py-1 border transition ${
                            reg.attended
                              ? 'border-red-600/30 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                              : 'border-olive dark:border-sage text-olive dark:text-sage hover:bg-olive/10 dark:hover:bg-sage/10 font-bold'
                          }`}
                        >
                          {reg.attended ? 'Revoke Attendance' : 'Mark Present ✓'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Issue Verifiable Certificates */}
      {activeTab === 'certificates' && (
        <div className="space-y-8">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Verifiable Credential Issuance Engine
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Issue tamper-evident, cryptographic certificate credentials for winners, runners-up, student coordinators, and participants. Certificates carry public verification links at <code className="font-mono text-olive dark:text-sage">/verify/:ref</code>.
            </p>
          </div>

          <form
            onSubmit={handleIssueCertificate}
            className="max-w-2xl p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4"
          >
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                Recipient Full Name
              </label>
              <input
                type="text"
                required
                value={certRecipientName}
                onChange={(e) => setCertRecipientName(e.target.value)}
                placeholder="e.g. Ananya Rao"
                className="input-editorial text-xs w-full py-2"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Recipient USN
                </label>
                <input
                  type="text"
                  required
                  value={certRecipientUsn}
                  onChange={(e) => setCertRecipientUsn(e.target.value)}
                  placeholder="e.g. 4JN23CS015"
                  className="input-editorial text-xs w-full py-2 font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                  Certificate Category
                </label>
                <select
                  value={certType}
                  onChange={(e) => setCertType(e.target.value as any)}
                  className="input-editorial text-xs w-full py-2"
                >
                  <option value="participation">Participation</option>
                  <option value="winner">Winner / 1st Place</option>
                  <option value="runner_up">Runner Up / 2nd Place</option>
                  <option value="merit">Merit / Special Mention</option>
                  <option value="coordinator">Organizing Coordinator</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                Designation / Position Title (Optional)
              </label>
              <input
                type="text"
                value={certPosition}
                onChange={(e) => setCertPosition(e.target.value)}
                placeholder="e.g. First Place - Algorithmic Sprint, Lead Organizer"
                className="input-editorial text-xs w-full py-2"
              />
            </div>

            <button type="submit" className="btn-editorial-solid text-xs py-2.5 px-6">
              <Award className="w-3.5 h-3.5" />
              <span>Issue Official Verifiable Credential</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 6: Timely Reminders & Broadcasts */}
      {activeTab === 'broadcast' && (
        <div className="space-y-8">
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage">
            <h3 className="font-serif font-bold text-base text-charcoal dark:text-cream">
              Automatic Timely Reminders & Push Broadcasts
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1">
              Dispatch reminders and schedule updates to all registered students across Cultural, Sports, and Technical departmental forums.
            </p>
          </div>

          <form
            onSubmit={handleBroadcast}
            className="max-w-2xl p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4"
          >
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                Broadcast Category
              </label>
              <select
                value={broadcastCategory}
                onChange={(e) => setBroadcastCategory(e.target.value as any)}
                className="input-editorial text-xs w-full py-2"
              >
                <option value="Technical">Technical / Workshop</option>
                <option value="Cultural">Cultural Forum (Chaitra / Ethnic)</option>
                <option value="Sports">Sports Department (Athletics & Tournaments)</option>
                <option value="General">General Notice</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                Notice Title / Subject
              </label>
              <input
                type="text"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="e.g. Schedule Update: Prelims start at 10:00 AM sharp"
                className="input-editorial text-xs w-full py-2"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mb-1">
                Full Message Text
              </label>
              <textarea
                required
                rows={4}
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Provide instructions, reporting venue, checklist items..."
                className="input-editorial text-xs w-full py-2"
              />
            </div>

            <button type="submit" className="btn-editorial-solid text-xs py-2.5 px-6">
              <Send className="w-3.5 h-3.5" />
              <span>Broadcast Notice to All Students</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
