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
  bio?: string;
  avatar_url?: string;
  is_first_login_completed?: number;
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
  gdrive_url?: string;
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
  issue_title?: string;
  issue_volume?: number;
  issue_number?: number;
  issue_academic_year?: string;
}

export interface CosmosEvent {
  id: string;
  title: string;
  slug: string;
  category: 'Workshop' | 'Hackathon' | 'Seminar' | 'Technical Fest' | 'Contest' | 'Guest Lecture' | 'Cultural' | 'Sports' | 'Technical';
  description: string;
  banner_url?: string;
  venue: string;
  start_time: string;
  end_time: string;
  registration_deadline: string;
  max_capacity: number;
  current_count: number;
  eligible_branches: string; // JSON array string
  eligible_semesters: string | number[]; // JSON array string or array
  is_registration_open: number;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled' | 'all';
  seats_remaining?: number;
  is_past_deadline?: boolean;
  is_full?: boolean;
  proposed_by?: string;
  proposed_by_name?: string;
  approval_status?: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string;
  event_date?: string;
  registered_count?: number;
  capacity?: number;
  event_type?: string;
  participant_details?: string;
  documentation_format?: string;
  event_mode?: string;
  prizes_rewards?: string;
  reminder_timing?: string;
  poster_url?: string;
  promotional_text?: string;
  report_template?: string;
  post_event_report?: string;
  report_status?: string;
  certificate_template_url?: string;
  auto_issue_certificates?: number;
  is_paid?: number | boolean;
  fee_amount?: number;
  coordinator_upi_id?: string | null;
  coordinator_upi_name?: string | null;
  upi_configured_by?: string | null;
  upi_locked?: number | boolean;
  event_gallery?: string;
}

export interface EventGalleryItem {
  id?: string;
  url: string;
  caption?: string;
  photographer_credit?: string;
  tag?: string;
}

export type PaymentStatus = 'PENDING' | 'UNDER_REVIEW' | 'CONFIRMED' | 'REJECTED';

export interface EventPayment {
  id: string;
  registration_id: string;
  event_id: string;
  user_id?: string;
  amount: number;
  amount_in_rupees?: string;
  target_upi_id: string;
  payment_status: PaymentStatus;
  transaction_ref?: string | null;
  proof_doc_id?: string | null;
  proof_filename?: string | null;
  proof_mime?: string | null;
  rejection_reason?: string | null;
  verified_by?: string | null;
  verified_by_name?: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
  registration_ref?: string;
  student_name?: string;
  usn?: string;
  email?: string;
  phone?: string;
  semester?: number;
  section?: string;
}

export interface PaymentMetrics {
  total_records: number;
  pending: number;
  under_review: number;
  confirmed: number;
  rejected: number;
  total_collected_paise: number;
}

export type EventItem = CosmosEvent;

export interface EventRegistration {
  id: string;
  event_id: string;
  event_title?: string;
  event_slug?: string;
  event_description?: string;
  event_category?: string;
  event_date?: string;
  venue?: string;
  start_time?: string;
  end_time?: string;
  registration_ref: string;
  student_name: string;
  full_name?: string;
  usn: string;
  email: string;
  department: string;
  semester: number;
  section: string;
  phone: string;
  status: 'confirmed' | 'pending_payment' | 'waitlisted' | 'cancelled' | 'attended';
  attended?: number | boolean;
  attended_at?: string | null;
  verified_by?: string;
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

export interface Badge {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  tier?: string;
  earned_at?: string;
  awarded_at?: string;
  event_title?: string;
  event_category?: string;
}

export interface Certificate {
  id: string;
  certificate_ref: string;
  event_id: string;
  user_id?: string;
  recipient_name: string;
  recipient_usn: string;
  type: string;
  certificate_type?: string;
  title?: string;
  position_title?: string;
  description?: string;
  issued_at?: string;
  issue_date?: string;
  issued_by?: string;
  event_title?: string;
  event_category?: string;
  event_date?: string;
}

export interface Achievement {
  id: string;
  title: string;
  category: string;
  description: string;
  student_name?: string;
  recipient_name?: string;
  usn?: string;
  academic_year: string;
  source_magazine_id?: string;
  magazine_issue_id?: string;
  source_event_id?: string;
  image_url?: string;
  magazine_title?: string;
  event_title?: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'general' | 'event' | 'cultural' | 'sports' | 'magazine' | 'Technical' | 'Cultural' | 'Sports' | 'General';
  target_audience?: string;
  event_id?: string;
  event_title?: string;
  event_start?: string;
  event_venue?: string;
  created_at: string;
}

export interface EventCoordinator {
  id: string;
  role: string;
  role_description?: string;
  created_at: string;
  user_id: string;
  full_name: string;
  email: string;
  usn?: string;
  department?: string;
  phone?: string;
}

export interface ParticipationReport {
  summary: {
    total_registrations: number;
    unique_students: number;
    total_attended: number;
    total_events: number;
    overall_attendance_rate: number;
    total_students?: number;
    active_participants?: number;
    total_badges_awarded?: number;
    total_certificates_issued?: number;
    attendance_rate?: number;
  };
  by_semester: Array<{
    semester: number;
    registrations: number;
    attended: number;
    student_count: number;
  }>;
  by_section: Array<{
    section: string;
    registrations: number;
    attended: number;
    student_count: number;
  }>;
  by_category: Array<{
    category: string;
    registrations: number;
    attended: number;
    student_count: number;
  }>;
  student_roster: Array<{
    id?: string;
    usn: string;
    student_name: string;
    full_name?: string;
    department: string;
    semester: number;
    section: string;
    total_registered: number;
    events_registered?: number;
    total_attended: number;
    events_attended?: number;
    certificates_count: number;
    badges_count: number;
  }>;
  attendance_logs?: Array<{
    id: string;
    usn: string;
    student_name: string;
    semester: number;
    section: string;
    event_id: string;
    event_title: string;
    event_category: string;
    event_start: string;
    event_venue?: string;
    attended: number;
    attended_at?: string;
  }>;
  semester_breakdown?: Array<{
    semester: number;
    registrations: number;
    attended: number;
    students: number;
  }>;
  section_breakdown?: Array<{
    section: string;
    registrations: number;
    attended: number;
    students: number;
  }>;
  students?: Array<any>;
}

export interface FacultyMember {
  id: string;
  email: string;
  full_name: string;
  department: string;
  phone?: string;
  bio?: string;
  roles: string[];
}

export interface AttendanceCheckRecord {
  id: string;
  registration_ref: string;
  student_name: string;
  usn: string;
  email: string;
  department: string;
  semester: number;
  section: string;
  status: string;
  attended: number;
  attended_at: string | null;
  event_id: string;
  event_title: string;
  category: string;
  event_type?: string;
  venue: string;
  start_time: string;
  end_time: string;
}

export interface EventReportDetails {
  event: CosmosEvent;
  coordinators: EventCoordinator[];
  registrations: EventRegistration[];
  stats: {
    total_registered: number;
    total_attended: number;
    attendance_rate: number;
    certificates_issued: number;
  };
}
