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

  // ISSUES
  async getIssues() {
    return this.request<{ issues: MagazineIssue[] }>('/issues');
  }

  async getIssueById(id: string) {
    return this.request<{ issue: MagazineIssue; articles: Article[] }>(`/issues/${id}`);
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

  // REGISTRATIONS
  async registerForEvent(eventId: string, payload: any) {
    return this.request<{ registration: EventRegistration; message: string }>(`/registrations/${eventId}`, {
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

  // BADGES
  async getMyBadges() {
    return this.request<{ badges: Badge[] }>('/badges/my');
  }

  async getAllBadges() {
    return this.request<{ badges: Badge[] }>('/badges');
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
