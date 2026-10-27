import { User, MagazineIssue, Article, CosmosEvent, EventRegistration, AuditLog, AdminStats } from '../types';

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
}

export const api = new ApiService();
