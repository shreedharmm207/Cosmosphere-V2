import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CosmosEvent, EventRegistration, ParticipationReport } from '../types';
import {
  Calendar,
  Clock,
  Search,
  Filter,
  CheckCircle2,
  FileText,
  FileSpreadsheet,
  Users,
  Award,
  ChevronRight,
  ShieldCheck,
  Building,
  Printer,
  XCircle,
} from 'lucide-react';

export const FacultyDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'absence-check' | 'event-reports' | 'student-ledger'>('absence-check');

  // Absence Filter State
  const [filterDate, setFilterDate] = useState('');
  const [filterStartTime, setFilterStartTime] = useState('');
  const [filterEndTime, setFilterEndTime] = useState('');
  const [filterEventId, setFilterEventId] = useState('all');
  const [filterUsn, setFilterUsn] = useState('');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterSection, setFilterSection] = useState('all');
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Events list for dropdowns
  const [eventsList, setEventsList] = useState<CosmosEvent[]>([]);

  // Detailed Event Report State
  const [selectedReportEventId, setSelectedReportEventId] = useState<string>('');
  const [detailedReport, setDetailedReport] = useState<any | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Student Ledger State (Co-curricular reports)
  const [ledgerReport, setLedgerReport] = useState<ParticipationReport | null>(null);
  const [ledgerYear, setLedgerYear] = useState('all');
  const [ledgerSem, setLedgerSem] = useState('all');
  const [ledgerSec, setLedgerSec] = useState('all');
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Load events list on mount
  useEffect(() => {
    api.getEvents().then((res) => {
      setEventsList(res.events);
      if (res.events.length > 0) {
        setSelectedReportEventId(res.events[0].id);
      }
    }).catch(console.error);

    // Initial absence search (all verified records)
    executeAbsenceCheck();
  }, []);

  // Fetch detailed report when selected event changes
  useEffect(() => {
    if (selectedReportEventId) {
      loadDetailedReport(selectedReportEventId);
    }
  }, [selectedReportEventId]);

  // Fetch student ledger when ledger tab or filters change
  useEffect(() => {
    if (activeTab === 'student-ledger') {
      loadStudentLedger();
    }
  }, [activeTab, ledgerYear, ledgerSem, ledgerSec]);

  const executeAbsenceCheck = async () => {
    setLoadingRecords(true);
    try {
      const res = await api.getFacultyAttendanceCheck({
        date: filterDate || undefined,
        start_time: filterStartTime || undefined,
        end_time: filterEndTime || undefined,
        event_id: filterEventId !== 'all' ? filterEventId : undefined,
        usn: filterUsn.trim() ? filterUsn.trim().toUpperCase() : undefined,
        semester: filterSemester !== 'all' ? filterSemester : undefined,
        section: filterSection !== 'all' ? filterSection : undefined,
      });
      setAttendanceRecords(res.records);
    } catch (err) {
      console.error('Failed to run absence check:', err);
    } finally {
      setLoadingRecords(false);
    }
  };

  const loadDetailedReport = async (eventId: string) => {
    setLoadingReport(true);
    try {
      const res = await api.getFacultyEventReport(eventId);
      setDetailedReport(res);
    } catch (err) {
      console.error('Failed to load event report:', err);
    } finally {
      setLoadingReport(false);
    }
  };

  const loadStudentLedger = async () => {
    setLoadingLedger(true);
    try {
      const res = await api.getParticipationReport({
        academic_year: ledgerYear !== 'all' ? ledgerYear : undefined,
        semester: ledgerSem !== 'all' ? Number(ledgerSem) : undefined,
        section: ledgerSec !== 'all' ? ledgerSec : undefined,
      });
      setLedgerReport(res);
    } catch (err) {
      console.error('Failed to load ledger:', err);
    } finally {
      setLoadingLedger(false);
    }
  };

  const resetAbsenceFilters = () => {
    setFilterDate('');
    setFilterStartTime('');
    setFilterEndTime('');
    setFilterEventId('all');
    setFilterUsn('');
    setFilterSemester('all');
    setFilterSection('all');
    setTimeout(() => {
      executeAbsenceCheck();
    }, 50);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-10">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 border-b editorial-rule pb-8">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
            <Building className="w-3.5 h-3.5" />
            <span>Academic Faculty Directorate • JNNCE CSE</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight mt-1">
            Faculty Evaluation & Attendance Verification
          </h1>
          <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
            Logged in as: <span className="font-bold text-charcoal dark:text-cream">{user?.full_name}</span> ({user?.email}) • General Faculty Access
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center gap-1.5 border border-charcoal/15 dark:border-cream/15 p-1 bg-canvas-subtle dark:bg-obsidian-subtle">
          <button
            onClick={() => setActiveTab('absence-check')}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'absence-check'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Class Absence Verification
          </button>
          <button
            onClick={() => setActiveTab('event-reports')}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'event-reports'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Detailed Event Reports
          </button>
          <button
            onClick={() => setActiveTab('student-ledger')}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'student-ledger'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Student Co-Curricular Ledger
          </button>
        </div>
      </div>

      {/* TAB 1: CLASS ABSENCE & EVENT VERIFICATION TOOL */}
      {activeTab === 'absence-check' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Header Explanation */}
          <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-2">
            <div className="flex items-center gap-2 text-olive dark:text-sage font-bold font-mono text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Official Academic Attendance Excusal Check</span>
            </div>
            <p className="text-xs font-mono text-charcoal/80 dark:text-cream/80 leading-relaxed">
              When a student claims they missed regular classroom instruction due to authorized participation in departmental competitions, hackathons, or COSMOS forum activities, use the filters below to query exact biometric/digital check-in verification records.
            </p>
          </div>

          {/* Filter Bar */}
          <div className="p-5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle font-bold uppercase tracking-wider">
              <Filter className="w-3.5 h-3.5" />
              <span>Multi-Dimensional Verification Filters</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60 mb-1">
                  Event Date
                </label>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60 mb-1">
                  Sanctioned Event
                </label>
                <select
                  value={filterEventId}
                  onChange={(e) => setFilterEventId(e.target.value)}
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                >
                  <option value="all">All Department Events</option>
                  {eventsList.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60 mb-1">
                  Student USN
                </label>
                <input
                  type="text"
                  value={filterUsn}
                  onChange={(e) => setFilterUsn(e.target.value)}
                  placeholder="e.g. 4JN24CS013"
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60 mb-1">
                  Cohort (Sem & Sec)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={filterSemester}
                    onChange={(e) => setFilterSemester(e.target.value)}
                    className="w-full px-2 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                  >
                    <option value="all">All Sem</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>{s}th</option>
                    ))}
                  </select>
                  <select
                    value={filterSection}
                    onChange={(e) => setFilterSection(e.target.value)}
                    className="w-full px-2 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                  >
                    <option value="all">All Sec</option>
                    {['A', 'B', 'C', 'D'].map((sec) => (
                      <option key={sec} value={sec}>Sec {sec}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-charcoal/10 dark:border-cream/10">
              <button
                type="button"
                onClick={resetAbsenceFilters}
                className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle hover:underline"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={executeAbsenceCheck}
                className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Execute Verification Query</span>
              </button>
            </div>
          </div>

          {/* Results Table */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                Verified Event Attendees ({attendanceRecords.length} Records Found)
              </h3>
              {attendanceRecords.length > 0 && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="text-xs font-mono text-olive dark:text-sage flex items-center gap-1.5 hover:underline"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Attendance Exemption Slip</span>
                </button>
              )}
            </div>

            {loadingRecords ? (
              <div className="py-12 text-center font-mono text-xs text-charcoal-subtle dark:text-cream-subtle">
                Querying departmental activity logs...
              </div>
            ) : attendanceRecords.length === 0 ? (
              <div className="p-8 text-center bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                No matching verified event attendance found for the given criteria. Ensure student was marked as &quot;attended&quot; by event coordinators.
              </div>
            ) : (
              <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
                <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                  <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                    <tr>
                      <th className="p-4">USN</th>
                      <th className="p-4">Student Name</th>
                      <th className="p-4">Sem & Sec</th>
                      <th className="p-4">Sanctioned Event</th>
                      <th className="p-4">Event Window & Venue</th>
                      <th className="p-4">Check-In Timestamp</th>
                      <th className="p-4 text-right">Excusal Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y editorial-rule">
                    {attendanceRecords.map((r) => (
                      <tr key={r.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                        <td className="p-4 font-bold text-olive dark:text-sage">{r.usn}</td>
                        <td className="p-4 font-sans font-bold">{r.student_name}</td>
                        <td className="p-4">Sem {r.semester} • Sec {r.section}</td>
                        <td className="p-4">
                          <span className="font-bold block">{r.event_title}</span>
                          <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">{r.category || r.event_type}</span>
                        </td>
                        <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">
                          <div>{new Date(r.start_time).toLocaleDateString()}</div>
                          <div className="text-[10px]">{r.venue}</div>
                        </td>
                        <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">
                          {r.attended_at ? new Date(r.attended_at).toLocaleTimeString() : 'Verified by Coordinator'}
                        </td>
                        <td className="p-4 text-right">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] uppercase font-bold bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Granted Exemption</span>
                          </span>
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

      {/* TAB 2: DETAILED EVENT REPORTS */}
      {activeTab === 'event-reports' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Event Picker */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <FileText className="w-3.5 h-3.5" />
                <span>Departmental Documentation Archive</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Post-Event Comprehensive Reports
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">Select Event:</span>
              <select
                value={selectedReportEventId}
                onChange={(e) => setSelectedReportEventId(e.target.value)}
                className="input-editorial text-xs py-1.5 px-3 min-w-[240px]"
              >
                {eventsList.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </select>
            </div>
          </div>

          {loadingReport ? (
            <div className="py-16 text-center font-mono text-xs text-charcoal-subtle dark:text-cream-subtle">
              Loading comprehensive event report...
            </div>
          ) : !detailedReport ? (
            <div className="p-8 text-center text-xs font-mono text-charcoal-subtle">No event selected.</div>
          ) : (
            <div className="space-y-8">
              {/* Event Overview Card */}
              <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b editorial-rule pb-6">
                  <div>
                    <span className="px-2 py-0.5 text-[9px] font-mono uppercase bg-olive/15 text-olive dark:text-sage font-bold">
                      {detailedReport.event.category} • {detailedReport.event.event_type || 'Symposium'} • {detailedReport.event.event_mode || 'Offline'}
                    </span>
                    <h3 className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-2">
                      {detailedReport.event.title}
                    </h3>
                    <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                      Venue: {detailedReport.event.venue} • Window: {new Date(detailedReport.event.start_time).toLocaleString()} – {new Date(detailedReport.event.end_time).toLocaleTimeString()}
                    </p>
                  </div>

                  <div className="flex gap-4 shrink-0 text-right">
                    <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/15 text-center min-w-[100px]">
                      <span className="text-[10px] font-mono uppercase text-charcoal-subtle block">Registered</span>
                      <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream">{detailedReport.stats.total_registered}</span>
                    </div>
                    <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/15 text-center min-w-[100px]">
                      <span className="text-[10px] font-mono uppercase text-olive dark:text-sage block">Verified Present</span>
                      <span className="font-serif text-2xl font-bold text-olive dark:text-sage">{detailedReport.stats.total_attended}</span>
                    </div>
                    <div className="p-3 bg-canvas dark:bg-obsidian border border-charcoal/15 text-center min-w-[100px]">
                      <span className="text-[10px] font-mono uppercase text-charcoal-subtle block">Attendance Rate</span>
                      <span className="font-serif text-2xl font-bold text-charcoal dark:text-cream">{detailedReport.stats.attendance_rate}%</span>
                    </div>
                  </div>
                </div>

                {/* Event Documentation & Official Post-Event Report */}
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                      Participant Facing Summary
                    </h4>
                    <p className="text-xs font-mono text-charcoal/80 dark:text-cream/80 mt-1 leading-relaxed bg-canvas dark:bg-obsidian p-4 border border-charcoal/10">
                      {detailedReport.event.participant_details || detailedReport.event.description}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                      Documentation & Academic Session Details (Internal)
                    </h4>
                    <p className="text-xs font-mono text-charcoal/80 dark:text-cream/80 mt-1 leading-relaxed bg-canvas dark:bg-obsidian p-4 border border-charcoal/10">
                      {detailedReport.event.documentation_format || 'Managed per VTU co-curricular activity documentation standards.'}
                    </p>
                  </div>

                  {detailedReport.event.post_event_report && (
                    <div>
                      <h4 className="text-xs font-mono uppercase tracking-wider text-olive dark:text-sage font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Digitally Filed Post-Event Report (Submitted by Student/Faculty Coordinator)</span>
                      </h4>
                      <pre className="text-xs font-mono text-charcoal dark:text-cream mt-1 p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 whitespace-pre-wrap leading-relaxed">
                        {detailedReport.event.post_event_report}
                      </pre>
                    </div>
                  )}

                  {detailedReport.event.prizes_rewards && (
                    <div className="text-xs font-mono p-3 bg-olive/10 border border-olive/20 text-charcoal dark:text-cream">
                      <strong>Honors & Prizes Distributed:</strong> {detailedReport.event.prizes_rewards}
                    </div>
                  )}
                </div>

                {/* Appointed Coordinators */}
                {detailedReport.coordinators && detailedReport.coordinators.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                      Appointed Event Coordinators
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {detailedReport.coordinators.map((c: any) => (
                        <div key={c.id} className="p-2.5 bg-canvas dark:bg-obsidian border border-charcoal/15 text-xs font-mono">
                          <span className="font-bold block">{c.full_name}</span>
                          <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">{c.role} {c.usn ? `(${c.usn})` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Verified Attendees Table for this Event */}
              <div className="space-y-4">
                <h4 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                  Registered Participants & Verified Attendees ({detailedReport.registrations?.length || 0})
                </h4>

                <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas dark:bg-obsidian">
                  <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                    <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                      <tr>
                        <th className="p-3">Ref ID</th>
                        <th className="p-3">USN</th>
                        <th className="p-3">Scholar Name</th>
                        <th className="p-3">Sem & Sec</th>
                        <th className="p-3">Attendance Status</th>
                        <th className="p-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y editorial-rule text-[11px]">
                      {(detailedReport.registrations || []).map((reg: any) => (
                        <tr key={reg.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                          <td className="p-3 font-mono text-[10px]">{reg.registration_ref}</td>
                          <td className="p-3 font-bold text-olive dark:text-sage">{reg.usn}</td>
                          <td className="p-3 font-sans font-medium">{reg.student_name}</td>
                          <td className="p-3">Sem {reg.semester} • Sec {reg.section}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 text-[9px] font-bold uppercase ${
                                reg.attended
                                  ? 'bg-emerald-950/20 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-charcoal/10 text-charcoal/60 dark:text-cream/60'
                              }`}
                            >
                              {reg.attended ? '✓ Verified Present' : 'Absent / Registered'}
                            </span>
                          </td>
                          <td className="p-3 text-charcoal-subtle dark:text-cream-subtle">
                            {reg.attended_at ? new Date(reg.attended_at).toLocaleTimeString() : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STUDENT CO-CURRICULAR LEDGER */}
      {activeTab === 'student-ledger' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <Users className="w-3.5 h-3.5" />
                <span>Section & Semester Ledger</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Student Participation & Achievements Ledger
              </h2>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <select
                value={ledgerSem}
                onChange={(e) => setLedgerSem(e.target.value)}
                className="input-editorial text-xs py-1 px-2.5"
              >
                <option value="all">All Semesters</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>

              <select
                value={ledgerSec}
                onChange={(e) => setLedgerSec(e.target.value)}
                className="input-editorial text-xs py-1 px-2.5"
              >
                <option value="all">All Sections</option>
                {['A', 'B', 'C', 'D'].map((sec) => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            </div>
          </div>

          {loadingLedger ? (
            <div className="py-16 text-center font-mono text-xs text-charcoal-subtle dark:text-cream-subtle">
              Loading student ledger...
            </div>
          ) : !ledgerReport ? (
            <div className="p-8 text-center text-xs font-mono text-charcoal-subtle">No data available.</div>
          ) : (
            <div className="space-y-8">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 text-center">
                  <span className="text-[10px] font-mono uppercase text-charcoal-subtle block">Enrolled Students</span>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream">{ledgerReport.summary.unique_students}</span>
                </div>
                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 text-center">
                  <span className="text-[10px] font-mono uppercase text-charcoal-subtle block">Registrations</span>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream">{ledgerReport.summary.total_registrations}</span>
                </div>
                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 text-center">
                  <span className="text-[10px] font-mono uppercase text-olive dark:text-sage block">Verified Attended</span>
                  <span className="font-serif text-3xl font-bold text-olive dark:text-sage">{ledgerReport.summary.total_attended}</span>
                </div>
                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 text-center">
                  <span className="text-[10px] font-mono uppercase text-charcoal-subtle block">Department Events</span>
                  <span className="font-serif text-3xl font-bold text-charcoal dark:text-cream">{ledgerReport.summary.total_events}</span>
                </div>
              </div>

              {/* Roster Table */}
              <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas dark:bg-obsidian">
                <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                  <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                    <tr>
                      <th className="p-3">USN</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Sem & Sec</th>
                      <th className="p-3 text-right">Registered</th>
                      <th className="p-3 text-right">Attended</th>
                      <th className="p-3 text-right">Badges</th>
                      <th className="p-3 text-right">Certificates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y editorial-rule text-[11px]">
                    {(ledgerReport.student_roster || []).map((st) => (
                      <tr key={st.usn} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                        <td className="p-3 font-bold text-olive dark:text-sage">{st.usn}</td>
                        <td className="p-3 font-sans font-medium">{st.student_name || st.full_name}</td>
                        <td className="p-3">Sem {st.semester} • Sec {st.section}</td>
                        <td className="p-3 text-right font-medium">{st.total_registered ?? st.events_registered ?? 0}</td>
                        <td className="p-3 text-right font-bold text-olive dark:text-sage">{st.total_attended ?? st.events_attended ?? 0}</td>
                        <td className="p-3 text-right">{st.badges_count || 0}</td>
                        <td className="p-3 text-right">{st.certificates_count || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
