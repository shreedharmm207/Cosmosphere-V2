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
  ParticipationReport,
  FacultyMember,
} from '../types';
import {
  Shield,
  Plus,
  Download,
  AlertCircle,
  FileSpreadsheet,
  Award,
  CheckCircle2,
  Filter,
  BarChart3,
  Users,
  Lock,
  UserPlus,
  RefreshCw,
  Edit3,
  Layers,
  ArrowUpRight,
  GraduationCap,
  Save,
  Upload,
  ExternalLink,
  Sparkles,
  Camera,
  Database,
  HardDrive,
  Trash2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { UPLOAD_LIMITS, validateFileSize } from '../utils/uploadLimits';
import { EventGlimpseStudioModal } from '../components/events/EventGlimpseStudioModal';

export const AdminDashboard: React.FC = () => {
  const { user, canAccessAdmin, hasRole } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'faculty' | 'students' | 'reports' | 'issues' | 'articles' | 'events' | 'roles' | 'audit' | 'maintenance'>('overview');

  // Storage & Space Maintenance State
  const [storageData, setStorageData] = useState<any>(null);
  const [storageLoading, setStorageLoading] = useState(false);
  const [purgeAttendanceMonths, setPurgeAttendanceMonths] = useState(24);
  const [purgeExpiredOtps, setPurgeExpiredOtps] = useState(true);
  const [runVacuum, setRunVacuum] = useState(true);
  const [purging, setPurging] = useState(false);
  const [purgeFeedback, setPurgeFeedback] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [issues, setIssues] = useState<MagazineIssue[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<CosmosEvent[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Co-Curricular Reports State
  const [reportData, setReportData] = useState<ParticipationReport | null>(null);
  const [reportYear, setReportYear] = useState<string>('all');
  const [reportSemester, setReportSemester] = useState<string>('all');
  const [reportSection, setReportSection] = useState<string>('all');
  const [reportLoading, setReportLoading] = useState<boolean>(false);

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
  const [issueYear, setIssueYear] = useState('2026-27');
  const [issueTheme, setIssueTheme] = useState('');
  const [issueCover, setIssueCover] = useState('/magazines/vol5_iss5_may2026/cover.svg');
  const [issuePdf, setIssuePdf] = useState('/assets/cosmobit-edition.pdf');
  const [issueGdriveUrl, setIssueGdriveUrl] = useState('');
  const [issueExtractOcr, setIssueExtractOcr] = useState(true);
  const [extractingIssueId, setExtractingIssueId] = useState<string | null>(null);
  const [facultyImportLoading, setFacultyImportLoading] = useState(false);
  const [parsedStudentFileName, setParsedStudentFileName] = useState<string | null>(null);

  // New Event Form
  const [eventTitle, setEventTitle] = useState('');
  const [eventSlug, setEventSlug] = useState('');
  const [eventCategory, setEventCategory] = useState<'Workshop' | 'Hackathon' | 'Seminar' | 'Contest' | 'Cultural' | 'Sports'>('Workshop');
  const [eventIsPaid, setEventIsPaid] = useState(false);
  const [eventFeeRupees, setEventFeeRupees] = useState(50);
  const [eventUpiId, setEventUpiId] = useState('coordinator.cosmos@okaxis');
  const [eventUpiName, setEventUpiName] = useState('COSMOS Coordinator');
  const [glimpseStudioEvent, setGlimpseStudioEvent] = useState<CosmosEvent | null>(null);

  // HOD Profile State
  const [hodName, setHodName] = useState(user?.full_name || 'Dr. Jalesh Kumar');
  const [hodPhone, setHodPhone] = useState(user?.phone || '08182-276707');
  const [hodBio, setHodBio] = useState(user?.bio || 'Professor & Head, Department of Computer Science & Engineering, JNNCE, Shivamogga.');
  const [hodSaving, setHodSaving] = useState(false);
  const [hodFeedback, setHodFeedback] = useState<string | null>(null);

  // Faculty Management State
  const [facultyList, setFacultyList] = useState<any[]>([]);
  const [showAddFacultyModal, setShowAddFacultyModal] = useState(false);
  const [newFacName, setNewFacName] = useState('');
  const [newFacEmail, setNewFacEmail] = useState('');
  const [newFacRole, setNewFacRole] = useState<'faculty' | 'faculty_coordinator'>('faculty');
  const [newFacPhone, setNewFacPhone] = useState('');
  const [newFacBio, setNewFacBio] = useState('');
  const [facultyLoading, setFacultyLoading] = useState(false);

  // Bulk Student Upload & Promotion State
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkOverwrite, setBulkOverwrite] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkSummary, setBulkSummary] = useState<any | null>(null);

  // Section Promotion
  const [promoteFromSem, setPromoteFromSem] = useState(4);
  const [promoteFromSec, setPromoteFromSec] = useState('A');
  const [promoteToSem, setPromoteToSem] = useState(5);
  const [promoteToSec, setPromoteToSec] = useState('A');
  const [promoteLoading, setPromoteLoading] = useState(false);
  const [promoteResult, setPromoteResult] = useState<string | null>(null);

  // Single Student Search & Edit
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [selectedStudentForEdit, setSelectedStudentForEdit] = useState<any | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentUsn, setEditStudentUsn] = useState('');
  const [editStudentSem, setEditStudentSem] = useState(6);
  const [editStudentSec, setEditStudentSec] = useState('A');
  const [editStudentPhone, setEditStudentPhone] = useState('');
  const [editStudentBio, setEditStudentBio] = useState('');
  const [studentSaving, setStudentSaving] = useState(false);

  // Reset Student Email Modal
  const [showResetEmailModal, setShowResetEmailModal] = useState(false);
  const [resetTargetStudent, setResetTargetStudent] = useState<any | null>(null);
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [resetEmailReason, setResetEmailReason] = useState('');
  const [resetEmailLoading, setResetEmailLoading] = useState(false);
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
        api.getArticles({ status: 'draft' }),
        api.getEvents(),
      ]);

      if (sRes.stats) setStats(sRes.stats);
      setIssues(iRes.issues);
      setArticles(aRes.articles);
      setEvents(eRes.events);

      if (hasRole('super_admin', 'admin')) {
        const [uRes, audRes, facRes] = await Promise.all([
          api.getUsers().catch(() => ({ users: [], availableRoles: [] })),
          api.getAuditLogs().catch(() => ({ auditLogs: [] })),
          api.getFacultyList().catch(() => ({ faculty: [] })),
        ]);
        setUsersList(uRes.users);
        setAuditLogs(audRes.auditLogs);
        setFacultyList(facRes.faculty);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadFaculty = async () => {
    setFacultyLoading(true);
    try {
      const res = await api.getFacultyList();
      setFacultyList(res.faculty);
    } catch (err) {
      console.error('Failed to load faculty:', err);
    } finally {
      setFacultyLoading(false);
    }
  };

  const handleUpdateHodProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setHodSaving(true);
    setHodFeedback(null);
    try {
      const res = await api.updateHodProfile({
        full_name: hodName.trim(),
        phone: hodPhone.trim(),
        bio: hodBio.trim(),
      });
      setHodFeedback(res.message);
    } catch (err: any) {
      alert(err.message || 'Failed to update HOD profile');
    } finally {
      setHodSaving(false);
    }
  };

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addFacultyMember({
        full_name: newFacName.trim(),
        email: newFacEmail.trim(),
        role: newFacRole,
        phone: newFacPhone.trim() || undefined,
        bio: newFacBio.trim() || undefined,
      });
      setShowAddFacultyModal(false);
      setNewFacName('');
      setNewFacEmail('');
      setNewFacPhone('');
      setNewFacBio('');
      await loadFaculty();
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to register faculty member');
    }
  };

  const handleToggleFacultyRole = async (fId: string, currentRole: string) => {
    const nextRole = currentRole === 'faculty_coordinator' ? 'faculty' : 'faculty_coordinator';
    try {
      await api.updateFacultyRole(fId, nextRole);
      await loadFaculty();
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to update faculty role');
    }
  };

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkLoading(true);
    setBulkSummary(null);
    try {
      // Parse CSV lines
      const lines = bulkCsvText.trim().split('\n');
      const students: any[] = [];
      for (const line of lines) {
        if (!line.trim() || line.startsWith('name,') || line.startsWith('Name,')) continue;
        const parts = line.split(',').map((p) => p.trim());
        if (parts.length >= 4) {
          students.push({
            full_name: parts[0],
            usn: parts[1].toUpperCase(),
            semester: Number(parts[2]),
            section: parts[3].toUpperCase(),
            phone: parts[4] || undefined,
            email: parts[5] || undefined,
            bio: parts[6] || undefined,
          });
        }
      }

      if (students.length === 0) {
        alert('No valid student rows found. Expected format: Full Name, USN, Semester, Section, Phone (optional), Email (optional)');
        setBulkLoading(false);
        return;
      }

      const res = await api.bulkUploadStudents({
        students,
        overwrite: bulkOverwrite,
      });
      setBulkSummary(res.summary);
      setBulkCsvText('');
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Bulk upload failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const handlePromoteSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (promoteFromSem === promoteToSem && promoteFromSec === promoteToSec) {
      alert('Source and target semester/section cannot be identical.');
      return;
    }
    if (!confirm(`Are you sure you want to promote ALL students of Semester ${promoteFromSem} Section ${promoteFromSec} to Semester ${promoteToSem} Section ${promoteToSec}?`)) {
      return;
    }
    setPromoteLoading(true);
    setPromoteResult(null);
    try {
      const res = await api.promoteSection({
        from_semester: Number(promoteFromSem),
        from_section: promoteFromSec,
        to_semester: Number(promoteToSem),
        to_section: promoteToSec,
      });
      setPromoteResult(res.message);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Section promotion failed');
    } finally {
      setPromoteLoading(false);
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForEdit) return;
    setStudentSaving(true);
    try {
      await api.updateStudent(selectedStudentForEdit.id, {
        full_name: editStudentName.trim(),
        usn: editStudentUsn.trim().toUpperCase(),
        semester: Number(editStudentSem),
        section: editStudentSec.toUpperCase(),
        phone: editStudentPhone.trim(),
        bio: editStudentBio.trim(),
      });
      alert('Student record updated successfully.');
      setSelectedStudentForEdit(null);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to update student');
    } finally {
      setStudentSaving(false);
    }
  };

  const handleResetStudentEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetStudent) return;
    setResetEmailLoading(true);
    try {
      await api.resetStudentEmail(resetTargetStudent.id, newStudentEmail.trim().toLowerCase(), resetEmailReason.trim());
      alert(`Student email updated to ${newStudentEmail}.`);
      setShowResetEmailModal(false);
      setNewStudentEmail('');
      setResetEmailReason('');
      setResetTargetStudent(null);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to reset student email');
    } finally {
      setResetEmailLoading(false);
    }
  };

  const loadParticipationReport = async () => {
    setReportLoading(true);
    try {
      const res = await api.getParticipationReport({
        academic_year: reportYear !== 'all' ? reportYear : undefined,
        semester: reportSemester !== 'all' ? Number(reportSemester) : undefined,
        section: reportSection !== 'all' ? reportSection : undefined,
      });
      setReportData(res);
    } catch (err) {
      console.error('Failed to load participation report:', err);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'reports') {
      loadParticipationReport();
    }
    if (activeTab === 'maintenance') {
      fetchStorageTelemetry();
    }
  }, [activeTab, reportYear, reportSemester, reportSection]);

  const fetchStorageTelemetry = async () => {
    setStorageLoading(true);
    try {
      const res = await api.getStorageTelemetry();
      setStorageData(res.telemetry);
    } catch (err: any) {
      console.error('Failed to load storage telemetry:', err);
    } finally {
      setStorageLoading(false);
    }
  };

  const handlePurgeExecute = async () => {
    if (!confirm('Are you sure you want to execute data maintenance? Old raw attendance logs older than selected months and expired OTPs will be cleaned to reclaim database space. Aggregate student event records will remain intact.')) {
      return;
    }
    setPurging(true);
    setPurgeFeedback(null);
    try {
      const res = await api.purgeMaintenanceData({
        purge_attendance_older_than_months: purgeAttendanceMonths,
        purge_expired_otps: purgeExpiredOtps,
        run_vacuum: runVacuum,
      });
      setPurgeFeedback(res.message);
      await fetchStorageTelemetry();
      await loadAll();
    } catch (err: any) {
      setPurgeFeedback('Purge failed: ' + err.message);
    } finally {
      setPurging(false);
    }
  };

  const inspectAttendees = async (eventId: string) => {
    setSelectedEventId(eventId);
    try {
      const res = await api.getEventAttendees(eventId);
      setAttendees(res.attendees);
    } catch (err) {
      console.error('Failed to load attendees:', err);
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let createdIssueId: string | null = null;
      if (issueGdriveUrl && issueGdriveUrl.trim()) {
        const res = await api.ingestMagazineFromGDrive({
          gdrive_url: issueGdriveUrl.trim(),
          volume: Number(issueVol),
          issue_number: Number(issueNum),
          title: issueTitle.trim(),
          academic_year: issueYear.trim(),
          theme: issueTheme.trim() || undefined,
          extract_articles: issueExtractOcr,
        });
        createdIssueId = res.issue?.id;
        if (res.extraction) {
          alert(`Magazine successfully created! ${res.extraction.articlesInserted} articles mapped and ${res.extraction.achievementsInserted} student achievements archived.`);
        }
      } else {
        const res = await api.createIssue({
          volume: Number(issueVol),
          issue_number: Number(issueNum),
          title: issueTitle,
          academic_year: issueYear,
          theme: issueTheme,
          cover_image_url: issueCover,
          pdf_url: issuePdf,
          gdrive_url: issueGdriveUrl.trim() || undefined,
          status: 'published',
        });
        createdIssueId = res.issue?.id;
        if (issueExtractOcr && createdIssueId) {
          try {
            const extRes = await api.extractMagazineArticles(createdIssueId);
            alert(`Issue created. ${extRes.message}`);
          } catch (e: any) {
            console.warn('OCR extraction note:', e.message);
          }
        }
      }
      setShowNewIssueModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to create issue');
    }
  };

  const handleExtractArticles = async (issueId: string) => {
    setExtractingIssueId(issueId);
    try {
      const res = await api.extractMagazineArticles(issueId);
      alert(res.message);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Article extraction failed');
    } finally {
      setExtractingIssueId(null);
    }
  };

  const handleFacultySpreadsheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateFileSize(file, 'BULK_ROSTER');
    if (!check.valid) {
      alert(check.error);
      return;
    }

    setFacultyImportLoading(true);
    try {
      let rows: any[] = [];
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
      if (isExcel) {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      } else {
        const text = await file.text();
        const lines = text.trim().split('\n');
        for (const line of lines) {
          if (!line.trim() || line.toLowerCase().startsWith('name,') || line.toLowerCase().startsWith('full name,')) continue;
          const p = line.split(',').map((s) => s.trim());
          if (p.length >= 2) {
            rows.push({
              full_name: p[0],
              email: p[1],
              role: p[2] || 'faculty',
              department: p[3] || 'CSE',
              phone: p[4] || '',
              bio: p[5] || '',
            });
          }
        }
      }

      const facultyPayload = rows.map((r: any) => {
        const name = r.full_name || r.name || r['Full Name'] || r['Faculty Name'] || r['Name'] || '';
        const email = r.email || r['Email'] || r['Institutional Email'] || '';
        const role = r.role || r['Role'] || r['Designation'] || 'faculty';
        const department = r.department || r.dept || r['Department'] || 'CSE';
        const phone = r.phone || r['Phone'] || r['Contact'] || '';
        const bio = r.bio || r['Bio'] || '';

        return {
          full_name: String(name).trim(),
          email: String(email).trim().toLowerCase(),
          role: String(role).trim(),
          department: String(department).trim().toUpperCase(),
          phone: String(phone).trim() || undefined,
          bio: String(bio).trim() || undefined,
        };
      }).filter((f: any) => f.full_name && f.email);

      if (facultyPayload.length === 0) {
        alert('No valid faculty records found. Expected columns: Full Name, Institutional Email, Role (optional), Department (optional), Phone (optional)');
        setFacultyImportLoading(false);
        return;
      }

      const res = await api.bulkUploadFaculty(facultyPayload);
      alert(`${res.message} (Processed: ${res.stats.total_processed}, Added: ${res.stats.newly_added}, Updated: ${res.stats.updated})`);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Faculty spreadsheet upload failed');
    } finally {
      setFacultyImportLoading(false);
    }
  };

  const handleToggleIssueStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'published' ? 'draft' : 'published';
    try {
      await api.updateIssue(id, { status: nextStatus });
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle status');
    }
  };

  const handleArticleStatus = async (id: string, status: string) => {
    try {
      await api.updateArticleStatus(id, status);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to update article status');
    }
  };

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
        is_paid: eventIsPaid,
        fee_amount: eventIsPaid ? Math.round(eventFeeRupees * 100) : 0,
        coordinator_upi_id: eventIsPaid ? eventUpiId.trim() : null,
        coordinator_upi_name: eventIsPaid ? eventUpiName.trim() : null,
      });
      setShowNewEventModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to create event');
    }
  };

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
      <div className="max-w-md mx-auto py-24 px-4 text-center space-y-4">
        <Shield className="w-12 h-12 text-olive dark:text-sage mx-auto" />
        <h2 className="font-serif text-3xl font-bold text-charcoal dark:text-cream">Access Restricted</h2>
        <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
          This portal requires institutional authorization (Administrator, Coordinator, or Editor).
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 border-b editorial-rule pb-8">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
            <Shield className="w-3.5 h-3.5" />
            <span>Institutional Governance & Control</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-black text-charcoal dark:text-cream tracking-tight mt-1">
            Department Operations Directorate
          </h1>
          <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
            Authorized session: <span className="font-bold text-charcoal dark:text-cream">{user?.full_name}</span> ({user?.roles.join(', ')})
          </p>
        </div>

        {/* Tab Selector - Clean architectural tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border border-charcoal/15 dark:border-cream/15 p-1 bg-canvas-subtle dark:bg-obsidian-subtle">
          <button
            onClick={() => { setActiveTab('overview'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'overview'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => { setActiveTab('faculty'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'faculty'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Faculty & Coordinators ({facultyList.length})
          </button>
          <button
            onClick={() => { setActiveTab('students'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'students'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Students & Sections
          </button>
          <button
            onClick={() => { setActiveTab('reports'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'reports'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Co-Curricular Reports
          </button>
          <button
            onClick={() => { setActiveTab('issues'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'issues'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Issues ({issues.length})
          </button>
          <button
            onClick={() => { setActiveTab('articles'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'articles'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Articles
          </button>
          <button
            onClick={() => { setActiveTab('events'); setSelectedEventId(null); }}
            className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
              activeTab === 'events'
                ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
            }`}
          >
            Events & Attendees
          </button>
          {hasRole('super_admin', 'admin') && (
            <>
              <button
                onClick={() => { setActiveTab('roles'); setSelectedEventId(null); }}
                className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
                  activeTab === 'roles'
                    ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                    : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
                }`}
              >
                Roles & Users
              </button>
              <button
                onClick={() => { setActiveTab('audit'); setSelectedEventId(null); }}
                className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
                  activeTab === 'audit'
                    ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                    : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
                }`}
              >
                Audit Trail
              </button>
            </>
          )}
          {hasRole('super_admin', 'admin', 'faculty_coordinator') && (
            <button
              onClick={() => { setActiveTab('maintenance'); setSelectedEventId(null); }}
              className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition ${
                activeTab === 'maintenance'
                  ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                  : 'text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal dark:hover:text-cream'
              }`}
            >
              Storage & Purge
            </button>
          )}
        </div>
      </div>

      {/* TAB: CO-CURRICULAR PARTICIPATION & ACHIEVEMENTS REPORT (ADMIN / HOD) */}
      {activeTab === 'reports' && (
        <div className="space-y-10 animate-fadeIn">
          {/* Section Header & Export Toolbar */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b editorial-rule pb-6">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Executive Activity Audit</span>
              </div>
              <h2 className="font-serif text-3xl font-black text-charcoal dark:text-cream tracking-tight mt-1">
                Co-Curricular Activities & Achievements Reporting
              </h2>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1 max-w-2xl">
                Official accreditation and NAAC/NBA documentation portal. Audit student participation, attendance verification, and achievements year-wise, semester-wise, and section-wise.
              </p>
            </div>

            {/* CSV Download Button */}
            <a
              href={api.getParticipationReportExportUrl({
                academic_year: reportYear !== 'all' ? reportYear : undefined,
                semester: reportSemester !== 'all' ? Number(reportSemester) : undefined,
                section: reportSection !== 'all' ? reportSection : undefined,
              })}
              className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2 shrink-0 self-start md:self-auto"
              download
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Roster (CSV)</span>
            </a>
          </div>

          {/* Filtering Controls */}
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 flex flex-wrap items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-2 text-charcoal-subtle dark:text-cream-subtle font-bold uppercase text-[10px]">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter Scope:</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-charcoal-subtle dark:text-cream-subtle">Year:</span>
              <select
                value={reportYear}
                onChange={(e) => setReportYear(e.target.value)}
                className="input-editorial text-xs py-1 px-2.5"
              >
                <option value="all">All Academic Years</option>
                <option value="2026-27">2026-27</option>
                <option value="2025-26">2025-26</option>
                <option value="2024-25">2024-25</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-charcoal-subtle dark:text-cream-subtle">Semester:</span>
              <select
                value={reportSemester}
                onChange={(e) => setReportSemester(e.target.value)}
                className="input-editorial text-xs py-1 px-2.5"
              >
                <option value="all">All Semesters</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>Semester {sem}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-charcoal-subtle dark:text-cream-subtle">Section:</span>
              <select
                value={reportSection}
                onChange={(e) => setReportSection(e.target.value)}
                className="input-editorial text-xs py-1 px-2.5"
              >
                <option value="all">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
                <option value="D">Section D</option>
              </select>
            </div>

            {(reportYear !== 'all' || reportSemester !== 'all' || reportSection !== 'all') && (
              <button
                onClick={() => {
                  setReportYear('all');
                  setReportSemester('all');
                  setReportSection('all');
                }}
                className="text-[11px] text-olive dark:text-sage underline hover:opacity-80 ml-auto"
              >
                Reset Filters
              </button>
            )}
          </div>

          {reportLoading && (
            <div className="py-16 text-center">
              <div className="w-7 h-7 border-2 border-olive dark:border-sage border-t-transparent animate-spin mx-auto mb-3"></div>
              <p className="font-mono text-xs text-charcoal-muted dark:text-cream-muted uppercase tracking-wider">
                Generating co-curricular audit report...
              </p>
            </div>
          )}

          {reportData && !reportLoading && (
            <>
              {/* Summary Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Audited Students
                  </span>
                  <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
                    {reportData.summary.unique_students}
                  </p>
                  <span className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    {reportData.summary.total_events} Activities
                  </span>
                </div>

                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Total Enrolments
                  </span>
                  <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
                    {reportData.summary.total_registrations}
                  </p>
                  <span className="text-[11px] font-mono text-olive dark:text-sage">
                    Events Registered
                  </span>
                </div>

                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Verified Present
                  </span>
                  <p className="font-serif text-3xl font-bold text-olive dark:text-sage">
                    {reportData.summary.total_attended}
                  </p>
                  <span className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    {reportData.summary.overall_attendance_rate}% Verified Rate
                  </span>
                </div>

                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Badges Earned
                  </span>
                  <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
                    {(reportData.student_roster || []).reduce((acc, s) => acc + (s.badges_count || 0), 0)}
                  </p>
                  <span className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Skill & Spirit Honors
                  </span>
                </div>

                <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Certificates
                  </span>
                  <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream">
                    {(reportData.student_roster || []).reduce((acc, s) => acc + (s.certificates_count || 0), 0)}
                  </p>
                  <span className="text-[11px] font-mono text-olive dark:text-sage">
                    Verifiable Credentials
                  </span>
                </div>
              </div>

              {/* Semester & Section Aggregations Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Semester Breakdown */}
                <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-4">
                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                    Semester-Wise Participation Distribution
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="border-b editorial-rule text-[10px] uppercase text-charcoal-subtle dark:text-cream-subtle">
                        <tr>
                          <th className="py-2">Semester</th>
                          <th className="py-2 text-right">Students</th>
                          <th className="py-2 text-right">Registrations</th>
                          <th className="py-2 text-right">Verified Present</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-charcoal/5 dark:divide-cream/5">
                        {(reportData.by_semester || []).map((row) => (
                          <tr key={row.semester} className="hover:bg-olive/5 dark:hover:bg-sage/5">
                            <td className="py-2 font-bold text-charcoal dark:text-cream">Semester {row.semester}</td>
                            <td className="py-2 text-right">{row.student_count}</td>
                            <td className="py-2 text-right">{row.registrations}</td>
                            <td className="py-2 text-right text-olive dark:text-sage font-bold">{row.attended}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Section Breakdown */}
                <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-4">
                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                    Section-Wise Activity Distribution
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="border-b editorial-rule text-[10px] uppercase text-charcoal-subtle dark:text-cream-subtle">
                        <tr>
                          <th className="py-2">Section</th>
                          <th className="py-2 text-right">Students</th>
                          <th className="py-2 text-right">Registrations</th>
                          <th className="py-2 text-right">Verified Present</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-charcoal/5 dark:divide-cream/5">
                        {(reportData.by_section || []).map((row) => (
                          <tr key={row.section} className="hover:bg-olive/5 dark:hover:bg-sage/5">
                            <td className="py-2 font-bold text-charcoal dark:text-cream">Section {row.section}</td>
                            <td className="py-2 text-right">{row.student_count}</td>
                            <td className="py-2 text-right">{row.registrations}</td>
                            <td className="py-2 text-right text-olive dark:text-sage font-bold">{row.attended}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Student-Wise Granular Audit Table */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                    Student-Wise Activity & Achievement Ledger ({(reportData.student_roster || []).length} Records)
                  </h3>
                </div>

                <div className="overflow-x-auto border border-charcoal/15 dark:border-cream/15 bg-canvas-subtle dark:bg-obsidian-subtle">
                  <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                    <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle font-bold">
                      <tr>
                        <th className="p-3">USN</th>
                        <th className="p-3">Student Name</th>
                        <th className="p-3">Sem</th>
                        <th className="p-3">Sec</th>
                        <th className="p-3 text-right">Registered</th>
                        <th className="p-3 text-right">Attended</th>
                        <th className="p-3 text-right">Badges</th>
                        <th className="p-3 text-right">Certificates</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal/10 dark:divide-cream/10 text-[11px]">
                      {(reportData.student_roster || []).map((st) => (
                        <tr key={st.usn} className="hover:bg-olive/5 dark:hover:bg-sage/5 transition">
                          <td className="p-3 font-bold text-olive dark:text-sage">{st.usn || 'N/A'}</td>
                          <td className="p-3 font-sans font-medium text-charcoal dark:text-cream">{st.student_name || st.full_name}</td>
                          <td className="p-3">Sem {st.semester || '-'}</td>
                          <td className="p-3">{st.section || '-'}</td>
                          <td className="p-3 text-right font-medium">{st.total_registered ?? st.events_registered ?? 0}</td>
                          <td className="p-3 text-right">
                            <span className={`font-bold ${(st.total_attended ?? st.events_attended ?? 0) > 0 ? 'text-olive dark:text-sage' : 'text-charcoal-subtle dark:text-cream-subtle'}`}>
                              {st.total_attended ?? st.events_attended ?? 0}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <span className="px-1.5 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 text-olive dark:text-sage font-bold">
                              {st.badges_count || 0}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <span className="px-1.5 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/10 dark:border-cream/10 font-bold">
                              {st.certificates_count || 0}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Faculty On-Duty Class Absence Verification Table */}
              <div className="space-y-4 pt-6 border-t editorial-rule">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                      Faculty On-Duty Attendance Verification Log
                    </h3>
                    <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                      Confirm student co-curricular attendance to grant class on-duty attendance exemptions.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-charcoal/15 dark:border-cream/15 bg-canvas dark:bg-obsidian">
                  <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                    <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule text-[10px] uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle font-bold">
                      <tr>
                        <th className="p-3">Event Date & Time</th>
                        <th className="p-3">Event Assembly</th>
                        <th className="p-3">USN</th>
                        <th className="p-3">Student Name</th>
                        <th className="p-3">Sem & Sec</th>
                        <th className="p-3">Venue</th>
                        <th className="p-3 text-right">Attendance Record</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal/10 dark:divide-cream/10 text-[11px]">
                      {(!reportData.attendance_logs || reportData.attendance_logs.length === 0) ? (
                        <tr>
                          <td colSpan={7} className="p-6 text-center text-charcoal-subtle font-mono">
                            No attendance logs match the selected filter.
                          </td>
                        </tr>
                      ) : (
                        reportData.attendance_logs.map((log: any) => (
                          <tr key={log.id} className="hover:bg-olive/5 dark:hover:bg-sage/5 transition">
                            <td className="p-3 font-bold text-olive dark:text-sage">
                              {new Date(log.event_start).toLocaleDateString()} {new Date(log.event_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="p-3 font-sans font-bold text-charcoal dark:text-cream">
                              {log.event_title}
                              <span className="block text-[10px] font-mono font-normal text-charcoal-subtle">{log.event_category}</span>
                            </td>
                            <td className="p-3 font-bold text-olive dark:text-sage">{log.usn}</td>
                            <td className="p-3 font-sans font-medium text-charcoal dark:text-cream">{log.student_name}</td>
                            <td className="p-3">Sem {log.semester || '-'} - {log.section || '-'}</td>
                            <td className="p-3 text-charcoal-subtle">{log.event_venue || 'Campus'}</td>
                            <td className="p-3 text-right">
                              {log.attended ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-950/20 px-2 py-0.5 border border-emerald-500/30">
                                  ✓ Verified Present ({log.attended_at ? new Date(log.attended_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Confirmed'})
                                </span>
                              ) : (
                                <span className="text-[10px] text-charcoal-subtle uppercase">
                                  Registered (Absent)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-12 animate-fadeIn">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-6 space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">Total Issues</span>
              <p className="font-serif text-4xl font-bold text-charcoal dark:text-cream">{stats.issues.total}</p>
              <span className="text-xs font-mono text-olive dark:text-sage">{stats.issues.published} Published Editions</span>
            </div>
            <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-6 space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">Articles</span>
              <p className="font-serif text-4xl font-bold text-charcoal dark:text-cream">{stats.articles.total}</p>
              <span className="text-xs font-mono text-olive dark:text-sage">{stats.articles.published} Live on Repository</span>
            </div>
            <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-6 space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">COSMOS Events</span>
              <p className="font-serif text-4xl font-bold text-charcoal dark:text-cream">{stats.events.total}</p>
              <span className="text-xs font-mono text-olive dark:text-sage">{stats.events.upcoming} Active Symposia</span>
            </div>
            <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-6 space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">Student Enrolments</span>
              <p className="font-serif text-4xl font-bold text-charcoal dark:text-cream">{stats.registrations.total}</p>
              <span className="text-xs font-mono text-olive dark:text-sage">Enrolled Scholars</span>
            </div>
          </div>

          {/* HOD PROFILE & DEPARTMENT DIRECTORATE CARD */}
          <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Head of Department Directorate Profile</span>
                </div>
                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                  Department Head Credentials & Message
                </h3>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 bg-charcoal/10 dark:bg-cream/10 border border-charcoal/15 text-charcoal dark:text-cream">
                Designation: Professor & HoD, CSE
              </span>
            </div>

            <form onSubmit={handleUpdateHodProfile} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                    Official HOD Institutional Email (Fixed)
                  </label>
                  <div className="flex items-center gap-2 p-3 bg-charcoal/5 dark:bg-cream/5 border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream font-mono text-xs">
                    <Lock className="w-4 h-4 text-olive dark:text-sage flex-shrink-0" />
                    <span className="font-bold">hod.cse@jnnce.ac.in</span>
                    <span className="ml-auto text-[10px] text-charcoal/50 dark:text-cream/50">(Immutable Institutional Address)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                    HOD Full Name (Editable)
                  </label>
                  <input
                    type="text"
                    required
                    value={hodName}
                    onChange={(e) => setHodName(e.target.value)}
                    placeholder="Dr. Jalesh Kumar"
                    className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                    Official Directorate Phone / Intercom
                  </label>
                  <input
                    type="tel"
                    value={hodPhone}
                    onChange={(e) => setHodPhone(e.target.value)}
                    placeholder="08182-276707"
                    className="w-full px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1 font-bold">
                    Academic Mission & Bio
                  </label>
                  <textarea
                    rows={2}
                    value={hodBio}
                    onChange={(e) => setHodBio(e.target.value)}
                    placeholder="Professor & Head, Department of Computer Science & Engineering..."
                    className="w-full px-4 py-2 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none resize-none"
                  />
                </div>
              </div>

              {hodFeedback && (
                <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{hodFeedback}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={hodSaving}
                  className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{hodSaving ? 'Updating Directorate Records...' : 'Save HOD Profile Details'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-4">
            <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream flex items-center gap-2">
              <Shield className="w-5 h-5 text-olive dark:text-sage" />
              <span>Institutional Handover & Administrative Continuity</span>
            </h3>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed font-sans max-w-3xl">
              COSMOSPHERE is engineered for frictionless administrative succession across student graduation cycles and faculty coordinator rotations.
              Role delegations, permission assignments, and access recoveries are fully decoupled from codebase modifications and recorded permanently in the immutable audit log below.
            </p>
            <div className="pt-4 flex flex-wrap gap-4">
              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-xs font-mono space-y-1 flex-1 min-w-[280px]">
                <span className="font-bold text-charcoal dark:text-cream block">CLI Super-Admin Recovery</span>
                <code className="text-[11px] text-olive dark:text-sage">npm run admin:recover -- --email="hod.cse@jnnce.ac.in"</code>
              </div>
              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-xs font-mono space-y-1 flex-1 min-w-[280px]">
                <span className="font-bold text-charcoal dark:text-cream block">Hot Database Backup</span>
                <code className="text-[11px] text-olive dark:text-sage">sqlite3 data/cosmosphere.sqlite ".backup 'backup.sqlite'"</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: FACULTY HIERARCHY & COORDINATOR DELEGATION */}
      {activeTab === 'faculty' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <Users className="w-3.5 h-3.5" />
                <span>Departmental Faculty Governance</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Faculty Members & COSMOS Forum Coordinators
              </h2>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                The HOD assigns faculty members and designates COSMOS Forum Coordinators who have authority to manage events, delegate student coordinators, and review reports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-editorial-outline text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer">
                <FileSpreadsheet className="w-4 h-4 text-olive dark:text-sage" />
                <span>{facultyImportLoading ? 'Importing...' : 'Import Faculty (.xlsx / .csv)'}</span>
                <input
                  type="file"
                  accept={UPLOAD_LIMITS.BULK_ROSTER.accept}
                  className="hidden"
                  disabled={facultyImportLoading}
                  onChange={handleFacultySpreadsheetUpload}
                />
              </label>
              <button
                onClick={() => setShowAddFacultyModal(true)}
                className="btn-editorial-solid text-xs py-2 px-4 flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Faculty Member</span>
              </button>
            </div>
          </div>

          <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
            <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
              <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                <tr>
                  <th className="p-4">Faculty Name</th>
                  <th className="p-4">Institutional Email</th>
                  <th className="p-4">Role Access</th>
                  <th className="p-4">Department / Phone</th>
                  <th className="p-4 text-right">Role Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y editorial-rule">
                {facultyList.map((f) => {
                  const isCoord = f.roles?.includes('faculty_coordinator');
                  const isHod = f.email === 'hod.cse@jnnce.ac.in';
                  return (
                    <tr key={f.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                      <td className="p-4">
                        <span className="font-bold font-sans text-sm block">{f.full_name}</span>
                        {f.bio && <span className="text-[10px] text-charcoal/60 dark:text-cream/60 line-clamp-1">{f.bio}</span>}
                      </td>
                      <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{f.email}</td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 text-[9px] uppercase font-bold border ${
                            isHod
                              ? 'bg-purple-950/20 text-purple-700 dark:text-purple-300 border-purple-500/30'
                              : isCoord
                              ? 'bg-olive/20 text-olive dark:text-sage border-olive/30'
                              : 'bg-canvas dark:bg-obsidian border-charcoal/15 text-charcoal/70 dark:text-cream/70'
                          }`}
                        >
                          {isHod ? 'Head of Department' : isCoord ? '★ COSMOS Coordinator' : 'General Faculty'}
                        </span>
                      </td>
                      <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">
                        {f.department || 'CSE'} {f.phone ? `• ${f.phone}` : ''}
                      </td>
                      <td className="p-4 text-right space-x-2">
                        {isHod ? (
                          <span className="text-[10px] text-charcoal/40 italic">Principal Authority</span>
                        ) : (
                          <>
                            <button
                              onClick={() => handleToggleFacultyRole(f.id, isCoord ? 'faculty_coordinator' : 'faculty')}
                              className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition border ${
                                isCoord
                                  ? 'bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-950/40'
                                  : 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage font-bold'
                              }`}
                            >
                              {isCoord ? 'Revoke Coordinator' : 'Assign COSMOS Coordinator'}
                            </button>
                            <button
                              onClick={async () => {
                                if (confirm(`Are you sure you want to remove faculty member ${f.full_name}?`)) {
                                  try {
                                    await api.deleteFaculty(f.id);
                                    alert('Faculty member removed.');
                                    await loadFaculty();
                                    await loadAll();
                                  } catch (err: any) {
                                    alert(err.message || 'Failed to remove faculty member');
                                  }
                                }
                              }}
                              className="px-2 py-1 text-[10px] font-mono uppercase border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Add Faculty Modal */}
          {showAddFacultyModal && (
            <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
              <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-md w-full p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b editorial-rule pb-3">
                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">Register Faculty Member</h3>
                  <button onClick={() => setShowAddFacultyModal(false)} className="text-charcoal/50 hover:text-charcoal">✕</button>
                </div>
                <form onSubmit={handleAddFaculty} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">Faculty Full Name</label>
                    <input
                      type="text"
                      required
                      value={newFacName}
                      onChange={(e) => setNewFacName(e.target.value)}
                      placeholder="e.g. Dr. Ganavi S M"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">Institutional Email</label>
                    <input
                      type="email"
                      required
                      value={newFacEmail}
                      onChange={(e) => setNewFacEmail(e.target.value)}
                      placeholder="e.g. ganavi.sm@jnnce.ac.in"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">Assigned Role</label>
                    <select
                      value={newFacRole}
                      onChange={(e: any) => setNewFacRole(e.target.value)}
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    >
                      <option value="faculty">General Faculty (Attendance verification, student reports)</option>
                      <option value="faculty_coordinator">COSMOS Coordinator (Event approvals, USN delegations, student management)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">Phone Number</label>
                    <input
                      type="tel"
                      value={newFacPhone}
                      onChange={(e) => setNewFacPhone(e.target.value)}
                      placeholder="e.g. 9448123456"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">Academic Bio & Designation</label>
                    <textarea
                      rows={2}
                      value={newFacBio}
                      onChange={(e) => setNewFacBio(e.target.value)}
                      placeholder="Assoc. Professor in CSE..."
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddFacultyModal(false)}
                      className="px-3 py-1.5 text-xs font-mono uppercase border border-charcoal/20"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-editorial-solid text-xs py-1.5 px-4"
                    >
                      Add Faculty
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: STUDENTS & SECTIONS MANAGEMENT */}
      {activeTab === 'students' && (
        <div className="space-y-12 animate-fadeIn">
          {/* Section 1: Promotion Tool */}
          <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6">
            <div className="border-b editorial-rule pb-4">
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Academic Progression Engine</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Section-Wise Semester Promotion
              </h3>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                CSE Department consists of 8 semesters (4 years) with Sections A, B, C, D in each semester. When a cohort advances to the successive semester, promote the entire section in a single atomic transaction.
              </p>
            </div>

            <form onSubmit={handlePromoteSection} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-3">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle font-bold block">
                    Source Cohort (Current Status)
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60">Semester</label>
                      <select
                        value={promoteFromSem}
                        onChange={(e) => setPromoteFromSem(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                          <option key={s} value={s}>Semester {s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60">Section</label>
                      <select
                        value={promoteFromSec}
                        onChange={(e) => setPromoteFromSec(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {['A', 'B', 'C', 'D'].map((sec) => (
                          <option key={sec} value={sec}>Section {sec}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-3">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-olive dark:text-sage font-bold block">
                    Promoted Target Status
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60">New Semester</label>
                      <select
                        value={promoteToSem}
                        onChange={(e) => setPromoteToSem(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {[2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>Semester {s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-mono uppercase text-charcoal/60 dark:text-cream/60">New Section</label>
                      <select
                        value={promoteToSec}
                        onChange={(e) => setPromoteToSec(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {['A', 'B', 'C', 'D'].map((sec) => (
                          <option key={sec} value={sec}>Section {sec}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {promoteResult && (
                <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{promoteResult}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={promoteLoading}
                  className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{promoteLoading ? 'Executing Promotion...' : `Promote All Students of Sem ${promoteFromSem}${promoteFromSec} → Sem ${promoteToSem}${promoteToSec}`}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Bulk CSV/Excel Ingestion */}
          <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b editorial-rule pb-4">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Bulk Roll Ingestion (Section-Wise)</span>
                </div>
                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                  Upload Student Roster via Spreadsheet / CSV
                </h3>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Format: Full Name, USN, Semester, Section, Phone (optional), Email (optional), Bio (optional)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="btn-editorial-outline text-[11px] py-1.5 px-3 flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import .xlsx / .xls / .csv</span>
                  <input
                    type="file"
                    accept={UPLOAD_LIMITS.BULK_ROSTER.accept}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const check = validateFileSize(file, 'BULK_ROSTER');
                      if (!check.valid) {
                        alert(check.error);
                        return;
                      }
                      try {
                        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
                        if (isExcel) {
                          const buffer = await file.arrayBuffer();
                          const wb = XLSX.read(buffer, { type: 'array' });
                          const ws = wb.Sheets[wb.SheetNames[0]];
                          const csv = XLSX.utils.sheet_to_csv(ws);
                          setBulkCsvText(csv);
                        } else {
                          const text = await file.text();
                          setBulkCsvText(text);
                        }
                        setParsedStudentFileName(file.name);
                      } catch (err: any) {
                        alert('Error parsing spreadsheet: ' + err.message);
                      }
                    }}
                  />
                </label>
                {parsedStudentFileName && (
                  <span className="text-[10px] font-mono text-olive dark:text-sage font-bold">
                    ✓ Loaded: {parsedStudentFileName}
                  </span>
                )}
                <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                  Max 10 MB • ~5,000 students
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBulkCsvText(`Full Name, USN, Semester, Section, Phone, Email, Bio
Pooja Sharma, 4JN24CS115, 4, B, 9845012399, pooja.s@jnnce.ac.in, Machine learning enthusiast
Ravi Kumar, 4JN23CS121, 6, C, 9845012388, ravi.k@jnnce.ac.in, Cloud architect`);
                  }}
                  className="text-[10px] font-mono text-olive dark:text-sage underline hover:opacity-80"
                >
                  Insert Sample Data
                </button>
              </div>
            </div>

            <form onSubmit={handleBulkUpload} className="space-y-4">
              <textarea
                rows={6}
                required
                value={bulkCsvText}
                onChange={(e) => setBulkCsvText(e.target.value)}
                placeholder="Adarsh G Shet, 4JN23CS005, 6, A, 9845011001, adarsh.shet@jnnce.ac.in, AI & agents enthusiast
Reethu S, 4JN23CS120, 6, A, 9845022001, reethu.s@jnnce.ac.in, Data structures lead"
                className="w-full p-4 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 text-xs font-mono text-charcoal dark:text-cream cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulkOverwrite}
                    onChange={(e) => setBulkOverwrite(e.target.checked)}
                    className="accent-olive dark:accent-sage"
                  />
                  <span>Overwrite existing records if USN already exists</span>
                </label>

                <button
                  type="submit"
                  disabled={bulkLoading}
                  className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{bulkLoading ? 'Ingesting Student Roster...' : 'Process & Ingest Students'}</span>
                </button>
              </div>

              {bulkSummary && (
                <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/20 text-xs font-mono space-y-1">
                  <div className="font-bold text-olive dark:text-sage">Ingestion Completed Successfully</div>
                  <div className="text-charcoal/70 dark:text-cream/70">
                    Total: {bulkSummary.total} | Inserted: {bulkSummary.inserted} | Updated: {bulkSummary.updated} | Failed: {bulkSummary.failed}
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Section 3: Individual Student Search, Edit & Email Reset */}
          <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6">
            <div className="border-b editorial-rule pb-4">
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <Edit3 className="w-3.5 h-3.5" />
                <span>Single Student Administration</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Edit Student Information & Coordinator Email Reset
              </h3>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                Search any student by USN or name to adjust semester, section, details, or reset email when requested by the student.
              </p>
            </div>

            <div className="flex gap-3">
              <input
                type="text"
                value={studentSearchQuery}
                onChange={(e) => setStudentSearchQuery(e.target.value)}
                placeholder="Search student by USN (e.g. 4JN23CS120) or Name..."
                className="flex-1 px-4 py-2.5 bg-canvas dark:bg-obsidian border border-charcoal/20 text-xs font-mono"
              />
            </div>

            {/* Filtered Student Search Results Table */}
            <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas dark:bg-obsidian">
              <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                  <tr>
                    <th className="p-3">USN</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Sem & Sec</th>
                    <th className="p-3">Email Address</th>
                    <th className="p-3">First Login Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y editorial-rule text-[11px]">
                  {usersList
                    .filter((u) => u.roles.includes('student'))
                    .filter((u) =>
                      !studentSearchQuery.trim() ||
                      u.usn?.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                      u.full_name?.toLowerCase().includes(studentSearchQuery.toLowerCase())
                    )
                    .slice(0, 10)
                    .map((st) => (
                      <tr key={st.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                        <td className="p-3 font-bold text-olive dark:text-sage">{st.usn || 'N/A'}</td>
                        <td className="p-3 font-sans font-medium">{st.full_name}</td>
                        <td className="p-3">Sem {st.semester || '-'} {st.section ? `Sec ${st.section}` : ''}</td>
                        <td className="p-3 text-charcoal-subtle dark:text-cream-subtle">{st.email}</td>
                        <td className="p-3">
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-bold ${
                              st.is_first_login_completed
                                ? 'bg-emerald-950/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-950/20 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {st.is_first_login_completed ? 'Completed' : 'Pending First Sign-In'}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            onClick={() => {
                              setSelectedStudentForEdit(st);
                              setEditStudentName(st.full_name);
                              setEditStudentUsn(st.usn || '');
                              setEditStudentSem(st.semester || 6);
                              setEditStudentSec(st.section || 'A');
                              setEditStudentPhone(st.phone || '');
                              setEditStudentBio(st.bio || '');
                            }}
                            className="px-2 py-1 text-[10px] font-mono uppercase border border-charcoal/20 hover:bg-charcoal/5"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              setResetTargetStudent(st);
                              setNewStudentEmail(st.email);
                              setShowResetEmailModal(true);
                            }}
                            className="px-2 py-1 text-[10px] font-mono uppercase bg-olive/10 text-olive dark:text-sage border border-olive/30 hover:bg-olive/20"
                          >
                            Reset Email
                          </button>
                          <button
                            onClick={async () => {
                              if (confirm(`Are you sure you want to remove student ${st.full_name} (${st.usn})?`)) {
                                try {
                                  await api.deleteStudent(st.id);
                                  alert('Student removed successfully.');
                                  await loadAll();
                                } catch (err: any) {
                                  alert(err.message || 'Failed to remove student');
                                }
                              }
                            }}
                            className="px-2 py-1 text-[10px] font-mono uppercase border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Edit Student Modal */}
          {selectedStudentForEdit && (
            <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
              <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-lg w-full p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b editorial-rule pb-3">
                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                    Edit Student: {selectedStudentForEdit.full_name}
                  </h3>
                  <button onClick={() => setSelectedStudentForEdit(null)} className="text-charcoal/50 hover:text-charcoal">✕</button>
                </div>

                <form onSubmit={handleUpdateStudent} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Full Name</label>
                      <input
                        type="text"
                        required
                        value={editStudentName}
                        onChange={(e) => setEditStudentName(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">USN</label>
                      <input
                        type="text"
                        required
                        value={editStudentUsn}
                        onChange={(e) => setEditStudentUsn(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Semester</label>
                      <select
                        value={editStudentSem}
                        onChange={(e) => setEditStudentSem(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>{s}th Sem</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Section</label>
                      <select
                        value={editStudentSec}
                        onChange={(e) => setEditStudentSec(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      >
                        {['A', 'B', 'C', 'D'].map((sec) => (
                          <option key={sec} value={sec}>Section {sec}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Phone</label>
                      <input
                        type="tel"
                        value={editStudentPhone}
                        onChange={(e) => setEditStudentPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Bio</label>
                    <textarea
                      rows={2}
                      value={editStudentBio}
                      onChange={(e) => setEditStudentBio(e.target.value)}
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedStudentForEdit(null)}
                      className="px-3 py-1.5 text-xs font-mono uppercase border border-charcoal/20"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={studentSaving}
                      className="btn-editorial-solid text-xs py-1.5 px-4"
                    >
                      {studentSaving ? 'Saving...' : 'Save Student Changes'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Reset Email Modal */}
          {showResetEmailModal && resetTargetStudent && (
            <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
              <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-md w-full p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b editorial-rule pb-3">
                  <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                    Coordinator Reset: Student Email
                  </h3>
                  <button onClick={() => setShowResetEmailModal(false)} className="text-charcoal/50 hover:text-charcoal">✕</button>
                </div>

                <div className="p-3 bg-amber-950/10 border border-amber-500/20 text-xs font-mono text-amber-800 dark:text-amber-300">
                  Per department policy, students cannot change their email directly after first sign in. A COSMOS coordinator or HOD must execute the update.
                </div>

                <form onSubmit={handleResetStudentEmail} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Scholar</label>
                    <div className="p-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono">
                      {resetTargetStudent.full_name} ({resetTargetStudent.usn})
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">New Institutional / Primary Email</label>
                    <input
                      type="email"
                      required
                      value={newStudentEmail}
                      onChange={(e) => setNewStudentEmail(e.target.value)}
                      placeholder="student@jnnce.ac.in"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Reason for Change (Audit Logged)</label>
                    <input
                      type="text"
                      value={resetEmailReason}
                      onChange={(e) => setResetEmailReason(e.target.value)}
                      placeholder="e.g. Student reported loss of initial email access"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowResetEmailModal(false)}
                      className="px-3 py-1.5 text-xs font-mono uppercase border border-charcoal/20"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={resetEmailLoading}
                      className="btn-editorial-solid text-xs py-1.5 px-4"
                    >
                      {resetEmailLoading ? 'Updating Email...' : 'Authorize Email Reset'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ISSUES MANAGEMENT */}
      {activeTab === 'issues' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between border-b editorial-rule pb-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">COSMOBIT Issue Repository</h2>
            <button
              onClick={() => setShowNewIssueModal(true)}
              className="btn-editorial-solid"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Issue</span>
            </button>
          </div>

          <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
            <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
              <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                <tr>
                  <th className="p-4">Edition</th>
                  <th className="p-4">Title</th>
                  <th className="p-4">Academic Year</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Downloads</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y editorial-rule">
                {issues.map((iss) => (
                  <tr key={iss.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                    <td className="p-4 font-bold">
                      Vol. {iss.volume} Iss. {iss.issue_number}
                    </td>
                    <td className="p-4 font-sans font-bold">{iss.title}</td>
                    <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{iss.academic_year}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                        iss.status === 'published'
                          ? 'bg-canvas dark:bg-obsidian text-olive dark:text-sage border border-olive/30 dark:border-sage/30'
                          : 'bg-canvas dark:bg-obsidian text-ochre border border-ochre/30'
                      }`}>
                        {iss.status}
                      </span>
                    </td>
                    <td className="p-4">{iss.download_count}</td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {iss.gdrive_url && (
                          <a
                            href={iss.gdrive_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 text-[10px] text-olive dark:text-sage hover:underline flex items-center gap-1 border border-olive/30"
                            title="Open on Google Drive"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Drive</span>
                          </a>
                        )}
                        <button
                          onClick={() => handleExtractArticles(iss.id)}
                          disabled={extractingIssueId === iss.id}
                          className="px-2 py-1 border border-olive/40 text-olive dark:text-sage text-[10px] uppercase tracking-wider hover:bg-olive/10 transition disabled:opacity-50"
                          title="Extract articles, authors & student achievements from magazine"
                        >
                          {extractingIssueId === iss.id ? 'Extracting...' : 'Extract OCR'}
                        </button>
                        <button
                          onClick={() => handleToggleIssueStatus(iss.id, iss.status)}
                          className="px-3 py-1 border border-charcoal/20 dark:border-cream/20 text-[10px] uppercase tracking-wider hover:bg-charcoal/5 dark:hover:bg-cream/5 transition"
                        >
                          {iss.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* New Issue Modal */}
          {showNewIssueModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/80 dark:bg-black/85 backdrop-blur-sm">
              <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 p-8 w-full max-w-lg space-y-4">
                <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream">Create COSMOBIT Magazine Issue</h3>
                <form onSubmit={handleCreateIssue} className="space-y-3 text-xs font-mono">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Volume Number</label>
                      <input
                        type="number"
                        required
                        value={issueVol}
                        onChange={(e) => setIssueVol(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Issue Number</label>
                      <input
                        type="number"
                        required
                        value={issueNum}
                        onChange={(e) => setIssueNum(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Issue Title</label>
                    <input
                      type="text"
                      required
                      value={issueTitle}
                      onChange={(e) => setIssueTitle(e.target.value)}
                      placeholder="e.g. Next-Gen Computing Horizons"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Academic Year</label>
                    <input
                      type="text"
                      required
                      value={issueYear}
                      onChange={(e) => setIssueYear(e.target.value)}
                      placeholder="2026-27"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Theme (Optional)</label>
                    <input
                      type="text"
                      value={issueTheme}
                      onChange={(e) => setIssueTheme(e.target.value)}
                      placeholder="e.g. Cyber Resilience & Agentic AI"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Cover Image URL</label>
                    <input
                      type="url"
                      required
                      value={issueCover}
                      onChange={(e) => setIssueCover(e.target.value)}
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">PDF File URL</label>
                    <input
                      type="text"
                      required
                      value={issuePdf}
                      onChange={(e) => setIssuePdf(e.target.value)}
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">
                      Google Drive Link (Original PDF view & download link)
                    </label>
                    <input
                      type="url"
                      value={issueGdriveUrl}
                      onChange={(e) => setIssueGdriveUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/1.../view"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-mono text-charcoal dark:text-cream cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={issueExtractOcr}
                      onChange={(e) => setIssueExtractOcr(e.target.checked)}
                      className="accent-olive dark:accent-sage"
                    />
                    <span>Automatically extract articles & student achievements via OCR</span>
                  </label>

                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowNewIssueModal(false)}
                      className="btn-editorial-outline"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-editorial-solid"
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
          <div className="flex items-center justify-between border-b editorial-rule pb-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">Submitted Articles & Editorial Reviews</h2>
          </div>

          <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
            <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
              <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Author</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y editorial-rule">
                {articles.map((art) => (
                  <tr key={art.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                    <td className="p-4 font-sans font-bold max-w-xs truncate">{art.title}</td>
                    <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{art.author_name}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 text-[10px] uppercase font-bold bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15">
                        {art.category}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                        art.status === 'published'
                          ? 'bg-canvas dark:bg-obsidian text-olive dark:text-sage border border-olive/30 dark:border-sage/30'
                          : 'bg-canvas dark:bg-obsidian text-ochre border border-ochre/30'
                      }`}>
                        {art.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {art.status !== 'published' ? (
                        <button
                          onClick={() => handleArticleStatus(art.id, 'published')}
                          className="px-3 py-1 bg-olive text-canvas dark:bg-sage dark:text-obsidian text-[10px] uppercase font-bold tracking-wider hover:opacity-90 transition"
                        >
                          Approve & Publish
                        </button>
                      ) : (
                        <button
                          onClick={() => handleArticleStatus(art.id, 'draft')}
                          className="px-3 py-1 border border-charcoal/20 dark:border-cream/20 text-[10px] uppercase tracking-wider hover:bg-charcoal/5 dark:hover:bg-cream/5 transition"
                        >
                          Revert to Draft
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
          <div className="flex items-center justify-between border-b editorial-rule pb-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">COSMOS Assemblies & Enrolled Attendees</h2>
            <button
              onClick={() => setShowNewEventModal(true)}
              className="btn-editorial-solid"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {events.map((evt) => (
              <div
                key={evt.id}
                className={`bg-canvas-subtle dark:bg-obsidian-subtle border p-6 space-y-3 cursor-pointer transition ${
                  selectedEventId === evt.id
                    ? 'border-olive dark:border-sage'
                    : 'border-charcoal/15 dark:border-cream/15 hover:border-charcoal/30 dark:hover:border-cream/30'
                }`}
                onClick={() => inspectAttendees(evt.id)}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="px-2 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15">
                    {evt.category}
                  </span>
                  <span className="font-bold text-olive dark:text-sage">
                    {evt.current_count} / {evt.max_capacity} Enrolled
                  </span>
                </div>
                <h4 className="font-serif text-lg font-bold text-charcoal dark:text-cream line-clamp-1">{evt.title}</h4>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">{new Date(evt.start_time).toLocaleDateString()} • {evt.venue}</p>
                <div className="pt-2 flex items-center justify-between border-t editorial-rule text-xs font-mono">
                  <span className="text-olive dark:text-sage font-bold">Inspect Attendees →</span>
                </div>
              </div>
            ))}
          </div>

          {/* Attendees List for Selected Event */}
          {selectedEventId && (
            <div className="bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-8 space-y-6 animate-fadeIn">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b editorial-rule pb-4 gap-4">
                <div>
                  <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream">Attendee Manifest</h3>
                  <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">{attendees.length} Verified Student Registrations</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const targetEvt = events.find((e) => e.id === selectedEventId);
                      if (targetEvt) setGlimpseStudioEvent(targetEvt);
                    }}
                    className="btn-editorial-solid text-xs flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Glimpse Studio</span>
                  </button>
                  <a
                    href={api.getExportAttendeesUrl(selectedEventId)}
                    className="btn-editorial-outline text-xs flex items-center gap-1.5"
                    download
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Manifest (CSV)</span>
                  </a>
                </div>
              </div>

              {attendees.length === 0 ? (
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle py-8 text-center">No students registered yet for this event.</p>
              ) : (
                <div className="overflow-x-auto border border-charcoal/15 dark:border-cream/15">
                  <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                    <thead className="bg-canvas dark:bg-obsidian text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle border-b editorial-rule">
                      <tr>
                        <th className="p-3">Ref Code</th>
                        <th className="p-3">Scholar Name</th>
                        <th className="p-3">VTU USN</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Sem & Sec</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y editorial-rule text-[11px]">
                      {attendees.map((att) => (
                        <tr key={att.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                          <td className="p-3 font-bold text-olive dark:text-sage">{att.registration_ref}</td>
                          <td className="p-3 font-sans font-bold text-charcoal dark:text-cream">{att.student_name}</td>
                          <td className="p-3 font-bold">{att.usn}</td>
                          <td className="p-3 text-charcoal-subtle dark:text-cream-subtle">{att.email}</td>
                          <td className="p-3">{att.semester}th {att.section}</td>
                          <td className="p-3 text-charcoal-subtle dark:text-cream-subtle">{att.phone}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 text-[9px] uppercase font-bold bg-canvas dark:bg-obsidian text-olive dark:text-sage border border-olive/30 dark:border-sage/30">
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
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/80 dark:bg-black/85 backdrop-blur-sm">
              <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 p-8 w-full max-w-lg space-y-4">
                <h3 className="font-serif text-xl font-bold text-charcoal dark:text-cream">Create Department Event</h3>
                <form onSubmit={handleCreateEvent} className="space-y-3 text-xs font-mono">
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Event Title</label>
                    <input
                      type="text"
                      required
                      value={eventTitle}
                      onChange={(e) => {
                        setEventTitle(e.target.value);
                        setEventSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                      }}
                      placeholder="e.g. Distributed Computing Hands-on Workshop"
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Slug</label>
                      <input
                        type="text"
                        required
                        value={eventSlug}
                        onChange={(e) => setEventSlug(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Category</label>
                      <select
                        value={eventCategory}
                        onChange={(e: any) => setEventCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      >
                        <option value="Workshop">Workshop</option>
                        <option value="Hackathon">Hackathon</option>
                        <option value="Seminar">Seminar</option>
                        <option value="Contest">Contest</option>
                        <option value="Cultural">Cultural Fest / Showcase</option>
                        <option value="Sports">Sports Championship / Tournament</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Description</label>
                    <textarea
                      required
                      rows={2}
                      value={eventDesc}
                      onChange={(e) => setEventDesc(e.target.value)}
                      placeholder="Comprehensive overview of event schedule and learning outcomes..."
                      className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Venue</label>
                      <input
                        type="text"
                        required
                        value={eventVenue}
                        onChange={(e) => setEventVenue(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Capacity (Max Seats)</label>
                      <input
                        type="number"
                        required
                        value={eventCapacity}
                        onChange={(e) => setEventCapacity(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Start Time</label>
                      <input
                        type="datetime-local"
                        required
                        value={eventStart}
                        onChange={(e) => setEventStart(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                    <div>
                      <label className="text-charcoal-subtle dark:text-cream-subtle block mb-1">Registration Deadline</label>
                      <input
                        type="datetime-local"
                        required
                        value={eventDeadline}
                        onChange={(e) => setEventDeadline(e.target.value)}
                        className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream"
                      />
                    </div>
                  </div>

                  {/* Optional Paid Event Configuration */}
                  <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-3">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-charcoal dark:text-cream">
                      <input
                        type="checkbox"
                        checked={eventIsPaid}
                        onChange={(e) => setEventIsPaid(e.target.checked)}
                        className="rounded-none border-charcoal/30 text-olive dark:text-sage focus:ring-0"
                      />
                      <span>Collect Event Entry Fee via UPI (Optional Paid Event)</span>
                    </label>

                    {eventIsPaid && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                        <div>
                          <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">Fee Amount (₹ INR) *</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={eventFeeRupees}
                            onChange={(e) => setEventFeeRupees(Number(e.target.value))}
                            className="w-full px-3 py-1.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">Coordinator UPI ID (VPA) *</label>
                          <input
                            type="text"
                            required
                            value={eventUpiId}
                            onChange={(e) => setEventUpiId(e.target.value.trim())}
                            placeholder="e.g. coordinator@okaxis"
                            className="w-full px-3 py-1.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">Beneficiary Name *</label>
                          <input
                            type="text"
                            required
                            value={eventUpiName}
                            onChange={(e) => setEventUpiName(e.target.value)}
                            placeholder="e.g. Prof. Chethan K R"
                            className="w-full px-3 py-1.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream font-mono"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowNewEventModal(false)}
                      className="btn-editorial-outline"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-editorial-solid"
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
          <div className="border-b editorial-rule pb-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">Institutional Role Provisioning</h2>
            <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
              Assign or revoke administrative, coordinator, and editorial privileges across department members.
            </p>
          </div>

          <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
            <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
              <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">USN / Dept</th>
                  <th className="p-4">Assigned Roles</th>
                  <th className="p-4 text-right">Role Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y editorial-rule">
                {usersList.map((u) => (
                  <tr key={u.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                    <td className="p-4 font-sans font-bold">{u.full_name}</td>
                    <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{u.email}</td>
                    <td className="p-4">{u.usn || u.department || 'CSE'}</td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span key={r} className="px-2 py-0.5 text-[9px] uppercase font-bold bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15">
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => handleRoleToggle(u, 'faculty_coordinator')}
                        className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition border ${
                          u.roles.includes('faculty_coordinator')
                            ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage font-bold'
                            : 'border-charcoal/20 dark:border-cream/20 hover:bg-charcoal/5 dark:hover:bg-cream/5'
                        }`}
                      >
                        {u.roles.includes('faculty_coordinator') ? '✓ Coordinator' : '+ Coordinator'}
                      </button>
                      <button
                        onClick={() => handleRoleToggle(u, 'editor')}
                        className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition border ${
                          u.roles.includes('editor')
                            ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian border-olive dark:border-sage font-bold'
                            : 'border-charcoal/20 dark:border-cream/20 hover:bg-charcoal/5 dark:hover:bg-cream/5'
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
          <div className="border-b editorial-rule pb-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">Administrative Audit Trail</h2>
            <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
              Immutable chronological record of role updates, publication state changes, and administrative actions.
            </p>
          </div>

          <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
            <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
              <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Actor</th>
                  <th className="p-4">Entity</th>
                  <th className="p-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y editorial-rule text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                    <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="p-4 font-bold text-olive dark:text-sage">{log.action}</td>
                    <td className="p-4 font-sans">{log.actor_email}</td>
                    <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">{log.entity_type} ({log.entity_id || 'system'})</td>
                    <td className="p-4 truncate max-w-xs">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: STORAGE & SPACE RECLAMATION (COSMOS COORDINATOR / HOD) */}
      {activeTab === 'maintenance' && hasRole('super_admin', 'admin', 'faculty_coordinator') && (
        <div className="space-y-8 animate-fadeIn">
          <div className="border-b editorial-rule pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Autonomous Lifecycle & Space Reclamation</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Database Telemetry & Zero-Cost Maintenance
              </h2>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                Monitor storage usage and purge expired transient logs to keep COSMOSPHERE running permanently within free-tier limits.
              </p>
            </div>
            <button
              onClick={fetchStorageTelemetry}
              disabled={storageLoading}
              className="btn-editorial-outline text-xs py-2 px-3 flex items-center gap-1.5 self-start md:self-auto"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{storageLoading ? 'Refreshing...' : 'Refresh Telemetry'}</span>
            </button>
          </div>

          {/* Storage Telemetry Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="border border-charcoal/15 dark:border-cream/15 p-5 bg-canvas-subtle dark:bg-obsidian-subtle">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">Current Database Size</span>
              <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-1">
                {storageData?.estimated_database_size_mb ?? '—'} <span className="text-sm font-sans font-normal text-charcoal-subtle dark:text-cream-subtle">MB</span>
              </p>
              <p className="text-[10px] font-mono text-olive dark:text-sage mt-2">
                &lt; 0.1% of Free Tier (9,000 MB limit)
              </p>
            </div>

            <div className="border border-charcoal/15 dark:border-cream/15 p-5 bg-canvas-subtle dark:bg-obsidian-subtle">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">Total Students Enrolled</span>
              <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-1">
                {storageData?.total_students ?? '—'}
              </p>
              <p className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-2">
                Across 8 Semesters & Sec A, B, C, D
              </p>
            </div>

            <div className="border border-charcoal/15 dark:border-cream/15 p-5 bg-canvas-subtle dark:bg-obsidian-subtle">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">Attendance Logs (&gt; 2 Yrs)</span>
              <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-1">
                {storageData?.attendance_logs_older_than_2_years ?? 0}
              </p>
              <p className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-2">
                Eligible for space reclamation
              </p>
            </div>

            <div className="border border-charcoal/15 dark:border-cream/15 p-5 bg-canvas-subtle dark:bg-obsidian-subtle">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">Expired OTP Codes</span>
              <p className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-1">
                {storageData?.expired_otps_count ?? 0}
              </p>
              <p className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-2">
                Transient verification tokens
              </p>
            </div>
          </div>

          {/* Purge & Space Reclamation Action Form */}
          <div className="border border-charcoal/15 dark:border-cream/15 p-6 bg-canvas-subtle dark:bg-obsidian-subtle space-y-6">
            <div>
              <h3 className="font-serif text-lg font-bold text-charcoal dark:text-cream flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-olive dark:text-sage" />
                <span>One-Click Space Recovery & Safe Pruning</span>
              </h3>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                Safely purges raw geolocation logs and expired transient tokens while strictly preserving student participation records, certificates, and magazine articles.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div>
                <label className="block text-xs font-mono font-bold text-charcoal dark:text-cream mb-2">
                  Purge Attendance Logs Older Than
                </label>
                <select
                  value={purgeAttendanceMonths}
                  onChange={(e) => setPurgeAttendanceMonths(Number(e.target.value))}
                  className="w-full text-xs font-mono bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 p-2.5 text-charcoal dark:text-cream focus:outline-none focus:border-olive dark:focus:border-sage"
                >
                  <option value={12}>12 Months (1 Academic Year)</option>
                  <option value={24}>24 Months (2 Academic Years - Recommended)</option>
                  <option value={36}>36 Months (3 Academic Years)</option>
                  <option value={48}>48 Months (Graduated Batches)</option>
                </select>
                <span className="block text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-1.5">
                  Raw GPS/device logs removed; student attendee counts preserved.
                </span>
              </div>

              <div className="flex flex-col justify-center space-y-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-charcoal dark:text-cream">
                  <input
                    type="checkbox"
                    checked={purgeExpiredOtps}
                    onChange={(e) => setPurgeExpiredOtps(e.target.checked)}
                    className="accent-olive dark:accent-sage"
                  />
                  <span>Purge Expired Student OTP Tokens</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-charcoal dark:text-cream">
                  <input
                    type="checkbox"
                    checked={runVacuum}
                    onChange={(e) => setRunVacuum(e.target.checked)}
                    className="accent-olive dark:accent-sage"
                  />
                  <span>Compacting & Defragment Database (VACUUM)</span>
                </label>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  onClick={handlePurgeExecute}
                  disabled={purging}
                  className="btn-editorial-solid text-xs py-3 px-5 flex items-center justify-center gap-2 font-mono uppercase tracking-wider"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{purging ? 'Reclaiming Space...' : 'Execute Space Purge'}</span>
                </button>
              </div>
            </div>

            {purgeFeedback && (
              <div className="p-3 bg-olive/10 dark:bg-sage/10 border border-olive/30 dark:border-sage/30 text-xs font-mono text-olive dark:text-sage">
                {purgeFeedback}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Glimpse Studio Modal */}
      {glimpseStudioEvent && (
        <EventGlimpseStudioModal
          event={glimpseStudioEvent}
          isOpen={!!glimpseStudioEvent}
          onClose={() => setGlimpseStudioEvent(null)}
          onSuccess={async () => {
            const eRes = await api.getEvents();
            setEvents(eRes.events);
          }}
        />
      )}
    </div>
  );
};
