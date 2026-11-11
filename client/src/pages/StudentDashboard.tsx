import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { EventItem, Badge, Certificate, NotificationItem, EventPayment, PaymentMetrics } from '../types';
import { RegisterModal } from '../components/events/RegisterModal';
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
  Wand2,
  Share2,
  Copy,
  Edit2,
  Save,
  UserCheck,
  CreditCard,
  Eye,
  Check,
  RefreshCw,
  GraduationCap,
  Milestone,
  Compass,
  Trophy,
  ArrowRight,
  Camera,
} from 'lucide-react';
import { EventGlimpseStudioModal } from '../components/events/EventGlimpseStudioModal';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'journey' | 'passes' | 'badges' | 'certificates' | 'propose' | 'events-organised' | 'notices'>('journey');

  const [journeyData, setJourneyData] = useState<any | null>(null);
  const [journeyLoading, setJourneyLoading] = useState<boolean>(true);
  const [selectedJourneySem, setSelectedJourneySem] = useState<number | 'all'>('all');

  const [registrations, setRegistrations] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<EventItem[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [myProposals, setMyProposals] = useState<EventItem[]>([]);

  // Delegated events state (Events Organised)
  const [delegatedEvents, setDelegatedEvents] = useState<EventItem[]>([]);
  const [selectedDelegatedEventId, setSelectedDelegatedEventId] = useState<string>('');
  const [delegatedAttendance, setDelegatedAttendance] = useState<any[]>([]);
  const [attendanceFilter, setAttendanceFilter] = useState<string>('');

  // Profile Edit State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileBio, setProfileBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // AI Promotional Text Generator State
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [promoPrompt, setPromoPrompt] = useState('');
  const [generatingPromo, setGeneratingPromo] = useState(false);
  const [promoSuggestions, setPromoSuggestions] = useState<{
    catchy_social: string;
    official_circular: string;
    whatsapp_broadcast: string;
  } | null>(null);

  // Post-Event Report Editor State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportTemplateData, setReportTemplateData] = useState<any | null>(null);
  const [reportContent, setReportContent] = useState('');
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Auto-Issue Certificates State
  const [autoIssuingCerts, setAutoIssuingCerts] = useState(false);
  const [certIssuedSummary, setCertIssuedSummary] = useState<any | null>(null);
  const [showGlimpseStudio, setShowGlimpseStudio] = useState(false);

  // Propose Event Form
  const [propTitle, setPropTitle] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propCategory, setPropCategory] = useState<'Technical' | 'Cultural' | 'Sports'>('Technical');
  const [propDate, setPropDate] = useState('2026-12-10T10:00');
  const [propVenue, setPropVenue] = useState('CSE Seminar Hall');
  const [propCapacity, setPropCapacity] = useState(100);
  const [propSemesters, setPropSemesters] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8]);
  const [propIsPaid, setPropIsPaid] = useState(false);
  const [propFeeRupees, setPropFeeRupees] = useState(50);
  const [propUpiId, setPropUpiId] = useState('');
  const [propUpiName, setPropUpiName] = useState(user?.full_name || '');

  // Payment Submission Modal Trigger from Passes
  const [selectedEventForPayment, setSelectedEventForPayment] = useState<EventItem | null>(null);

  // Delegated Event Payments
  const [showPaymentsModal, setShowPaymentsModal] = useState(false);
  const [delegatedPayments, setDelegatedPayments] = useState<EventPayment[]>([]);
  const [delegatedPaymentMetrics, setDelegatedPaymentMetrics] = useState<PaymentMetrics | null>(null);
  const [delegatedPaymentsLoading, setDelegatedPaymentsLoading] = useState(false);
  const [delegatedPaymentFilter, setDelegatedPaymentFilter] = useState('all');
  const [delegatedProofPreviewDocId, setDelegatedProofPreviewDocId] = useState<string | null>(null);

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
      const [regsRes, eventsRes, badgesRes, certsRes, notifsRes, journeyRes] = await Promise.all([
        api.getMyRegistrations().catch(() => ({ registrations: [] })),
        api.getEvents({ status: 'upcoming' }).catch(() => ({ events: [] })),
        api.getMyBadges().catch(() => ({ badges: [] })),
        api.getMyCertificates().catch(() => ({ certificates: [] })),
        api.getNotifications().catch(() => ({ notifications: [] })),
        api.getScholarJourney().catch(() => null),
      ]);

      setRegistrations(regsRes.registrations || []);
      const allEvents = eventsRes.events || [];
      setUpcomingEvents(allEvents);
      setBadges(badgesRes.badges || []);
      setCertificates(certsRes.certificates || []);
      setNotifications(notifsRes.notifications || []);
      setJourneyData(journeyRes);

      // Check proposals and coordinated events
      if (user) {
        const userProposals = allEvents.filter((e: any) => e.proposed_by === user.id);
        setMyProposals(userProposals);

        // Fetch events where student is coordinator (by user_id or USN)
        const myCoordRes = await api.getMyCoordinatedEvents().catch(() => ({ events: [] }));
        setDelegatedEvents(myCoordRes.events || []);
        if (myCoordRes.events && myCoordRes.events.length > 0) {
          setSelectedDelegatedEventId(myCoordRes.events[0].id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load student dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDelegatedEventId && activeTab === 'events-organised') {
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

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({
        phone: profilePhone.trim() || undefined,
        bio: profileBio.trim() || undefined,
      });
      setSuccessMsg('Scholar profile updated successfully.');
      setShowProfileModal(false);
      await loadStudentData();
    } catch (err: any) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGeneratePromo = async () => {
    if (!selectedDelegatedEventId) return;
    const evt = delegatedEvents.find((e) => e.id === selectedDelegatedEventId);
    if (!evt) return;
    setGeneratingPromo(true);
    try {
      const res = await api.generatePromoText({
        title: evt.title,
        category: evt.category,
        event_type: evt.event_type,
        date: evt.start_time,
        venue: evt.venue,
        prizes: evt.prizes_rewards,
        prompt: promoPrompt.trim() || undefined,
      });
      setPromoSuggestions(res.suggestions);
    } catch (err: any) {
      setError(err.message || 'Failed to generate promotional text.');
    } finally {
      setGeneratingPromo(false);
    }
  };

  const handleOpenReportEditor = async () => {
    if (!selectedDelegatedEventId) return;
    setLoadingTemplate(true);
    setShowReportModal(true);
    try {
      const res = await api.getPostReportTemplate(selectedDelegatedEventId);
      setReportTemplateData(res);
      setReportContent(res.filed_report || res.template);
    } catch (err: any) {
      setError(err.message || 'Failed to load report template.');
    } finally {
      setLoadingTemplate(false);
    }
  };

  const handleSubmitPostReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDelegatedEventId || !reportContent.trim()) return;
    setSubmittingReport(true);
    try {
      await api.submitPostReport(selectedDelegatedEventId, {
        post_event_report: reportContent.trim(),
        notify_coordinators: true,
      });
      setSuccessMsg('Post-event report digitally filed. Notification dispatched to COSMOS faculty coordinator.');
      setShowReportModal(false);
      await loadStudentData();
    } catch (err: any) {
      setError(err.message || 'Failed to submit post-event report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAutoIssueCertificates = async () => {
    if (!selectedDelegatedEventId) return;
    const evt = delegatedEvents.find((e) => e.id === selectedDelegatedEventId);
    if (!confirm(`Are you sure you want to automatically issue digital verifiable certificates to all verified attendees (attended = 1) of "${evt?.title}"?`)) {
      return;
    }
    setAutoIssuingCerts(true);
    setCertIssuedSummary(null);
    try {
      const res = await api.autoIssueCertificates(selectedDelegatedEventId);
      setCertIssuedSummary(res);
      setSuccessMsg(`Successfully issued ${res.issued_count} certificates to attended participants.`);
      await loadStudentData();
    } catch (err: any) {
      setError(err.message || 'Failed to issue certificates.');
    } finally {
      setAutoIssuingCerts(false);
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
        is_paid: propIsPaid,
        fee_amount: propIsPaid ? Math.round(propFeeRupees * 100) : 0,
        coordinator_upi_id: propIsPaid ? propUpiId.trim() : null,
        coordinator_upi_name: propIsPaid ? propUpiName.trim() : null,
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

  const loadDelegatedPayments = async (eventId: string, status = delegatedPaymentFilter) => {
    setDelegatedPaymentsLoading(true);
    try {
      const res = await api.getEventPayments(eventId, status);
      setDelegatedPayments(res.payments || []);
      setDelegatedPaymentMetrics(res.metrics || null);
    } catch (err: any) {
      console.error('Failed to load delegated event payments:', err);
    } finally {
      setDelegatedPaymentsLoading(false);
    }
  };

  const handleDelegatedVerifyPayment = async (paymentId: string, action: 'CONFIRM' | 'REJECT', reason?: string) => {
    if (!selectedDelegatedEventId) return;
    setError(null);
    try {
      await api.verifyPayment(selectedDelegatedEventId, paymentId, action, reason);
      setSuccessMsg(action === 'CONFIRM' ? 'Payment confirmed! Registration verified.' : 'Payment rejected. Registration cancelled.');
      await loadDelegatedPayments(selectedDelegatedEventId, delegatedPaymentFilter);
      await loadStudentData();
    } catch (err: any) {
      setError(err.message || 'Payment verification failed.');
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
            <button
              type="button"
              onClick={() => {
                setProfilePhone(user?.phone || '');
                setProfileBio(user?.bio || '');
                setShowProfileModal(true);
              }}
              className="ml-auto text-xs font-mono text-olive dark:text-sage hover:underline flex items-center gap-1 border border-olive/30 px-2.5 py-1"
            >
              <Edit2 className="w-3 h-3" />
              <span>Edit My Bio & Profile</span>
            </button>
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
          { key: 'journey', label: 'My CSE Journey', count: (journeyData?.stats?.total_events_attended || 0) + (journeyData?.stats?.total_articles_published || 0) },
          { key: 'passes', label: 'My Event Passes', count: registrations.length },
          { key: 'badges', label: 'Rewarding Badges', count: badges.length },
          { key: 'certificates', label: 'Verifiable Certificates', count: certificates.length },
          { key: 'propose', label: 'Propose Event', count: myProposals.length },
          { key: 'events-organised', label: 'Events Organised', count: delegatedEvents.length },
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

      {/* Tab: MY CSE JOURNEY (8-Semester Degree Milestones & Co-Curricular Activity) */}
      {activeTab === 'journey' && (
        <div className="space-y-12 animate-fadeIn">
          {/* 1. Academic Progression & Degree Milestone Bar */}
          <div className="p-8 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b editorial-rule pb-5">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                  <GraduationCap className="w-4 h-4" />
                  <span>JNNCE Computer Science &amp; Engineering Degree Journey</span>
                </div>
                <h2 className="font-serif text-3xl font-bold text-charcoal dark:text-cream mt-1">
                  8-Semester Academic &amp; Co-Curricular Roadmap
                </h2>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                  Tracking your complete 4-year technical scholarship, attendance milestones, badges, credentials, and capstone publications.
                </p>
              </div>

              <div className="flex items-center gap-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 px-4 py-3 text-right">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                    Current Standing
                  </div>
                  <div className="font-serif font-black text-xl text-olive dark:text-sage">
                    Semester {journeyData?.stats?.current_semester || user?.semester || 6} (Sec {journeyData?.stats?.current_section || user?.section || 'A'})
                  </div>
                </div>
                <div className="h-8 w-px bg-charcoal/20 dark:bg-cream/20"></div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle">
                    Degree Completion
                  </div>
                  <div className="font-mono font-bold text-xl text-charcoal dark:text-cream">
                    {journeyData?.stats?.completion_percentage || 75}%
                  </div>
                </div>
              </div>
            </div>

            {/* Geometric Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                <span>Year 1 (Sem 1-2)</span>
                <span>Year 2 (Sem 3-4)</span>
                <span>Year 3 (Sem 5-6)</span>
                <span>Year 4 (Sem 7-8 Capstone)</span>
              </div>
              <div className="w-full h-3 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 overflow-hidden relative">
                <div
                  className="h-full bg-olive dark:bg-sage transition-all duration-700"
                  style={{ width: `${journeyData?.stats?.completion_percentage || 75}%` }}
                ></div>
              </div>
            </div>

            {/* 6 Core Milestones Metric Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <CheckCircle2 className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
                  {journeyData?.stats?.total_events_attended || 0}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Verified Events
                </div>
              </div>

              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <Award className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-olive dark:text-sage">
                  {journeyData?.stats?.total_badges || badges.length}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Badges Earned
                </div>
              </div>

              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <ShieldCheck className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
                  {journeyData?.stats?.total_certificates || certificates.length}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Certificates
                </div>
              </div>

              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <BookOpen className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
                  {journeyData?.stats?.total_articles_published || 0}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  COSMOBIT Articles
                </div>
              </div>

              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <Users className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
                  {journeyData?.stats?.total_events_organised || delegatedEvents.length}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Events Led
                </div>
              </div>

              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-center">
                <Trophy className="w-5 h-5 text-olive dark:text-sage mx-auto mb-1" />
                <div className="font-serif font-black text-2xl text-charcoal dark:text-cream">
                  {journeyData?.stats?.total_achievements || 0}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Honors Archived
                </div>
              </div>
            </div>
          </div>

          {/* 2. Interactive 8-Semester Degree Progression Grid */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b editorial-rule pb-3">
              <div>
                <h3 className="font-serif font-bold text-2xl text-charcoal dark:text-cream">
                  Degree Progression Matrix (Semesters 1 to 8)
                </h3>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Select any semester to filter your activity timeline, faculty-verified event participation, and milestone credentials.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedJourneySem('all')}
                  className={`px-3 py-1 text-xs font-mono uppercase tracking-wider transition border ${
                    selectedJourneySem === 'all'
                      ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold border-transparent'
                      : 'border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream'
                  }`}
                >
                  All Semesters
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(journeyData?.semesters || [1,2,3,4,5,6,7,8].map((s: number) => ({
                semester: s,
                academic_focus: `Semester ${s} Curriculum`,
                status: s < 6 ? 'completed' : s === 6 ? 'active' : 'upcoming',
                is_current: s === 6,
                events_count: s === 6 ? registrations.length : 0
              }))).map((sem: any) => {
                const isSelected = selectedJourneySem === sem.semester;
                return (
                  <div
                    key={sem.semester}
                    onClick={() => setSelectedJourneySem(sem.semester === selectedJourneySem ? 'all' : sem.semester)}
                    className={`p-5 bg-canvas-subtle dark:bg-obsidian-subtle border cursor-pointer transition-all flex flex-col justify-between space-y-4 ${
                      sem.is_current
                        ? 'border-2 border-olive dark:border-sage shadow-sm'
                        : isSelected
                        ? 'border-charcoal dark:border-cream'
                        : 'border-charcoal/15 dark:border-cream/15 hover:border-charcoal/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-black text-sm text-charcoal dark:text-cream">
                        SEM 0{sem.semester}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border ${
                          sem.status === 'completed'
                            ? 'bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : sem.status === 'active'
                            ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                            : 'bg-canvas dark:bg-obsidian text-charcoal/50 dark:text-cream/50 border-charcoal/15'
                        }`}
                      >
                        {sem.status === 'completed' ? '✓ Completed' : sem.status === 'active' ? '★ Active Cohort' : 'Upcoming'}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-serif font-bold text-sm text-charcoal dark:text-cream leading-snug">
                        {sem.academic_focus}
                      </h4>
                      <p className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-1">
                        {sem.events_count || 0} co-curricular activities recorded
                      </p>
                    </div>

                    <div className="pt-2 border-t editorial-rule flex items-center justify-between text-[10px] font-mono text-olive dark:text-sage font-bold">
                      <span>{isSelected ? 'Viewing Timeline' : 'Click to Filter'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Scholar Identity & Technical Bio */}
          <div className="p-8 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 flex flex-col md:flex-row items-start justify-between gap-6">
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-editorial text-olive dark:text-sage font-bold">
                <Compass className="w-3.5 h-3.5" />
                <span>Verified Scholar Bio &amp; Technical Specialization</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream">
                {user?.full_name} ({user?.usn || '4JN23CS001'})
              </h3>
              <p className="font-sans text-xs text-charcoal-muted dark:text-cream-muted leading-relaxed max-w-3xl">
                {user?.bio || 'Computer Science and Engineering scholar at JNNCE. Engaged in co-curricular hackathons, technical workshops, and COSMOS forum initiatives.'}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-charcoal-subtle dark:text-cream-subtle pt-2">
                <span>Semester {user?.semester || 6} • Section {user?.section || 'A'}</span>
                <span>•</span>
                <span>{user?.email}</span>
                {user?.phone && (
                  <>
                    <span>•</span>
                    <span>{user?.phone}</span>
                  </>
                )}
              </div>
            </div>

            <button
              onClick={() => {
                setProfilePhone(user?.phone || '');
                setProfileBio(user?.bio || '');
                setShowProfileModal(true);
              }}
              className="btn-editorial-solid text-xs py-2 px-4 flex items-center gap-1.5 shrink-0"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Update Bio &amp; Contact</span>
            </button>
          </div>

          {/* 4. COSMOBIT Periodical Articles Published by this Scholar */}
          <div className="space-y-6">
            <div className="border-b editorial-rule pb-3">
              <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Scholar Periodical Publications</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                Published Articles in COSMOBIT Magazine
              </h3>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                Technical research essays, student capstones, and creative essays featured in published editions of COSMOBIT.
              </p>
            </div>

            {(!journeyData?.articles || journeyData.articles.length === 0) ? (
              <div className="p-8 border border-dashed editorial-rule text-center space-y-2 bg-canvas-subtle/40 dark:bg-obsidian-subtle/40">
                <BookOpen className="w-6 h-6 text-olive dark:text-sage mx-auto" />
                <h4 className="font-serif font-bold text-base text-charcoal dark:text-cream">
                  No Magazine Articles Credited Yet
                </h4>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle max-w-md mx-auto">
                  Submit technical papers, AI workshop experiences, or creative engineering essays to the COSMOBIT editorial board to have your scholarship archived in the periodical.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {journeyData.articles.map((art: any) => (
                  <div
                    key={art.id}
                    className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-olive dark:text-sage font-bold uppercase tracking-wider">
                          COSMOBIT Vol. {art.volume} Iss. {art.issue_number}
                        </span>
                        <span className="text-charcoal-subtle dark:text-cream-subtle">
                          {art.category}
                        </span>
                      </div>

                      <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream leading-snug">
                        {art.title}
                      </h4>

                      <p className="font-sans text-xs text-charcoal-muted dark:text-cream-muted line-clamp-3 leading-relaxed">
                        {art.excerpt}
                      </p>
                    </div>

                    <div className="pt-3 border-t editorial-rule flex items-center justify-between gap-3">
                      <Link
                        to={`/magazines/${art.issue_id || 'issue-5'}`}
                        className="btn-editorial-solid text-[10px] py-1.5 px-3 flex items-center gap-1.5 flex-1 justify-center"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Read in Magazine</span>
                      </Link>
                      {art.magazine_gdrive_url && (
                        <a
                          href={art.magazine_gdrive_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-editorial-outline text-[10px] py-1.5 px-2 flex items-center gap-1"
                          title="Open Original on Google Drive"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Departmental Honors & Notable Achievements */}
          {journeyData?.achievements && journeyData.achievements.length > 0 && (
            <div className="space-y-4">
              <div className="border-b editorial-rule pb-3">
                <div className="flex items-center gap-2 text-[10px] font-mono text-olive dark:text-sage font-bold uppercase tracking-editorial">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Public Recognition Wall</span>
                </div>
                <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
                  Departmental Honors &amp; Certifications
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {journeyData.achievements.map((ach: any) => (
                  <div
                    key={ach.id}
                    className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 flex items-start gap-4"
                  >
                    <div className="p-2.5 bg-olive/10 dark:bg-sage/10 text-olive dark:text-sage shrink-0 border border-olive/30">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-olive dark:text-sage font-bold">
                        {ach.category} • {ach.academic_year}
                      </span>
                      <h4 className="font-serif font-bold text-base text-charcoal dark:text-cream">
                        {ach.title}
                      </h4>
                      <p className="text-xs font-sans text-charcoal-muted dark:text-cream-muted mt-1 leading-relaxed">
                        {ach.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Co-Curricular Activity & Milestone Stream */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b editorial-rule pb-3">
              <div>
                <h3 className="font-serif font-bold text-2xl text-charcoal dark:text-cream">
                  Co-Curricular Event Participation &amp; Attendance
                </h3>
                <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
                  Chronological record of events registered, attended, and verified by COSMOS faculty coordinators.
                </p>
              </div>

              {selectedJourneySem !== 'all' && (
                <span className="text-xs font-mono font-bold text-olive dark:text-sage">
                  Filtered by Semester {selectedJourneySem}
                </span>
              )}
            </div>

            {registrations.filter((r) => selectedJourneySem === 'all' || Number(r.semester) === selectedJourneySem).length === 0 ? (
              <div className="p-8 border border-dashed editorial-rule text-center text-xs font-mono text-charcoal-subtle dark:text-cream-subtle bg-canvas-subtle/30">
                No events recorded for this semester filter. Use 1-Click Registration in "My Event Passes" to enroll in upcoming hackathons and symposiums.
              </div>
            ) : (
              <div className="border border-charcoal/15 dark:border-cream/15 overflow-x-auto bg-canvas-subtle dark:bg-obsidian-subtle">
                <table className="w-full text-left text-xs font-mono text-charcoal dark:text-cream">
                  <thead className="bg-canvas dark:bg-obsidian border-b editorial-rule text-[10px] uppercase font-bold text-charcoal-subtle dark:text-cream-subtle">
                    <tr>
                      <th className="p-4">Event Title</th>
                      <th className="p-4">Semester</th>
                      <th className="p-4">Date &amp; Venue</th>
                      <th className="p-4">Faculty Attendance</th>
                      <th className="p-4">Registration Ref</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y editorial-rule">
                    {registrations
                      .filter((r) => selectedJourneySem === 'all' || Number(r.semester) === selectedJourneySem)
                      .map((reg) => (
                        <tr key={reg.id} className="hover:bg-charcoal/5 dark:hover:bg-cream/5">
                          <td className="p-4">
                            <span className="font-serif font-bold text-sm block">{reg.event_title || 'COSMOS Event'}</span>
                            <span className="text-[10px] text-olive dark:text-sage uppercase font-bold">{reg.event_category}</span>
                          </td>
                          <td className="p-4 font-bold">Sem {reg.semester}</td>
                          <td className="p-4 text-charcoal-subtle dark:text-cream-subtle">
                            <div>{reg.event_date ? new Date(reg.event_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</div>
                            <div className="text-[10px]">{reg.event_venue || 'CSE Dept'}</div>
                          </td>
                          <td className="p-4">
                            {reg.attended === 1 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Verified Attended</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase bg-canvas dark:bg-obsidian text-charcoal/60 dark:text-cream/60 border border-charcoal/15">
                                <Clock className="w-3 h-3" />
                                <span>Registered</span>
                              </span>
                            )}
                          </td>
                          <td className="p-4 font-mono font-bold text-charcoal dark:text-cream">
                            {reg.registration_ref}
                          </td>
                          <td className="p-4 text-right">
                            <button
                              onClick={() => setActiveTab('passes')}
                              className="px-2.5 py-1 text-[10px] uppercase border border-charcoal/20 hover:bg-charcoal/10 transition"
                            >
                              View Pass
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
                          {reg.status === 'pending_payment' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase font-mono px-2 py-0.5 bg-amber-500/10 border border-amber-500/30">
                              <Clock className="w-3 h-3 animate-spin" />
                              <span>Payment / UTR Pending</span>
                            </span>
                          ) : reg.attended ? (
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
                        {reg.status === 'pending_payment' && (
                          <button
                            type="button"
                            onClick={() => {
                              const match = upcomingEvents.find((e) => e.id === reg.event_id) || ({
                                id: reg.event_id,
                                title: reg.event_title,
                                is_paid: 1,
                                fee_amount: 5000,
                              } as any);
                              setSelectedEventForPayment(match);
                            }}
                            className="btn-editorial-solid text-xs py-1.5 px-3 flex items-center gap-1.5"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Submit 12-Digit UTR</span>
                          </button>
                        )}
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

              {/* Optional Entry Fee / UPI Payment Configuration */}
              <div className="p-4 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-charcoal dark:text-cream">
                  <input
                    type="checkbox"
                    checked={propIsPaid}
                    onChange={(e) => setPropIsPaid(e.target.checked)}
                    className="rounded-none border-charcoal/30 text-olive dark:text-sage focus:ring-0"
                  />
                  <span>Require Optional Entry Fee (Paid Event)</span>
                </label>

                {propIsPaid && (
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">
                          Fee (₹ INR) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={propFeeRupees}
                          onChange={(e) => setPropFeeRupees(Number(e.target.value))}
                          className="input-editorial text-xs w-full py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">
                          Your UPI ID (VPA) *
                        </label>
                        <input
                          type="text"
                          required
                          value={propUpiId}
                          onChange={(e) => setPropUpiId(e.target.value.trim())}
                          placeholder="e.g. name@okaxis"
                          className="input-editorial text-xs w-full py-1.5"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-mono text-charcoal-subtle dark:text-cream-subtle mb-1">
                        Coordinator Beneficiary Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={propUpiName}
                        onChange={(e) => setPropUpiName(e.target.value)}
                        placeholder="Your full name as registered on UPI"
                        className="input-editorial text-xs w-full py-1.5"
                      />
                    </div>
                  </div>
                )}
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

      {/* Tab 5: Events Organised (For Delegated Student Coordinators) */}
      {activeTab === 'events-organised' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="p-5 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage space-y-1">
            <div className="flex items-center gap-2 text-olive dark:text-sage font-bold font-mono text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Student Event Coordinator Workbench</span>
            </div>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono leading-relaxed">
              When COSMOS Faculty Coordinators or the HOD assign you as a Student Event Coordinator by mentioning your USN (<strong>{user?.usn}</strong>), you gain operational authority to manage participant details, generate AI promotional copy, record spot attendance, auto-issue digital certificates, and digitally file post-event reports.
            </p>
          </div>

          {delegatedEvents.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-charcoal/20 dark:border-cream/20 bg-canvas-subtle dark:bg-obsidian-subtle space-y-3">
              <Users className="w-8 h-8 text-charcoal/40 dark:text-cream/40 mx-auto" />
              <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                No Coordinated Events Currently Assigned
              </h4>
              <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle max-w-md mx-auto">
                You are registered as scholar <strong>{user?.full_name}</strong> (USN: <strong>{user?.usn}</strong>).
                To coordinate an event, contact your COSMOS Faculty Coordinator or propose an event in the &quot;Propose Event&quot; tab.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Event Selector & Quick Action Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <span className="text-xs font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle font-bold">
                    Select Event:
                  </span>
                  <select
                    value={selectedDelegatedEventId}
                    onChange={(e) => setSelectedDelegatedEventId(e.target.value)}
                    className="input-editorial text-xs py-1.5 px-3 min-w-[280px] font-bold"
                  >
                    {delegatedEvents.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.title} ({evt.category || evt.event_type})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Operations Toolbar */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPromoSuggestions(null);
                      setShowPromoModal(true);
                    }}
                    className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-olive dark:text-sage" />
                    <span>AI Promo Generator</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenReportEditor}
                    className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-olive dark:text-sage" />
                    <span>Post-Event Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGlimpseStudio(true)}
                    className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5 border-olive dark:border-sage text-olive dark:text-sage font-bold"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Glimpse Studio</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      loadDelegatedPayments(selectedDelegatedEventId);
                      setShowPaymentsModal(true);
                    }}
                    className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-olive dark:text-sage" />
                    <span>UPI Payments & UTR</span>
                    {delegatedPaymentMetrics && delegatedPaymentMetrics.under_review > 0 && (
                      <span className="px-1.5 py-0.2 bg-red-600 text-white text-[9px] font-bold">
                        {delegatedPaymentMetrics.under_review}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoIssueCertificates}
                    disabled={autoIssuingCerts}
                    className="btn-editorial-solid text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{autoIssuingCerts ? 'Issuing...' : 'Auto-Issue Certificates'}</span>
                  </button>
                </div>
              </div>

              {/* Event Summary Details */}
              {(() => {
                const currentEvt = delegatedEvents.find((e) => e.id === selectedDelegatedEventId);
                if (!currentEvt) return null;
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 p-6">
                    <div className="space-y-3">
                      <div>
                        <span className="text-[10px] font-mono uppercase bg-olive/10 text-olive dark:text-sage px-2 py-0.5 font-bold">
                          {currentEvt.category} • {currentEvt.event_type || 'Symposium'} • {currentEvt.event_mode || 'Offline'}
                        </span>
                        <h4 className="font-serif font-bold text-xl text-charcoal dark:text-cream mt-1">
                          {currentEvt.title}
                        </h4>
                      </div>
                      <div className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle space-y-1">
                        <div><strong>Venue:</strong> {currentEvt.venue || 'To Be Announced'}</div>
                        <div><strong>Date & Time:</strong> {new Date(currentEvt.start_time).toLocaleString()}</div>
                        <div><strong>Reminders:</strong> {currentEvt.reminder_timing || '24h and 2h before start'}</div>
                        <div><strong>Prizes & Rewards:</strong> {currentEvt.prizes_rewards || 'Participation Badges & Credentials'}</div>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs font-mono">
                      <div>
                        <span className="font-bold text-charcoal dark:text-cream block">Participant Details (Public):</span>
                        <p className="text-charcoal-muted dark:text-cream-muted mt-0.5 line-clamp-3">
                          {currentEvt.participant_details || currentEvt.description}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-charcoal dark:text-cream block">Documentation Format (Internal Protocol):</span>
                        <p className="text-charcoal-muted dark:text-cream-muted mt-0.5 line-clamp-3 italic">
                          {currentEvt.documentation_format || 'Standard COSMOS forum documentation format.'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Spot Attendance Checklist */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b editorial-rule pb-3">
                  <div>
                    <h4 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                      Attendee Check-In & Spot Attendance Desk
                    </h4>
                    <span className="text-xs font-mono text-olive dark:text-sage font-bold">
                      Verified Present: {delegatedAttendance.filter((a) => a.attended).length} / {delegatedAttendance.length} Registered
                    </span>
                  </div>

                  <input
                    type="text"
                    value={attendanceFilter}
                    onChange={(e) => setAttendanceFilter(e.target.value)}
                    placeholder="Search attendee by USN or Name..."
                    className="input-editorial text-xs py-1.5 px-3 min-w-[240px]"
                  />
                </div>

                {delegatedAttendance.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-charcoal/20 dark:border-cream/20">
                    <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                      No registered attendees yet for this event.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-charcoal/10 dark:border-cream/10 bg-canvas dark:bg-obsidian">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b editorial-rule uppercase tracking-wider text-[10px] text-charcoal-subtle dark:text-cream-subtle font-bold">
                        <tr>
                          <th className="p-3">USN</th>
                          <th className="p-3">Scholar Name</th>
                          <th className="p-3">Sem & Sec</th>
                          <th className="p-3">Attendance Verification</th>
                          <th className="p-3 text-right">Check-In Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-charcoal/5 dark:divide-cream/5 text-[11px]">
                        {delegatedAttendance
                          .filter((att) =>
                            !attendanceFilter.trim() ||
                            att.usn?.toLowerCase().includes(attendanceFilter.toLowerCase()) ||
                            att.full_name?.toLowerCase().includes(attendanceFilter.toLowerCase()) ||
                            att.student_name?.toLowerCase().includes(attendanceFilter.toLowerCase())
                          )
                          .map((att) => (
                            <tr key={att.id} className="hover:bg-olive/5 dark:hover:bg-sage/5 transition">
                              <td className="p-3 font-bold text-olive dark:text-sage">{att.usn || 'N/A'}</td>
                              <td className="p-3 font-sans font-medium text-charcoal dark:text-cream">{att.student_name || att.full_name}</td>
                              <td className="p-3">{att.semester ? `Sem ${att.semester} - ${att.section || ''}` : 'N/A'}</td>
                              <td className="p-3">
                                {att.attended ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-950/20 px-2 py-0.5 border border-emerald-500/30">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Verified Present</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle uppercase">
                                    Pending Check-in
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDelegatedAttendanceToggle(att.id, !!att.attended)}
                                  className={`text-[10px] font-mono px-3 py-1 border transition ${
                                    att.attended
                                      ? 'border-red-600/30 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                                      : 'border-olive dark:border-sage text-olive dark:text-sage hover:bg-olive/10 font-bold'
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
      {/* MODAL 1: SCHOLAR PROFILE EDIT */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                Edit Scholar Profile Details
              </h3>
              <button onClick={() => setShowProfileModal(false)} className="text-charcoal/50 hover:text-charcoal">✕</button>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">University Seat Number (USN)</label>
                <div className="p-2.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono font-bold text-olive dark:text-sage">
                  {user?.usn || 'N/A'} (Fixed Roster Record)
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Institutional Email</label>
                <div className="p-2.5 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono text-charcoal/60 dark:text-cream/60">
                  {user?.email}
                </div>
                <span className="text-[10px] font-mono text-charcoal/50 dark:text-cream/50 mt-0.5 block">
                  To change your verified email address, please contact your COSMOS Faculty Coordinator.
                </span>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Phone Number</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="e.g. 9845011001"
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-charcoal mb-1 font-bold">Brief Bio & Technical Passions</label>
                <textarea
                  rows={3}
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  placeholder="Systems programming, machine learning, competitive coding..."
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-3 py-1.5 text-xs font-mono uppercase border border-charcoal/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="btn-editorial-solid text-xs py-1.5 px-4"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: AI PROMOTIONAL TEXT GENERATOR */}
      {showPromoModal && (
        <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-olive dark:text-sage" />
                <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                  AI Promotional Broadcast Synthesizer
                </h3>
              </div>
              <button onClick={() => setShowPromoModal(false)} className="text-charcoal/50 hover:text-charcoal">✕</button>
            </div>

            <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle leading-relaxed">
              Generate compelling multi-channel event announcement copy instantly. Tailored for social media, formal department notices, and student WhatsApp broadcast groups.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono uppercase text-charcoal mb-1 font-bold">
                  Additional Tone or Focus Instruction (Optional)
                </label>
                <input
                  type="text"
                  value={promoPrompt}
                  onChange={(e) => setPromoPrompt(e.target.value)}
                  placeholder="e.g., Emphasize cash prizes, hands-on lab seats, and open registration deadline..."
                  className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono"
                />
              </div>

              <button
                type="button"
                onClick={handleGeneratePromo}
                disabled={generatingPromo}
                className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-2 w-full justify-center"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{generatingPromo ? 'Synthesizing Announcement Copy...' : 'Generate AI Broadcast Variants'}</span>
              </button>
            </div>

            {promoSuggestions && (
              <div className="space-y-4 pt-4 border-t border-charcoal/10 dark:border-cream/10">
                <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-olive dark:text-sage">
                      Style A: Catchy Social Announcement
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(promoSuggestions.catchy_social);
                        alert('Copied Catchy Social announcement to clipboard!');
                      }}
                      className="text-xs font-mono text-charcoal/70 hover:text-charcoal flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="text-xs font-mono text-charcoal dark:text-cream whitespace-pre-wrap leading-relaxed">
                    {promoSuggestions.catchy_social}
                  </pre>
                </div>

                <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-olive dark:text-sage">
                      Style B: Official Department Circular
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(promoSuggestions.official_circular);
                        alert('Copied Official Circular to clipboard!');
                      }}
                      className="text-xs font-mono text-charcoal/70 hover:text-charcoal flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="text-xs font-mono text-charcoal dark:text-cream whitespace-pre-wrap leading-relaxed">
                    {promoSuggestions.official_circular}
                  </pre>
                </div>

                <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-olive dark:text-sage">
                      Style C: WhatsApp Student Broadcast
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(promoSuggestions.whatsapp_broadcast);
                        alert('Copied WhatsApp Broadcast to clipboard!');
                      }}
                      className="text-xs font-mono text-charcoal/70 hover:text-charcoal flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="text-xs font-mono text-charcoal dark:text-cream whitespace-pre-wrap leading-relaxed">
                    {promoSuggestions.whatsapp_broadcast}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: POST-EVENT REPORT EDITOR */}
      {showReportModal && (
        <div className="fixed inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <div>
                <h3 className="font-serif font-bold text-lg text-charcoal dark:text-cream">
                  Post-Event Report Preparation & Filing
                </h3>
                <span className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                  Official template provided by COSMOS Faculty Coordinator
                </span>
              </div>
              <button onClick={() => setShowReportModal(false)} className="text-charcoal/50 hover:text-charcoal">✕</button>
            </div>

            {loadingTemplate ? (
              <div className="py-12 text-center font-mono text-xs text-charcoal-subtle">Loading coordinator template...</div>
            ) : (
              <form onSubmit={handleSubmitPostReport} className="space-y-4">
                <div className="p-3 bg-olive/10 border border-olive/20 text-xs font-mono text-charcoal dark:text-cream leading-relaxed">
                  Review the auto-prepared report below. You may edit any paragraph, attendee insights, or photographic remarks before digitally filing the document. Submitting will immediately notify the faculty coordinator.
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">
                    Official Post-Event Documentation
                  </label>
                  <textarea
                    rows={12}
                    required
                    value={reportContent}
                    onChange={(e) => setReportContent(e.target.value)}
                    className="w-full p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/20 text-xs font-mono leading-relaxed"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="px-4 py-2 text-xs font-mono uppercase border border-charcoal/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="btn-editorial-solid text-xs py-2 px-6 flex items-center gap-2"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{submittingReport ? 'Digitally Filing Report...' : 'File Report & Notify Faculty Coordinator'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: DELEGATED EVENT PAYMENTS & UTR RECONCILIATION */}
      {showPaymentsModal && (
        <div className="fixed inset-0 bg-charcoal/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-4xl w-full p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto text-left">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-olive dark:text-sage" />
                <h3 className="font-serif font-bold text-xl text-charcoal dark:text-cream">
                  UPI Payments & 12-Digit UTR Reconciliation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentsModal(false)}
                className="text-xs font-mono px-2 py-1 hover:bg-charcoal/10 dark:hover:bg-cream/10 text-charcoal dark:text-cream"
              >
                ✕ Close
              </button>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10">
                <span className="text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle block">Collected</span>
                <span className="font-serif text-xl font-bold text-olive dark:text-sage">
                  ₹{delegatedPaymentMetrics ? (delegatedPaymentMetrics.total_collected_paise / 100).toFixed(2) : '0.00'}
                </span>
              </div>
              <div className="p-3 bg-amber-500/10 border border-amber-500/20">
                <span className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400 block">Under Review</span>
                <span className="font-serif text-xl font-bold text-amber-700 dark:text-amber-400">
                  {delegatedPaymentMetrics?.under_review || 0}
                </span>
              </div>
              <div className="p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10">
                <span className="text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle block">Confirmed</span>
                <span className="font-serif text-xl font-bold text-charcoal dark:text-cream">
                  {delegatedPaymentMetrics?.confirmed || 0}
                </span>
              </div>
              <div className="p-3 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10">
                <span className="text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle block">Rejected</span>
                <span className="font-serif text-xl font-bold text-red-600 dark:text-red-400">
                  {delegatedPaymentMetrics?.rejected || 0}
                </span>
              </div>
            </div>

            {/* Filter */}
            <div className="flex items-center gap-2 border-b editorial-rule pb-2 text-xs font-mono">
              <span className="text-charcoal-subtle dark:text-cream-subtle uppercase text-[10px]">Filter:</span>
              {['all', 'UNDER_REVIEW', 'CONFIRMED', 'PENDING', 'REJECTED'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setDelegatedPaymentFilter(f);
                    loadDelegatedPayments(selectedDelegatedEventId, f);
                  }}
                  className={`px-2.5 py-0.5 text-xs uppercase ${
                    delegatedPaymentFilter === f
                      ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian font-bold'
                      : 'bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream'
                  }`}
                >
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>

            {/* Table */}
            {delegatedPayments.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-charcoal/20 font-mono text-xs text-charcoal-subtle dark:text-cream-subtle">
                No payment records found matching this status filter.
              </div>
            ) : (
              <div className="overflow-x-auto border border-charcoal/15 dark:border-cream/15">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-canvas-subtle dark:bg-obsidian-subtle border-b border-charcoal/15 dark:border-cream/15 text-[10px] uppercase text-charcoal-subtle dark:text-cream-subtle">
                    <tr>
                      <th className="p-2.5">Student / USN</th>
                      <th className="p-2.5">Amount</th>
                      <th className="p-2.5">12-Digit UTR</th>
                      <th className="p-2.5">Proof</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal/10 dark:divide-cream/10">
                    {delegatedPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-canvas-subtle dark:hover:bg-obsidian-subtle">
                        <td className="p-2.5">
                          <div className="font-bold text-charcoal dark:text-cream">{p.student_name}</div>
                          <div className="text-[10px] text-charcoal-subtle dark:text-cream-subtle">{p.usn}</div>
                        </td>
                        <td className="p-2.5 font-bold text-charcoal dark:text-cream">₹{(p.amount / 100).toFixed(2)}</td>
                        <td className="p-2.5">
                          <span className="bg-canvas dark:bg-obsidian px-1.5 py-0.5 border border-charcoal/10 dark:border-cream/10 font-bold text-charcoal dark:text-cream">
                            {p.transaction_ref || 'Awaiting'}
                          </span>
                        </td>
                        <td className="p-2.5">
                          {p.proof_doc_id ? (
                            <button
                              type="button"
                              onClick={() => setDelegatedProofPreviewDocId(p.proof_doc_id || null)}
                              className="text-olive dark:text-sage underline hover:opacity-80 flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View Receipt</span>
                            </button>
                          ) : (
                            <span className="text-charcoal-subtle dark:text-cream-subtle italic">None</span>
                          )}
                        </td>
                        <td className="p-2.5">
                          <span className={`px-1.5 py-0.5 text-[9px] uppercase font-bold ${
                            p.payment_status === 'CONFIRMED'
                              ? 'bg-olive text-canvas dark:bg-sage dark:text-obsidian'
                              : p.payment_status === 'UNDER_REVIEW'
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
                              : 'bg-charcoal/10 dark:bg-cream/10 text-charcoal dark:text-cream'
                          }`}>
                            {p.payment_status}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          {p.payment_status === 'UNDER_REVIEW' || p.payment_status === 'PENDING' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelegatedVerifyPayment(p.id, 'CONFIRM')}
                                className="px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian text-[10px] font-bold"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelegatedVerifyPayment(p.id, 'REJECT', 'UTR reference could not be verified.')}
                                className="px-2 py-0.5 border border-red-500/30 text-red-600 dark:text-red-400 text-[10px] font-bold"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] text-charcoal-subtle dark:text-cream-subtle font-mono">Reconciled</span>
                          )}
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

      {/* Delegated Proof Preview Modal */}
      {delegatedProofPreviewDocId && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn"
          onClick={() => setDelegatedProofPreviewDocId(null)}
        >
          <div className="max-w-xl w-full bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b editorial-rule pb-2">
              <span className="font-serif font-bold text-sm text-charcoal dark:text-cream">Receipt Screenshot Proof</span>
              <button onClick={() => setDelegatedProofPreviewDocId(null)} className="text-charcoal dark:text-cream">✕ Close</button>
            </div>
            <div className="flex items-center justify-center bg-black/30 p-2 max-h-[60vh] overflow-auto">
              <img src={api.getDocumentFileUrl(delegatedProofPreviewDocId)} alt="Proof Screenshot" className="max-w-full max-h-[55vh] object-contain" />
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: RETROSPECTIVE GLIMPSE & PHOTO STUDIO */}
      {showGlimpseStudio && (() => {
        const currentEvt = delegatedEvents.find((e) => e.id === selectedDelegatedEventId);
        if (!currentEvt) return null;
        return (
          <EventGlimpseStudioModal
            event={currentEvt}
            isOpen={showGlimpseStudio}
            onClose={() => setShowGlimpseStudio(false)}
            onSuccess={async () => {
              await loadStudentData();
            }}
          />
        );
      })()}

      {/* MODAL 5: SUBMIT UTR FOR REGISTERED PASS */}
      <RegisterModal
        event={selectedEventForPayment}
        isOpen={!!selectedEventForPayment}
        onClose={() => setSelectedEventForPayment(null)}
        onSuccess={() => loadStudentData()}
      />
    </div>
  );
};
