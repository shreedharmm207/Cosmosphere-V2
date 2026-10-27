export interface User {
  id: string;
  email: string;
  full_name: string;
  usn: string | null;
  department: string;
  roles: string[];
  permissions?: string[];
  semester?: number;
  section?: string;
  phone?: string;
  is_active?: number;
}

export interface MagazineIssue {
  id: string;
  volume: number;
  issue_number: number;
  title: string;
  academic_year: string;
  theme?: string;
  editorial_note?: string;
  cover_image_url: string;
  pdf_url: string;
  pdf_size_bytes: number;
  download_count: number;
  status: 'draft' | 'published' | 'archived';
  published_at?: string;
  created_at: string;
}

export interface Article {
  id: string;
  issue_id?: string | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: 'Technical' | 'Research' | 'Creative' | 'Campus Life' | 'Alumni Spotlight' | 'Editorial';
  tags?: string;
  author_id?: string;
  author_name: string;
  author_role: string;
  cover_image_url?: string;
  read_time_minutes: number;
  views_count: number;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  published_at?: string;
  created_at: string;
}

export interface CosmosEvent {
  id: string;
  title: string;
  slug: string;
  category: 'Workshop' | 'Hackathon' | 'Seminar' | 'Technical Fest' | 'Contest' | 'Guest Lecture';
  description: string;
  banner_url?: string;
  venue: string;
  start_time: string;
  end_time: string;
  registration_deadline: string;
  max_capacity: number;
  current_count: number;
  eligible_branches: string; // JSON array string
  eligible_semesters: string; // JSON array string
  is_registration_open: number;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  seats_remaining?: number;
  is_past_deadline?: boolean;
  is_full?: boolean;
}

export interface EventRegistration {
  id: string;
  event_id: string;
  event_title?: string;
  event_slug?: string;
  venue?: string;
  start_time?: string;
  registration_ref: string;
  student_name: string;
  usn: string;
  email: string;
  department: string;
  semester: number;
  section: string;
  phone: string;
  status: 'confirmed' | 'waitlisted' | 'cancelled' | 'attended';
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string;
  created_at: string;
}

export interface AdminStats {
  issues: { total: number; published: number };
  articles: { total: number; published: number };
  events: { total: number; upcoming: number };
  registrations: { total: number };
  users: { total: number };
}
