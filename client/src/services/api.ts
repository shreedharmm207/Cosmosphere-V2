import {
  User,
  MagazineIssue,
  Article,
  CosmosEvent,
  EventRegistration,
  AuditLog,
  AdminStats,
  Badge,
  Certificate,
  Achievement,
  NotificationItem,
  EventCoordinator,
  ParticipationReport,
  EventPayment,
  PaymentMetrics,
  EventGalleryItem,
} from '../types';

const API_BASE = '/api/v1';

class ApiService {
  private getToken(): string | null {
    return localStorage.getItem('cosmo_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || data.message || 'Request failed');
    }

    return data as T;
  }

  // AUTH
  async login(payload: { email: string; password: string }) {
    return this.request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async register(payload: any) {
    return this.request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMe() {
    return this.request<{ user: User | null }>('/auth/me');
  }

  async devLogin(role: string) {
    return this.request<{ user: User; token: string }>('/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  }

  // STUDENT ONBOARDING & AUTH EXTENSIONS
  async studentFirstLoginRequestOtp(payload: { usn: string; email: string; phone?: string }) {
    return this.request<{ message: string; usn: string; email: string; student_name: string; demo_otp?: string }>(
      '/auth/student-first-login/request-otp',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async studentFirstLoginComplete(payload: {
    usn: string;
    email: string;
    otp: string;
    password: string;
    bio?: string;
  }) {
    return this.request<{ message: string; user: User; token: string }>(
      '/auth/student-first-login/complete',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async forgotPasswordRequestOtp(payload: { identifier: string }) {
    return this.request<{ message: string; email: string; demo_otp?: string }>(
      '/auth/forgot-password/request-otp',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async forgotPasswordVerifyReset(payload: {
    identifier: string;
    otp: string;
    new_password: string;
  }) {
    return this.request<{ message: string; user: User; token: string }>(
      '/auth/forgot-password/verify-reset',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async forgotEmailLookup(payload: { usn: string }) {
    return this.request<{ message: string; usn: string; full_name: string; masked_email: string; has_completed_first_login: boolean }>(
      '/auth/forgot-email/lookup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async updateProfile(payload: { phone?: string; bio?: string; avatar_url?: string }) {
    return this.request<{ message: string; user: User }>(
      '/auth/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  }

  // ISSUES (With Zero-Cost Static Read-Through Fallback)
  async getIssues() {
    try {
      return await this.request<{ issues: MagazineIssue[] }>('/issues');
    } catch (err) {
      console.warn('API /issues failed or quota exhausted; activating static read-through fallback:', err);
      try {
        const fallbackRes = await fetch('/data/magazine-archive-fallback.json');
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          return { issues: (fallbackData.issues || fallbackData) as MagazineIssue[] };
        }
      } catch (fallbackErr) {
        console.error('Static read-through fallback fetch failed:', fallbackErr);
      }
      throw err;
    }
  }

  async getIssueById(id: string) {
    try {
      return await this.request<{ issue: MagazineIssue; articles: Article[] }>(`/issues/${id}`);
    } catch (err) {
      console.warn(`API /issues/${id} failed or quota exhausted; activating static read-through fallback:`, err);
      try {
        const fallbackRes = await fetch('/data/magazine-archive-fallback.json');
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          const issues: MagazineIssue[] = fallbackData.issues || [];
          const found = issues.find((i) => i.id === id || String(i.volume) === id);
          if (found) {
            const articles: Article[] = (fallbackData.articles || []).filter((a: any) => a.issue_id === found.id);
            return { issue: found, articles };
          }
        }
      } catch (fallbackErr) {
        console.error('Static read-through fallback fetch failed:', fallbackErr);
      }
      throw err;
    }
  }

  async createIssue(payload: Partial<MagazineIssue>) {
    return this.request<{ issue: MagazineIssue }>('/issues', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateIssue(id: string, payload: Partial<MagazineIssue>) {
    return this.request<{ issue: MagazineIssue }>(`/issues/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async registerIssueDownload(id: string) {
    return this.request<{ downloadUrl: string; totalDownloads: number }>(`/issues/${id}/download`, {
      method: 'POST',
    });
  }

  // ARTICLES
  async getArticles(params?: { category?: string; tag?: string; search?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'All') query.set('category', params.category);
    if (params?.tag) query.set('tag', params.tag);
    if (params?.search) query.set('search', params.search);
    if (params?.status) query.set('status', params.status);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ articles: Article[] }>(`/articles${qs}`);
  }

  async getArticleBySlug(slug: string) {
    return this.request<{ article: Article; issue?: MagazineIssue | null }>(`/articles/${slug}`);
  }

  async createArticle(payload: Partial<Article>) {
    return this.request<{ article: Article }>('/articles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateArticle(id: string, payload: Partial<Article>) {
    return this.request<{ article: Article }>(`/articles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async updateArticleStatus(id: string, status: string) {
    return this.request<{ message: string }>(`/articles/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // EVENTS
  async getEvents(params?: { category?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'All') query.set('category', params.category);
    if (params?.status) query.set('status', params.status);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ events: CosmosEvent[] }>(`/events${qs}`);
  }

  async getEventBySlug(slug: string) {
    return this.request<{ event: CosmosEvent }>(`/events/${slug}`);
  }

  async createEvent(payload: Partial<CosmosEvent>) {
    return this.request<{ event: CosmosEvent }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateEvent(id: string, payload: Partial<CosmosEvent>) {
    return this.request<{ event: CosmosEvent }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  // REGISTRATIONS & PAYMENTS
  async registerForEvent(eventId: string, payload: any) {
    return this.request<{
      registration: EventRegistration;
      message: string;
      payment?: {
        id: string;
        amount_paise: number;
        amount_in_rupees: string;
        target_upi_id: string;
        coordinator_name: string;
        transaction_note: string;
        upi_uri: string;
        payment_status: string;
        transaction_ref?: string;
      };
    }>(`/registrations/${eventId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async submitPaymentProof(eventId: string, payload: { registration_id: string; transaction_ref: string; proof_image?: string }) {
    return this.request<{
      message: string;
      payment_status: string;
      transaction_ref: string;
      proof_doc_id?: string;
    }>(`/events/${eventId}/payments/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getEventPayments(eventId: string, status?: string) {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ payments: EventPayment[]; metrics: PaymentMetrics }>(`/events/${eventId}/payments${qs}`);
  }

  async verifyPayment(eventId: string, paymentId: string, action: 'CONFIRM' | 'REJECT', rejectionReason?: string) {
    return this.request<{ message: string; payment_status: string }>(`/events/${eventId}/payments/${paymentId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ action, rejection_reason: rejectionReason }),
    });
  }

  getPaymentExportUrl(eventId: string): string {
    return `${API_BASE}/events/${eventId}/payments/export`;
  }

  getDocumentFileUrl(docId: string): string {
    return `${API_BASE}/documents/${docId}/file`;
  }

  async updateEventGallery(
    eventId: string,
    payload: EventGalleryItem[] | { gallery?: EventGalleryItem[]; poster_url?: string; promotional_text?: string; post_event_report?: string }
  ) {
    const body = Array.isArray(payload) ? { gallery: payload } : payload;
    return this.request<{ message: string; gallery?: EventGalleryItem[]; event?: any }>(`/events/${eventId}/gallery`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async broadcastEventNotice(
    eventId: string,
    payload: { title: string; message: string; target_audience?: string }
  ) {
    return this.request<{ message: string }>(`/events/${eventId}/broadcast-notice`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMyRegistrations() {
    return this.request<{ registrations: EventRegistration[] }>('/registrations/my');
  }

  async getEventAttendees(eventId: string) {
    return this.request<{ event: CosmosEvent; attendees: EventRegistration[] }>(`/registrations/event/${eventId}`);
  }

  getExportAttendeesUrl(eventId: string): string {
    return `${API_BASE}/registrations/event/${eventId}/export`;
  }

  async cancelRegistration(id: string) {
    return this.request<{ message: string }>(`/registrations/${id}/cancel`, {
      method: 'PATCH',
    });
  }

  // ADMIN
  async getAdminStats() {
    return this.request<{ stats: AdminStats }>('/admin/stats');
  }

  async getUsers() {
    return this.request<{ users: User[]; availableRoles: any[] }>('/admin/users');
  }

  async assignUserRoles(userId: string, roles: string[]) {
    return this.request<{ message: string; roles: string[] }>(`/admin/users/${userId}/roles`, {
      method: 'POST',
      body: JSON.stringify({ roles }),
    });
  }

  async getAuditLogs(limit = 50) {
    return this.request<{ auditLogs: AuditLog[] }>(`/audit?limit=${limit}`);
  }

  async getSettings() {
    return this.request<{ settings: Array<{ key: string; value: string; description?: string }> }>('/admin/settings');
  }

  async updateSettings(settings: Record<string, string>) {
    return this.request<{ message: string; settings: any[] }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  // CO-CURRICULAR REPORTS
  async getParticipationReport(params?: { academic_year?: string; semester?: string | number; section?: string; category?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.academic_year && params.academic_year !== 'all') query.set('academic_year', params.academic_year);
    if (params?.semester && params.semester !== 'All' && params.semester !== 'all') query.set('semester', String(params.semester));
    if (params?.section && params.section !== 'All' && params.section !== 'all') query.set('section', params.section);
    if (params?.category && params.category !== 'All' && params.category !== 'all') query.set('category', params.category);
    if (params?.search) query.set('search', params.search);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<ParticipationReport>(`/admin/reports/participation${qs}`);
  }

  getParticipationReportExportUrl(params?: { academic_year?: string; semester?: string | number; section?: string; category?: string; search?: string }): string {
    const query = new URLSearchParams({ format: 'csv' });
    if (params?.academic_year && params.academic_year !== 'all') query.set('academic_year', params.academic_year);
    if (params?.semester && params.semester !== 'All' && params.semester !== 'all') query.set('semester', String(params.semester));
    if (params?.section && params.section !== 'All' && params.section !== 'all') query.set('section', params.section);
    if (params?.category && params.category !== 'All' && params.category !== 'all') query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    return `${API_BASE}/admin/reports/participation?${query.toString()}`;
  }

  // EVENT COORDINATORS & DELEGATION
  async getEventCoordinators(eventId: string) {
    return this.request<{ coordinators: EventCoordinator[] }>(`/events/${eventId}/coordinators`);
  }

  async assignEventCoordinator(eventId: string, payload: { user_id?: string; usn_or_email?: string; role?: string }) {
    return this.request<{ message: string; coordinator: any }>(`/events/${eventId}/coordinators`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async addEventCoordinator(eventId: string, userId: string, roleDescription?: string) {
    return this.assignEventCoordinator(eventId, { user_id: userId, role: roleDescription });
  }

  async removeEventCoordinator(eventId: string, userId: string) {
    return this.request<{ message: string }>(`/events/${eventId}/coordinators/${userId}`, {
      method: 'DELETE',
    });
  }

  // EVENT PROPOSALS
  async proposeEvent(payload: Partial<CosmosEvent>) {
    return this.request<{ message: string; event: CosmosEvent }>('/events/propose', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPendingProposals() {
    return this.request<{ proposals: any[] }>('/events/proposals/pending');
  }

  async reviewProposal(eventId: string, decision: 'approved' | 'rejected', reason?: string) {
    return this.request<{ message: string }>(`/events/${eventId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, reason }),
    });
  }

  async approveProposal(eventId: string) {
    return this.reviewProposal(eventId, 'approved');
  }

  async rejectProposal(eventId: string, reason?: string) {
    return this.reviewProposal(eventId, 'rejected', reason);
  }

  // ATTENDANCE & QUICK REGISTRATION
  async markAttendance(registrationId: string, attended: boolean) {
    return this.request<{ message: string; attended: number }>(`/registrations/${registrationId}/attendance`, {
      method: 'PATCH',
      body: JSON.stringify({ attended }),
    });
  }

  async quickRegister(eventId: string) {
    return this.request<{ message: string; registration?: EventRegistration; alreadyRegistered?: boolean }>(`/registrations/${eventId}/quick`, {
      method: 'POST',
    });
  }

  async registerForEventQuick(eventId: string) {
    return this.quickRegister(eventId);
  }

  async getEventRegistrations(eventId: string) {
    return this.getEventAttendees(eventId);
  }

  getAttendanceCsvExportUrl(eventId: string): string {
    return this.getExportAttendeesUrl(eventId);
  }

  getAdminUsers() {
    return this.getUsers();
  }

  // CERTIFICATES
  async getPublicCertificate(ref: string) {
    return this.request<{ verified: boolean; certificate: any }>(`/certificates/public/${ref}`);
  }

  async verifyPublicCertificate(ref: string) {
    return this.getPublicCertificate(ref);
  }

  async getMyCertificates() {
    return this.request<{ certificates: Certificate[] }>('/certificates/my');
  }

  async getEventCertificates(eventId: string) {
    return this.request<{ certificates: Certificate[] }>(`/certificates/event/${eventId}`);
  }

  async issueCertificate(payload: {
    event_id: string;
    recipient_usn: string;
    type?: string;
    certificate_type?: string;
    title?: string;
    recipient_name?: string;
    position_title?: string;
    description?: string;
  }) {
    return this.request<{ message: string; certificate: Certificate }>('/certificates/issue', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        type: payload.type || payload.certificate_type || 'participation',
        title: payload.title || payload.position_title || 'Certificate of Participation',
      }),
    });
  }

  // ACHIEVEMENTS & HIGHLIGHTS
  async getAchievements(params?: { academic_year?: string; category?: string }) {
    const query = new URLSearchParams();
    if (params?.academic_year && params.academic_year !== 'All') query.set('academic_year', params.academic_year);
    if (params?.category && params.category !== 'All') query.set('category', params.category);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ achievements: Achievement[] }>(`/achievements${qs}`);
  }

  async createAchievement(payload: Partial<Achievement>) {
    return this.request<{ message: string; achievement: Achievement }>('/achievements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // HOD & FACULTY MANAGEMENT
  async updateHodProfile(payload: { full_name?: string; phone?: string; bio?: string }) {
    return this.request<{ message: string; user: User }>('/admin/hod-profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getFacultyList() {
    return this.request<{ faculty: any[] }>('/admin/faculty');
  }

  async addFacultyMember(payload: {
    full_name: string;
    email: string;
    role: 'faculty' | 'faculty_coordinator';
    phone?: string;
    department?: string;
    bio?: string;
  }) {
    return this.request<{ message: string; user: any }>('/admin/faculty', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateFacultyRole(userId: string, role: 'faculty' | 'faculty_coordinator') {
    return this.request<{ message: string; userId: string; role: string }>(`/admin/faculty/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  async updateFaculty(userId: string, payload: {
    full_name?: string;
    email?: string;
    phone?: string;
    bio?: string;
    department?: string;
  }) {
    return this.request<{ message: string; faculty: any }>(`/admin/faculty/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async deleteFaculty(userId: string) {
    return this.request<{ message: string }>(`/admin/faculty/${userId}`, {
      method: 'DELETE',
    });
  }

  async createStudent(payload: {
    full_name: string;
    usn: string;
    semester?: number;
    section?: string;
    phone?: string;
    email?: string;
    bio?: string;
  }) {
    return this.request<{ message: string; student: any }>('/admin/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteStudent(userId: string) {
    return this.request<{ message: string }>(`/admin/students/${userId}`, {
      method: 'DELETE',
    });
  }

  // BULK STUDENT MANAGEMENT & SECTION PROMOTION
  async bulkUploadStudents(payload: {
    students: Array<{
      full_name: string;
      usn: string;
      semester: number;
      section: string;
      email?: string;
      phone?: string;
      bio?: string;
    }>;
    overwrite?: boolean;
  }) {
    return this.request<{ message: string; summary: { total: number; inserted: number; updated: number; failed: number }; errors: any[] }>(
      '/admin/students/bulk-upload',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async promoteSection(payload: {
    from_semester: number;
    from_section: string;
    to_semester: number;
    to_section: string;
  }) {
    return this.request<{ message: string; affected_students: number; from: string; to: string }>(
      '/admin/students/promote-section',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async updateStudent(id: string, payload: {
    full_name?: string;
    usn?: string;
    semester?: number;
    section?: string;
    phone?: string;
    bio?: string;
  }) {
    return this.request<{ message: string; student: any }>(`/admin/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async resetStudentEmail(id: string, new_email: string, reason?: string) {
    return this.request<{ message: string; student: any }>(`/admin/students/${id}/reset-email`, {
      method: 'POST',
      body: JSON.stringify({ new_email, reason }),
    });
  }

  async getStorageTelemetry() {
    return this.request<{
      telemetry: {
        total_students: number;
        total_events: number;
        total_registrations: number;
        total_attendance_logs: number;
        attendance_logs_older_than_1_year: number;
        attendance_logs_older_than_2_years: number;
        expired_otps_count: number;
        total_audit_logs: number;
        audit_logs_older_than_2_years: number;
        estimated_database_size_mb: number;
      };
    }>('/admin/maintenance/storage');
  }

  async purgeMaintenanceData(payload: {
    purge_attendance_older_than_months?: number;
    purge_expired_otps?: boolean;
    purge_audit_logs_older_than_months?: number;
    run_vacuum?: boolean;
  }) {
    return this.request<{
      message: string;
      purged: {
        attendance_logs: number;
        expired_otps: number;
        audit_logs: number;
        vacuum_reclaimed: boolean;
        current_db_size_mb: number;
      };
    }>('/admin/maintenance/purge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // FACULTY ABSENCE CHECK & DETAILED EVENT REPORTS
  async getFacultyAttendanceCheck(params: {
    date?: string;
    start_time?: string;
    end_time?: string;
    event_id?: string;
    usn?: string;
    semester?: number | string;
    section?: string;
  }) {
    const query = new URLSearchParams();
    if (params.date) query.set('date', params.date);
    if (params.start_time) query.set('start_time', params.start_time);
    if (params.end_time) query.set('end_time', params.end_time);
    if (params.event_id && params.event_id !== 'all') query.set('event_id', params.event_id);
    if (params.usn) query.set('usn', params.usn);
    if (params.semester && params.semester !== 'all') query.set('semester', String(params.semester));
    if (params.section && params.section !== 'all') query.set('section', params.section);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ total: number; records: any[] }>(`/faculty/attendance-check${qs}`);
  }

  async getFacultyEventReport(eventId: string) {
    return this.request<{
      event: CosmosEvent;
      coordinators: any[];
      registrations: EventRegistration[];
      stats: {
        total_registered: number;
        total_attended: number;
        attendance_rate: number;
        certificates_issued: number;
      };
    }>(`/faculty/events/${eventId}/report`);
  }

  // EVENT COORDINATION & AUTOMATION TOOLS
  async assignCoordinatorByUsn(eventId: string, payload: { usn: string; role?: string }) {
    return this.request<{ message: string; coordinator: any }>(`/events/${eventId}/coordinators-by-usn`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMyCoordinatedEvents() {
    return this.request<{ events: CosmosEvent[] }>('/events/my-coordinated');
  }

  async generatePromoText(payload: {
    title: string;
    category?: string;
    event_type?: string;
    date?: string;
    venue?: string;
    prizes?: string;
    prompt?: string;
  }) {
    return this.request<{
      title: string;
      suggestions: {
        catchy_social: string;
        official_circular: string;
        whatsapp_broadcast: string;
      };
    }>('/events/generate-promo', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPostReportTemplate(eventId: string) {
    return this.request<{
      event_id: string;
      event_title: string;
      template: string;
      is_already_filed: boolean;
      filed_report?: string;
      report_status?: string;
    }>(`/events/${eventId}/post-report-template`);
  }

  async submitPostReport(eventId: string, payload: { post_event_report: string; notify_coordinators?: boolean }) {
    return this.request<{ message: string; event: CosmosEvent }>(`/events/${eventId}/post-report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async autoIssueCertificates(eventId: string) {
    return this.request<{ message: string; event_id: string; issued_count: number; recipients: any[] }>(
      `/events/${eventId}/auto-issue-certificates`,
      {
        method: 'POST',
      }
    );
  }

  // BADGES
  async getMyBadges() {
    return this.request<{ badges: Badge[] }>('/badges/my');
  }

  async getAllBadges() {
    return this.request<{ badges: Badge[] }>('/badges');
  }

  // SCHOLAR JOURNEY (8-Semester Degree Milestones & Co-Curricular Activity)
  async getScholarJourney(userId?: string) {
    const qs = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
    return this.request<{
      student: User;
      stats: {
        current_semester: number;
        current_section: string;
        completion_percentage: number;
        total_events_attended: number;
        total_events_registered: number;
        total_badges: number;
        total_certificates: number;
        total_articles_published: number;
        total_events_organised: number;
        total_achievements: number;
      };
      semesters: Array<{
        semester: number;
        academic_focus: string;
        status: 'completed' | 'active' | 'upcoming';
        is_current: boolean;
        events_count: number;
        events: any[];
      }>;
      registrations: any[];
      badges: Badge[];
      certificates: Certificate[];
      articles: Article[];
      eventsOrganised: any[];
      achievements: Achievement[];
    }>(`/auth/journey${qs}`);
  }

  // FACULTY BULK UPLOAD (.xlsx / .csv)
  async bulkUploadFaculty(faculty: any[]) {
    return this.request<{
      message: string;
      stats: { total_processed: number; newly_added: number; updated: number };
    }>('/admin/faculty/bulk-upload', {
      method: 'POST',
      body: JSON.stringify({ faculty }),
    });
  }

  // MAGAZINE OCR & DRIVE INGESTION
  async extractMagazineArticles(issueId: string) {
    return this.request<{
      message: string;
      stats: { articlesInserted: number; achievementsInserted: number; totalArticlesDetected: number };
    }>(`/issues/${issueId}/extract-articles`, {
      method: 'POST',
    });
  }

  async ingestMagazineFromGDrive(payload: {
    gdrive_url: string;
    volume?: number;
    issue_number?: number;
    title?: string;
    academic_year?: string;
    theme?: string;
    editorial_note?: string;
    extract_articles?: boolean;
  }) {
    return this.request<{
      message: string;
      issue: MagazineIssue;
      extraction?: { articlesInserted: number; achievementsInserted: number; totalArticlesDetected: number };
    }>('/issues/ingest-gdrive', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // NOTIFICATIONS & BROADCASTS
  async getNotifications(category?: string) {
    const query = new URLSearchParams();
    if (category && category !== 'All') query.set('category', category);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ notifications: NotificationItem[] }>(`/notifications${qs}`);
  }

  async broadcastNotification(payload: {
    title: string;
    message: string;
    category: string;
    target_audience?: string;
    event_id?: string | null;
  }) {
    return this.request<{ message: string }>('/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
}

export const api = new ApiService();
