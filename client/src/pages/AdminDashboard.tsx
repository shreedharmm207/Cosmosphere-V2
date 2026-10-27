import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  AdminStats,
  MagazineIssue,
  Article,
  CosmosEvent,
  EventRegistration,
  User,
  AuditLog,
} from '../types';
import {
  Shield,
  BookOpen,
  FileText,
  Calendar,
  Users,
  Settings,
  History,
  Plus,
  CheckCircle,
  XCircle,
  Download,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user, canAccessAdmin, hasRole } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'issues' | 'articles' | 'events' | 'roles' | 'audit' | 'settings'>('overview');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [issues, setIssues] = useState<MagazineIssue[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Attendees sub-view state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [attendees, setAttendees] = useState<EventRegistration[]>([]);

  // Modals / Form toggles
  const [showNewIssueModal, setShowNewIssueModal] = useState(false);
  const [showNewEventModal, setShowNewEventModal] = useState(false);

  // New Issue Form
  const [issueVol, setIssueVol] = useState(13);
  const [issueNum, setIssueNum] = useState(1);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueYear, setIssueYear] = useState('2025-2026');
  const [issueTheme, setIssueTheme] = useState('');
  const [issueCover, setIssueCover] = useState('https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200');
  const [issuePdf, setIssuePdf] = useState('/assets/cosmobit-edition.pdf');

  // New Event Form
  const [eventTitle, setEventTitle] = useState('');
  const [eventSlug, setEventSlug] = useState('');
  const [eventCategory, setEventCategory] = useState<'Workshop' | 'Hackathon' | 'Seminar' | 'Contest'>('Workshop');
  const [eventDesc, setEventDesc] = useState('');
  const [eventVenue, setEventVenue] = useState('CSE Seminar Hall');
  const [eventStart, setEventStart] = useState('2026-12-05T09:30');
  const [eventEnd, setEventEnd] = useState('2026-12-05T16:30');
  const [eventDeadline, setEventDeadline] = useState('2026-12-04T18:00');
  const [eventCapacity, setEventCapacity] = useState(80);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, iRes, aRes, eRes] = await Promise.all([
        api.getAdminStats().catch(() => ({ stats: null })),
        api.getIssues(),
        api.getArticles({ status: 'draft' }), // get drafts too
        api.getEvents(),
      ]);

      if (sRes.stats) setStats(sRes.stats);
      setIssues(iRes.issues);
      setArticles(aRes.articles);
      setEvents(eRes.events);

      if (hasRole('super_admin', 'admin')) {
        const [uRes, audRes] = await Promise.all([
          api.getUsers().catch(() => ({ users: [], availableRoles: [] })),
          api.getAuditLogs().catch(() => ({ auditLogs: [] })),
        ]);
        setUsersList(uRes.users);
        setAuditLogs(audRes.auditLogs);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [activeTab]);

  // Handle Event Attendees Inspection
  const inspectAttendees = async (eventId: string) => {
    setSelectedEventId(eventId);
    try {
      const res = await api.getEventAttendees(eventId);
      setAttendees(res.attendees);
    } catch (err) {
      console.error('Failed to load attendees:', err);
    }
  };

  // Create Issue
  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createIssue({
        volume: Number(issueVol),
        issue_number: Number(issueNum),
        title: issueTitle,
        academic_year: issueYear,
        theme: issueTheme,
        cover_image_url: issueCover,
        pdf_url: issuePdf,
        status: 'draft',
      });
      setShowNewIssueModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to create issue');
    }
  };

  // Toggle Issue Status
  const handleToggleIssueStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'published' ? 'draft' : 'published';
    try {
      await api.updateIssue(id, { status: nextStatus });
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle status');
    }
  };

  // Change Article Status
  const handleArticleStatus = async (id: string, status: string) => {
    try {
      await api.updateArticleStatus(id, status);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to update article status');
    }
  };

  // Create Event
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createEvent({
        title: eventTitle,
        slug: eventSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        category: eventCategory,
        description: eventDesc,
        venue: eventVenue,
        start_time: new Date(eventStart).toISOString(),
        end_time: new Date(eventEnd).toISOString(),
        registration_deadline: new Date(eventDeadline).toISOString(),
        max_capacity: Number(eventCapacity),
        is_registration_open: 1,
        status: 'upcoming',
      });
      setShowNewEventModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to create event');
    }
  };

  // Assign Role
  const handleRoleToggle = async (targetUser: User, roleToToggle: string) => {
    const hasThisRole = targetUser.roles.includes(roleToToggle);
    let nextRoles: string[];

    if (hasThisRole) {
      nextRoles = targetUser.roles.filter((r) => r !== roleToToggle);
      if (nextRoles.length === 0) nextRoles = ['student'];
    } else {
      nextRoles = [...targetUser.roles, roleToToggle];
    }

    try {
      await api.assignUserRoles(targetUser.id, nextRoles);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to assign role');
    }
  };

  if (!canAccessAdmin) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-4">
        <Shield className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-xl font-bold text-white">Access Restricted</h2>
        <p className="text-xs text-slate-400">
          This portal requires institutional authorization (Administrator, Coordinator, or Editor).
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400 font-semibold uppercase tracking-wider">
            <Shield className="w-4 h-4" />
            <span>Institutional Administration & Governance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-display mt-1">
            Department Operations Console
          </h1>
          <p className="text-xs text-slate-400">
            Logged in as <span className="text-white font-semibold">{user?.full_name}</span> ({user?.roles.join(', ')})
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-900 p-1.5 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => { setActiveTab('overview'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'overview' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => { setActiveTab('issues'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'issues' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Issues ({issues.length})
          </button>
          <button
            onClick={() => { setActiveTab('articles'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'articles' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Articles
          </button>
          <button
            onClick={() => { setActiveTab('events'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              activeTab === 'events' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Events & Attendees
          </button>
          {hasRole('super_admin', 'admin') && (
            <>
              <button
                onClick={() => { setActiveTab('roles'); setSelectedEventId(null); }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  activeTab === 'roles' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Roles & Users
              </button>
              <button
                onClick={() => { setActiveTab('audit'); setSelectedEventId(null); }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  activeTab === 'audit' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Audit Trail
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-8 animate-fadeIn">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="cosmic-card p-5 rounded-2xl space-y-1">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total Issues</span>
              <p className="text-3xl font-extrabold text-white font-display">{stats.issues.total}</p>
              <span className="text-[11px] text-blue-400">{stats.issues.published} Published</span>
            </div>
            <div className="cosmic-card p-5 rounded-2xl space-y-1">
              <span className="text-xs text-slate-400 uppercase font-semibold">Articles</span>
              <p className="text-3xl font-extrabold text-white font-display">{stats.articles.total}</p>
              <span className="text-[11px] text-cyan-400">{stats.articles.published} Live on Portal</span>
            </div>
            <div className="cosmic-card p-5 rounded-2xl space-y-1">
              <span className="text-xs text-slate-400 uppercase font-semibold">COSMOS Events</span>
              <p className="text-3xl font-extrabold text-white font-display">{stats.events.total}</p>
              <span className="text-[11px] text-amber-400">{stats.events.upcoming} Active</span>
            </div>
            <div className="cosmic-card p-5 rounded-2xl space-y-1">
              <span className="text-xs text-slate-400 uppercase font-semibold">Student Registrations</span>
              <p className="text-3xl font-extrabold text-white font-display">{stats.registrations.total}</p>
              <span className="text-[11px] text-emerald-400">Enrolled Students</span>
            </div>
          </div>

          <div className="cosmic-card p-6 rounded-2xl space-y-4">
            <h3 className="text-base font-bold text-white font-display flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Institutional Handover & Administrative Continuity</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              COSMOSPHERE is architected for frictionless administrative succession across student graduation cycles and faculty coordinator rotations.
              Role delegations, permission assignments, and access recoveries are fully decoupled from codebase modifications and recorded permanently in the immutable audit log below.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-1 flex-1">
                <span className="font-semibold text-white block">CLI Super-Admin Recovery</span>
                <code className="text-[11px] text-blue-400 font-mono">npm run admin:recover -- --email="hod.cse@jnnce.ac.in"</code>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-1 flex-1">
                <span className="font-semibold text-white block">Hot Database Backup</span>
                <code className="text-[11px] text-blue-400 font-mono">sqlite3 data/cosmosphere.sqlite ".backup 'backup.sqlite'"</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ISSUES MANAGEMENT */}
      {activeTab === 'issues' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white font-display">COSMOBIT Issue Repository</h2>
            <button
              onClick={() => setShowNewIssueModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Issue</span>
            </button>
          </div>

          <div className="cosmic-card rounded-2xl overflow-hidden border border-slate-800">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400">
                <tr>
                  <th className="p-4">Volume & Issue</th>
                  <th className="p-4">Title</th>
                  <th className="p-4">Academic Year</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Downloads</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {issues.map((iss) => (
                  <tr key={iss.id} className="hover:bg-slate-900/40">
                    <td className="p-4 font-mono font-bold text-white">
                      Vol {iss.volume} Iss {iss.issue_number}
                    </td>
                    <td className="p-4 font-semibold text-white">{iss.title}</td>
                    <td className="p-4 font-mono text-slate-400">{iss.academic_year}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        iss.status === 'published' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-amber-950 text-amber-400 border border-amber-800'
                      }`}>
                        {iss.status}
                      </span>
                    </td>
                    <td className="p-4 font-mono">{iss.download_count}</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => handleToggleIssueStatus(iss.id, iss.status)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                      >
                        {iss.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* New Issue Modal */}
          {showNewIssueModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-lg space-y-4">
                <h3 className="text-base font-bold text-white">Create COSMOBIT Magazine Issue</h3>
                <form onSubmit={handleCreateIssue} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-400 block mb-1">Volume Number</label>
                      <input
                        type="number"
                        required
                        value={issueVol}
                        onChange={(e) => setIssueVol(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Issue Number</label>
                      <input
                        type="number"
                        required
                        value={issueNum}
                        onChange={(e) => setIssueNum(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Issue Title</label>
                    <input
                      type="text"
                      required
                      value={issueTitle}
                      onChange={(e) => setIssueTitle(e.target.value)}
                      placeholder="e.g. Next-Gen Computing Horizons"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Academic Year</label>
                    <input
                      type="text"
                      required
                      value={issueYear}
                      onChange={(e) => setIssueYear(e.target.value)}
                      placeholder="2025-2026"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Theme (Optional)</label>
                    <input
                      type="text"
                      value={issueTheme}
                      onChange={(e) => setIssueTheme(e.target.value)}
                      placeholder="e.g. Cyber Resilience & Agentic AI"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Cover Image URL</label>
                    <input
                      type="url"
                      required
                      value={issueCover}
                      onChange={(e) => setIssueCover(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">PDF File URL</label>
                    <input
                      type="text"
                      required
                      value={issuePdf}
                      onChange={(e) => setIssuePdf(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowNewIssueModal(false)}
                      className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl"
                    >
                      Create Issue
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ARTICLES MANAGEMENT */}
      {activeTab === 'articles' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white font-display">Submitted Articles & Reviews</h2>
          </div>

          <div className="cosmic-card rounded-2xl overflow-hidden border border-slate-800">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Author</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {articles.map((art) => (
                  <tr key={art.id} className="hover:bg-slate-900/40">
                    <td className="p-4 font-semibold text-white max-w-xs truncate">{art.title}</td>
                    <td className="p-4">{art.author_name}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800">
                        {art.category}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        art.status === 'published' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-amber-950 text-amber-400 border border-amber-800'
                      }`}>
                        {art.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {art.status !== 'published' ? (
                        <button
                          onClick={() => handleArticleStatus(art.id, 'published')}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                        >
                          Approve & Publish
                        </button>
                      ) : (
                        <button
                          onClick={() => handleArticleStatus(art.id, 'draft')}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                        >
                          Move to Draft
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: EVENTS & ATTENDEES */}
      {activeTab === 'events' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white font-display">COSMOS Events & Enrolled Attendees</h2>
            <button
              onClick={() => setShowNewEventModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {events.map((evt) => (
              <div
                key={evt.id}
                className={`cosmic-card p-5 rounded-2xl space-y-3 cursor-pointer transition ${
                  selectedEventId === evt.id ? 'border-amber-500 bg-slate-900/90' : 'border-slate-800'
                }`}
                onClick={() => inspectAttendees(evt.id)}
              >
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                    {evt.category}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    {evt.current_count} / {evt.max_capacity} Enrolled
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white line-clamp-1">{evt.title}</h4>
                <p className="text-[11px] text-slate-400">{new Date(evt.start_time).toLocaleDateString()} • {evt.venue}</p>
                <div className="pt-2 flex items-center justify-between border-t border-slate-800 text-xs">
                  <span className="text-blue-400 font-semibold">Click to View Attendees →</span>
                </div>
              </div>
            ))}
          </div>

          {/* Attendees List for Selected Event */}
          {selectedEventId && (
            <div className="cosmic-card p-6 rounded-2xl border border-slate-800 space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white">Attendee Manifest</h3>
                  <p className="text-xs text-slate-400">{attendees.length} Verified Student Registrations</p>
                </div>
                <a
                  href={api.getExportAttendeesUrl(selectedEventId)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow"
                  download
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Manifest (CSV)</span>
                </a>
              </div>

              {attendees.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No students registered yet for this event.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-950 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-800">
                      <tr>
                        <th className="p-3">Ref Code</th>
                        <th className="p-3">Student Name</th>
                        <th className="p-3">USN</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Sem & Sec</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                      {attendees.map((att) => (
                        <tr key={att.id} className="hover:bg-slate-900/40">
                          <td className="p-3 text-blue-400 font-bold">{att.registration_ref}</td>
                          <td className="p-3 font-sans text-white font-medium">{att.student_name}</td>
                          <td className="p-3 font-bold">{att.usn}</td>
                          <td className="p-3 font-sans text-slate-400">{att.email}</td>
                          <td className="p-3 font-sans">{att.semester}th {att.section}</td>
                          <td className="p-3 text-slate-400">{att.phone}</td>
                          <td className="p-3 font-sans">
                            <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800">
                              {att.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* New Event Modal */}
          {showNewEventModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-lg space-y-4">
                <h3 className="text-base font-bold text-white">Create Department Event</h3>
                <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Event Title</label>
                    <input
                      type="text"
                      required
                      value={eventTitle}
                      onChange={(e) => {
                        setEventTitle(e.target.value);
                        setEventSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                      }}
                      placeholder="e.g. Distributed Computing Hands-on Workshop"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-400 block mb-1">Slug</label>
                      <input
                        type="text"
                        required
                        value={eventSlug}
                        onChange={(e) => setEventSlug(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Category</label>
                      <select
                        value={eventCategory}
                        onChange={(e: any) => setEventCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      >
                        <option value="Workshop">Workshop</option>
                        <option value="Hackathon">Hackathon</option>
                        <option value="Seminar">Seminar</option>
                        <option value="Contest">Contest</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Description</label>
                    <textarea
                      required
                      rows={2}
                      value={eventDesc}
                      onChange={(e) => setEventDesc(e.target.value)}
                      placeholder="Comprehensive overview of event schedule and learning outcomes..."
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-400 block mb-1">Venue</label>
                      <input
                        type="text"
                        required
                        value={eventVenue}
                        onChange={(e) => setEventVenue(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Capacity (Max Seats)</label>
                      <input
                        type="number"
                        required
                        value={eventCapacity}
                        onChange={(e) => setEventCapacity(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-400 block mb-1">Start Time</label>
                      <input
                        type="datetime-local"
                        required
                        value={eventStart}
                        onChange={(e) => setEventStart(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Registration Deadline</label>
                      <input
                        type="datetime-local"
                        required
                        value={eventDeadline}
                        onChange={(e) => setEventDeadline(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowNewEventModal(false)}
                      className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl"
                    >
                      Publish Event
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ROLE MANAGEMENT */}
      {activeTab === 'roles' && hasRole('super_admin', 'admin') && (
        <div className="space-y-6 animate-fadeIn">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-display">Institutional Role Provisioning</h2>
            <p className="text-xs text-slate-400">
              Assign or revoke administrative, coordinator, and editorial privileges across department members.
            </p>
          </div>

          <div className="cosmic-card rounded-2xl overflow-hidden border border-slate-800">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">USN / Dept</th>
                  <th className="p-4">Assigned Roles</th>
                  <th className="p-4 text-right">Role Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {usersList.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-900/40">
                    <td className="p-4 font-semibold text-white">{u.full_name}</td>
                    <td className="p-4 font-mono text-slate-400">{u.email}</td>
                    <td className="p-4 font-mono">{u.usn || u.department || 'CSE'}</td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span key={r} className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800">
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-right space-x-1">
                      <button
                        onClick={() => handleRoleToggle(u, 'faculty_coordinator')}
                        className={`px-2 py-1 rounded text-[10px] font-medium transition ${
                          u.roles.includes('faculty_coordinator')
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {u.roles.includes('faculty_coordinator') ? '✓ Coordinator' : '+ Coordinator'}
                      </button>
                      <button
                        onClick={() => handleRoleToggle(u, 'editor')}
                        className={`px-2 py-1 rounded text-[10px] font-medium transition ${
                          u.roles.includes('editor')
                            ? 'bg-blue-950 text-blue-300 border border-blue-800'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {u.roles.includes('editor') ? '✓ Editor' : '+ Editor'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT TRAIL */}
      {activeTab === 'audit' && hasRole('super_admin', 'admin') && (
        <div className="space-y-6 animate-fadeIn">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-display">Administrative Audit Trail</h2>
            <p className="text-xs text-slate-400">
              Immutable chronological record of role updates, publication state changes, and administrative actions.
            </p>
          </div>

          <div className="cosmic-card rounded-2xl overflow-hidden border border-slate-800">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Actor</th>
                  <th className="p-4">Entity</th>
                  <th className="p-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/40">
                    <td className="p-4 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="p-4 font-bold text-amber-400">{log.action}</td>
                    <td className="p-4 text-slate-300 font-sans">{log.actor_email}</td>
                    <td className="p-4 text-blue-300">{log.entity_type} ({log.entity_id || 'system'})</td>
                    <td className="p-4 text-slate-400 truncate max-w-xs">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
