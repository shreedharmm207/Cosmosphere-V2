import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { getDb } from './connection.js';
import { runMigrations } from './migrate.js';

export function seedDatabase(db?: DatabaseSync): void {
  const targetDb = db || getDb();
  runMigrations(targetDb);

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
    console.warn('⚠️ Seeding skipped: In production, demo accounts and test passwords cannot be automatically seeded. Set ALLOW_PROD_SEED=true to override.');
    return;
  }

  console.log('Seeding COSMOSPHERE initial records...');

  // 1. ROLES & PERMISSIONS
  const roles = [
    {
      id: 'role_super_admin',
      name: 'super_admin',
      description: 'Institutional technical maintainer & super administrator',
      permissions: JSON.stringify([
        'admin:access',
        'users:read',
        'users:write',
        'roles:assign',
        'roles:manage',
        'audit:read',
        'settings:manage',
        'issues:read',
        'issues:write',
        'issues:publish',
        'articles:read',
        'articles:write',
        'articles:publish',
        'events:read',
        'events:write',
        'events:export',
        'registrations:manage'
      ]),
    },
    {
      id: 'role_admin',
      name: 'admin',
      description: 'Departmental Administrator / HOD / Senior Faculty Incharge',
      permissions: JSON.stringify([
        'admin:access',
        'users:read',
        'users:write',
        'audit:read',
        'settings:manage',
        'issues:read',
        'issues:write',
        'issues:publish',
        'articles:read',
        'articles:write',
        'articles:publish',
        'events:read',
        'events:write',
        'events:export',
        'registrations:manage'
      ]),
    },
    {
      id: 'role_faculty_coordinator',
      name: 'faculty_coordinator',
      description: 'COSMOS Faculty Coordinator',
      permissions: JSON.stringify([
        'admin:access',
        'events:read',
        'events:write',
        'events:export',
        'registrations:manage',
        'articles:read',
        'articles:write'
      ]),
    },
    {
      id: 'role_editor',
      name: 'editor',
      description: 'COSMOBIT Student/Faculty Editor-in-Chief & Editorial Board',
      permissions: JSON.stringify([
        'admin:access',
        'issues:read',
        'issues:write',
        'issues:publish',
        'articles:read',
        'articles:write',
        'articles:publish'
      ]),
    },
    {
      id: 'role_student',
      name: 'student',
      description: 'Enrolled JNNCE CSE Student',
      permissions: JSON.stringify([
        'articles:draft',
        'events:register',
        'profile:manage'
      ]),
    },
    {
      id: 'role_guest',
      name: 'guest',
      description: 'External visitor or public reader',
      permissions: JSON.stringify([
        'public:read'
      ]),
    },
  ];

  const insertRoleStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO roles (id, name, description, permissions)
    VALUES (?, ?, ?, ?)
  `);

  for (const role of roles) {
    insertRoleStmt.run(role.id, role.name, role.description, role.permissions);
  }

  // 2. USERS
  const salt = bcrypt.genSaltSync(10);
  const superAdminPass = bcrypt.hashSync('CosmoAdmin2026!', salt);
  const coordPass = bcrypt.hashSync('CosmoCoord2026!', salt);
  const editorPass = bcrypt.hashSync('CosmoEditor2026!', salt);
  const studentPass = bcrypt.hashSync('CosmoStudent2026!', salt);

  const users = [
    {
      id: 'usr_superadmin',
      email: 'superadmin@jnnce.ac.in',
      password_hash: superAdminPass,
      full_name: 'Dr. Nirmala Shivanand (HOD CSE)',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '08182-276707',
      role: 'role_super_admin',
    },
    {
      id: 'usr_coordinator',
      email: 'coordinator.cosmos@jnnce.ac.in',
      password_hash: coordPass,
      full_name: 'Prof. Chethan K. S. (COSMOS Coordinator)',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9844012345',
      role: 'role_faculty_coordinator',
    },
    {
      id: 'usr_editor',
      email: 'editor.cosmobit@jnnce.ac.in',
      password_hash: editorPass,
      full_name: 'Kavya R. Bhat (COSMOBIT Lead Editor)',
      usn: '4JN21CS045',
      department: 'CSE',
      semester: 8,
      section: 'A',
      phone: '9845054321',
      role: 'role_editor',
    },
    {
      id: 'usr_student',
      email: 'student.cse@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Aditya Rao',
      usn: '4JN22CS012',
      department: 'CSE',
      semester: 6,
      section: 'B',
      phone: '9481234567',
      role: 'role_student',
    },
  ];

  const insertUserStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO users (id, email, password_hash, full_name, usn, department, semester, section, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const assignRoleStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO user_roles (user_id, role_id, assigned_by)
    VALUES (?, ?, ?)
  `);

  for (const u of users) {
    insertUserStmt.run(u.id, u.email, u.password_hash, u.full_name, u.usn, u.department, u.semester, u.section, u.phone);
    assignRoleStmt.run(u.id, u.role, 'usr_superadmin');
  }

  // 3. MAGAZINE ISSUES (COSMOBIT)
  const issues = [
    {
      id: 'iss_vol12_iss1',
      volume: 12,
      issue_number: 1,
      title: 'Cosmic Horizons: Frontiers of Agentic AI & Quantum Systems',
      academic_year: '2025-2026',
      theme: 'Emergent Machine Cognition, Neuromorphic Hardware & Cyber Sovereignty',
      editorial_note: 'Welcome to the 12th volume of COSMOBIT. This issue chronicles the profound shifts in computer science from deterministic algorithms to generative agency.',
      cover_image_url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1200&auto=format&fit=crop',
      pdf_url: '/assets/sample-cosmobit-vol12-iss1.pdf',
      pdf_size_bytes: 8420000,
      download_count: 142,
      status: 'published',
      published_at: '2026-03-10 10:00:00',
      created_by: 'usr_editor',
    },
    {
      id: 'iss_vol11_iss2',
      volume: 11,
      issue_number: 2,
      title: 'Resilient Architectures & Next-Gen Distributed Computing',
      academic_year: '2024-2025',
      theme: 'Zero-Trust Networks, High-Throughput Stream Processing & Cloud Sovereignty',
      editorial_note: 'COSMOBIT Volume 11 Issue 2 explores the foundations of reliable distributed infrastructure built by students and researchers.',
      cover_image_url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1200&auto=format&fit=crop',
      pdf_url: '/assets/sample-cosmobit-vol11-iss2.pdf',
      pdf_size_bytes: 6910000,
      download_count: 388,
      status: 'published',
      published_at: '2025-10-15 11:30:00',
      created_by: 'usr_editor',
    },
    {
      id: 'iss_vol12_iss2_draft',
      volume: 12,
      issue_number: 2,
      title: 'Autonomous Systems & Edge Intelligence (Special Edition)',
      academic_year: '2025-2026',
      theme: 'Embedded Vision, Micro-Robotics & TinyML on Constrained Silicon',
      editorial_note: 'Under active curation by the student editorial board.',
      cover_image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200&auto=format&fit=crop',
      pdf_url: '/assets/sample-cosmobit-vol12-iss2-draft.pdf',
      pdf_size_bytes: 5120000,
      download_count: 0,
      status: 'draft',
      published_at: null,
      created_by: 'usr_editor',
    },
  ];

  const insertIssueStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO magazine_issues (
      id, volume, issue_number, title, academic_year, theme, editorial_note,
      cover_image_url, pdf_url, pdf_size_bytes, download_count, status, published_at, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const iss of issues) {
    insertIssueStmt.run(
      iss.id, iss.volume, iss.issue_number, iss.title, iss.academic_year, iss.theme,
      iss.editorial_note, iss.cover_image_url, iss.pdf_url, iss.pdf_size_bytes,
      iss.download_count, iss.status, iss.published_at, iss.created_by
    );
  }

  // 4. ARTICLES
  const articles = [
    {
      id: 'art_deep_agentic_workflow',
      issue_id: 'iss_vol12_iss1',
      title: 'Architecting Autonomous Multi-Agent Workflows in Modern Software Engineering',
      slug: 'architecting-autonomous-multi-agent-workflows',
      excerpt: 'How orchestrated AI subagents with isolated execution sandboxes are transforming industrial software delivery pipelines.',
      content: `## The Evolution of Developer Tooling

Autonomous software development has transitioned from simple probabilistic autocompletion to multi-agent coordination topologies. In this article, we examine how stateful agent protocols facilitate verification, regression testing, and incremental system construction.

### 1. State Isolation and Sandboxing
When executing agentic tools against critical codebases, memory safety and execution boundaries are paramount. Modern sandboxing architectures ensure that commands execute in deterministic isolation, protecting host systems while allowing comprehensive test evaluation.

### 2. Multi-Agent Synthesis
Rather than utilizing a monolithic model for all tasks, decomposing systems into focused personas (Architect, Verifier, Security Auditor) minimizes context saturation and enhances output precision.

\`\`\`typescript
interface AgentTask<TInput, TOutput> {
  readonly id: string;
  readonly role: 'architect' | 'implementer' | 'verifier';
  execute(input: TInput): Promise<TOutput>;
}
\`\`\`

### 3. Conclusion
As JNNCE computer science graduates step into industry, understanding agent-driven pipelines will be as fundamental as mastering version control was a decade ago.`,
      category: 'Technical',
      tags: JSON.stringify(['AI Agents', 'Software Engineering', 'System Architecture']),
      author_id: 'usr_student',
      author_name: 'Aditya Rao',
      author_role: 'Student, 6th Sem CSE',
      cover_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop',
      read_time_minutes: 6,
      views_count: 520,
      status: 'published',
      published_at: '2026-03-12 14:00:00',
    },
    {
      id: 'art_vtu_quantum_research',
      issue_id: 'iss_vol12_iss1',
      title: 'Quantum Error Mitigation on Noisy Intermediate-Scale Hardware',
      slug: 'quantum-error-mitigation-noisy-hardware',
      excerpt: 'A review of zero-noise extrapolation techniques conducted at the JNNCE Advanced Computing and Research Lab.',
      content: `## Abstract
Noisy Intermediate-Scale Quantum (NISQ) devices suffer from decoherence and gate infidelities. Zero-Noise Extrapolation (ZNE) offers an algorithmic avenue to approximate ideal expectation values without the overhead of full quantum error correction.

### Methodology and Findings
We benchmarked pulse stretching and unitary folding techniques across 5-qubit topologies, achieving a 23% reduction in state estimation error on variational quantum eigensolver experiments.`,
      category: 'Research',
      tags: JSON.stringify(['Quantum Computing', 'Research', 'Algorithms']),
      author_id: 'usr_editor',
      author_name: 'Kavya R. Bhat',
      author_role: 'Research Fellow & 8th Sem CSE',
      cover_image_url: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=1000&auto=format&fit=crop',
      read_time_minutes: 8,
      views_count: 310,
      status: 'published',
      published_at: '2026-03-15 09:30:00',
    },
    {
      id: 'art_cosmos_legacy',
      issue_id: 'iss_vol11_iss2',
      title: 'Two Decades of COSMOS: From Campus LAN Parties to Global Hackathons',
      slug: 'two-decades-of-cosmos-legacy',
      excerpt: 'Reflecting on the history of the CSE department forum, student leadership, and our vibrant engineering community.',
      content: `## A Chronicle of Student Innovation
COSMOS was inaugurated to give students a sandbox beyond the academic syllabus. From early Linux kernel installations on Pentium III towers to today's cloud-native hackathons, the forum continues to be the beating heart of JNNCE CSE.`,
      category: 'Campus Life',
      tags: JSON.stringify(['COSMOS', 'JNNCE History', 'Student Community']),
      author_id: 'usr_coordinator',
      author_name: 'Prof. Chethan K. S.',
      author_role: 'Assistant Professor & COSMOS Coordinator',
      cover_image_url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1000&auto=format&fit=crop',
      read_time_minutes: 5,
      views_count: 890,
      status: 'published',
      published_at: '2025-10-18 16:00:00',
    },
    {
      id: 'art_alumni_silicon_valley',
      issue_id: 'iss_vol12_iss1',
      title: 'From Shivamogga to Silicon Valley: Navigating Distributed Systems Engineering',
      slug: 'alumni-spotlight-shivamogga-to-silicon-valley',
      excerpt: 'Distinguished alumnus Karthik Hegde (Class of 2017) shares insights on building petabyte-scale storage engines.',
      content: `## The Foundation Built at JNNCE
"The rigorous foundation in computer organization, operating systems, and discrete mathematics at JNNCE prepared me for the complex distributed consensus protocols we debug daily at scale."`,
      category: 'Alumni Spotlight',
      tags: JSON.stringify(['Alumni', 'Career', 'Distributed Systems']),
      author_id: 'usr_superadmin',
      author_name: 'Editorial Team',
      author_role: 'COSMOSPHERE Editorial',
      cover_image_url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=1000&auto=format&fit=crop',
      read_time_minutes: 7,
      views_count: 1240,
      status: 'published',
      published_at: '2026-03-20 11:00:00',
    },
    {
      id: 'art_draft_security',
      issue_id: null,
      title: 'Analyzing Memory Safe Dialects in Embedded Automotive Controllers',
      slug: 'memory-safe-dialects-automotive-controllers',
      excerpt: 'Why Rust and formal verification are replacing C in critical ECU firmwares.',
      content: `Draft under peer review by the faculty committee.`,
      category: 'Technical',
      tags: JSON.stringify(['Cybersecurity', 'Rust', 'Embedded']),
      author_id: 'usr_student',
      author_name: 'Aditya Rao',
      author_role: 'Student, 6th Sem CSE',
      cover_image_url: null,
      read_time_minutes: 4,
      views_count: 0,
      status: 'draft',
      published_at: null,
    },
  ];

  const insertArticleStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO articles (
      id, issue_id, title, slug, excerpt, content, category, tags,
      author_id, author_name, author_role, cover_image_url, read_time_minutes,
      views_count, status, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const art of articles) {
    insertArticleStmt.run(
      art.id, art.issue_id, art.title, art.slug, art.excerpt, art.content, art.category,
      art.tags, art.author_id, art.author_name, art.author_role, art.cover_image_url,
      art.read_time_minutes, art.views_count, art.status, art.published_at
    );
  }

  // 5. EVENTS (COSMOS)
  const events = [
    {
      id: 'evt_hacksprint_2026',
      title: 'COSMOS HackSprint 2026: 24-Hour AI & Edge Innovation Marathon',
      slug: 'cosmos-hacksprint-2026',
      category: 'Hackathon',
      description: 'The flagship annual 24-hour hackathon of the Department of CSE. Teams build end-to-end applications across Healthcare, Smart Agriculture, and Decentralized Systems. Mentored by industry veterans and alumni.',
      banner_url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?q=80&w=1200&auto=format&fit=crop',
      venue: 'Computing Centre 3 & CSE Department Seminar Hall, JNNCE',
      start_time: '2026-11-20T09:00:00Z',
      end_time: '2026-11-21T12:00:00Z',
      registration_deadline: '2026-11-18T23:59:59Z',
      max_capacity: 100,
      current_count: 2,
      eligible_branches: JSON.stringify(['CSE', 'ISE', 'AIML', 'ECE']),
      eligible_semesters: JSON.stringify([3, 4, 5, 6, 7, 8]),
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_coordinator',
    },
    {
      id: 'evt_k8s_workshop_2026',
      title: 'Hands-on Cloud-Native Systems: Docker, Kubernetes & Service Meshes',
      slug: 'cloud-native-systems-k8s-workshop-2026',
      category: 'Workshop',
      description: 'A 2-day hands-on masterclass covering containerization, microservice orchestration, ingress routing, and observability with Prometheus.',
      banner_url: 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?q=80&w=1200&auto=format&fit=crop',
      venue: 'Lab 4 (Network & Systems Lab), CSE Block',
      start_time: '2026-12-15T10:00:00Z',
      end_time: '2026-12-16T16:30:00Z',
      registration_deadline: '2026-12-14T18:00:00Z',
      max_capacity: 60,
      current_count: 1,
      eligible_branches: JSON.stringify(['CSE', 'ISE', 'AIML']),
      eligible_semesters: JSON.stringify([5, 6, 7, 8]),
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_coordinator',
    },
    {
      id: 'evt_algorithmic_quest_2026',
      title: 'CodeQuest XI: Inter-Departmental Competitive Coding Championship',
      slug: 'codequest-xi-competitive-coding',
      category: 'Contest',
      description: 'Speed, accuracy, and algorithmic rigor. 3 rounds of hard problems covering graphs, dynamic programming, and segment trees.',
      banner_url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1200&auto=format&fit=crop',
      venue: 'Online & Department Computing Centre',
      start_time: '2026-11-12T14:00:00Z',
      end_time: '2026-11-12T17:00:00Z',
      registration_deadline: '2026-11-11T20:00:00Z',
      max_capacity: 150,
      current_count: 0,
      eligible_branches: JSON.stringify(['ALL']),
      eligible_semesters: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]),
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_coordinator',
    },
    {
      id: 'evt_cultural_symphony_2026',
      title: 'COSMOS Kala-Utsav 2026: Departmental Cultural & Literary Fest',
      slug: 'cosmos-kala-utsav-2026',
      category: 'Cultural',
      description: 'Celebrate artistic expression, literary debates, music, photography, and theatrical performances organized by CSE students and faculty.',
      banner_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=1200&auto=format&fit=crop',
      venue: 'JNNCE Open Air Theatre & MBA Auditorium',
      start_time: '2026-11-28T10:00:00Z',
      end_time: '2026-11-28T21:00:00Z',
      registration_deadline: '2026-11-26T18:00:00Z',
      max_capacity: 250,
      current_count: 0,
      eligible_branches: JSON.stringify(['ALL']),
      eligible_semesters: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]),
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_coordinator',
    },
    {
      id: 'evt_sports_esports_2026',
      title: 'CSE Inter-Batch Sports & E-Sports League 2026',
      slug: 'cse-inter-batch-sports-league-2026',
      category: 'Sports',
      description: 'Annual inter-batch sports tournament featuring Box Cricket, Badminton, Table Tennis, Chess, and Valorant/FIFA E-Sports showdowns.',
      banner_url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=1200&auto=format&fit=crop',
      venue: 'JNNCE Indoor Sports Complex & Football Grounds',
      start_time: '2026-12-02T08:30:00Z',
      end_time: '2026-12-04T18:00:00Z',
      registration_deadline: '2026-11-30T18:00:00Z',
      max_capacity: 180,
      current_count: 0,
      eligible_branches: JSON.stringify(['CSE', 'ISE', 'AIML']),
      eligible_semesters: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]),
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_coordinator',
    },
  ];

  const insertEventStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO events (
      id, title, slug, category, description, banner_url, venue,
      start_time, end_time, registration_deadline, max_capacity,
      current_count, eligible_branches, eligible_semesters, is_registration_open,
      status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const evt of events) {
    insertEventStmt.run(
      evt.id, evt.title, evt.slug, evt.category, evt.description, evt.banner_url,
      evt.venue, evt.start_time, evt.end_time, evt.registration_deadline,
      evt.max_capacity, evt.current_count, evt.eligible_branches,
      evt.eligible_semesters, evt.is_registration_open, evt.status, evt.created_by
    );
  }

  // 6. EVENT REGISTRATIONS (Seed samples)
  const registrations = [
    {
      id: 'reg_demo_01',
      event_id: 'evt_hacksprint_2026',
      user_id: 'usr_student',
      registration_ref: 'REG-CSM-49102',
      student_name: 'Aditya Rao',
      usn: '4JN22CS012',
      email: 'student.cse@jnnce.ac.in',
      department: 'CSE',
      semester: 6,
      section: 'B',
      phone: '9481234567',
      status: 'confirmed',
    },
    {
      id: 'reg_demo_02',
      event_id: 'evt_hacksprint_2026',
      user_id: null,
      registration_ref: 'REG-CSM-83921',
      student_name: 'Sneha Patil',
      usn: '4JN22CS095',
      email: 'sneha.patil@jnnce.ac.in',
      department: 'CSE',
      semester: 6,
      section: 'A',
      phone: '9845012399',
      status: 'confirmed',
    },
    {
      id: 'reg_demo_03',
      event_id: 'evt_k8s_workshop_2026',
      user_id: 'usr_student',
      registration_ref: 'REG-CSM-17482',
      student_name: 'Aditya Rao',
      usn: '4JN22CS012',
      email: 'student.cse@jnnce.ac.in',
      department: 'CSE',
      semester: 6,
      section: 'B',
      phone: '9481234567',
      status: 'confirmed',
    },
  ];

  const insertRegStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO event_registrations (
      id, event_id, user_id, registration_ref, student_name, usn, email,
      department, semester, section, phone, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const reg of registrations) {
    insertRegStmt.run(
      reg.id, reg.event_id, reg.user_id, reg.registration_ref,
      reg.student_name, reg.usn, reg.email, reg.department,
      reg.semester, reg.section, reg.phone, reg.status
    );
  }

  // 7. PLATFORM SETTINGS
  const settings = [
    { key: 'site_title', value: 'COSMOSPHERE', description: 'Platform display title' },
    { key: 'department_name', value: 'Department of Computer Science & Engineering', description: 'Department official name' },
    { key: 'institution_name', value: 'Jawaharlal Nehru New College of Engineering (JNNCE)', description: 'Institution name' },
    { key: 'academic_year_current', value: '2025-2026', description: 'Current active academic session' },
    { key: 'allow_public_registrations', value: 'true', description: 'Allow students to register for events without logging in first' },
    { key: 'maintenance_mode', value: 'false', description: 'System-wide maintenance lockdown' },
  ];

  const insertSettingStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO platform_settings (key, value, description)
    VALUES (?, ?, ?)
  `);

  for (const s of settings) {
    insertSettingStmt.run(s.key, s.value, s.description);
  }

  // 8. AUDIT LOG (Initial bootstrap)
  const insertAuditStmt = targetDb.prepare(`
    INSERT OR IGNORE INTO audit_logs (id, actor_id, actor_email, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertAuditStmt.run(
    'aud_init_01',
    'usr_superadmin',
    'superadmin@jnnce.ac.in',
    'PLATFORM_BOOTSTRAP',
    'system',
    'cosmosphere_core',
    JSON.stringify({ event: 'Initial schema migration & seed data loaded' })
  );

  // 9. BADGES & PARTICIPATION ACHIEVEMENTS
  const badges = [
    {
      id: 'bdg_hackathon_pioneer',
      code: 'HACKATHON_PIONEER',
      title: 'Hackathon Pioneer',
      description: 'Endured and completed a full-scale 24-hour departmental hackathon sprint.',
      icon: 'Zap',
      category: 'technical',
    },
    {
      id: 'bdg_workshop_ace',
      code: 'WORKSHOP_PRACTITIONER',
      title: 'Systems Practitioner',
      description: 'Mastered practical cloud-native architectures in hands-on departmental labs.',
      icon: 'Award',
      category: 'technical',
    },
    {
      id: 'bdg_cultural_virtuoso',
      code: 'CULTURAL_VIRTUOSO',
      title: 'Cultural Virtuoso',
      description: 'Stood on stage celebrating performing arts, literary debates, or cultural fests.',
      icon: 'Sparkles',
      category: 'cultural',
    },
    {
      id: 'bdg_sports_champion',
      code: 'SPORTS_CHAMPION',
      title: 'Athletic Champion',
      description: 'Represented batch with vigor in departmental tournaments or competitive e-sports.',
      icon: 'Trophy',
      category: 'sports',
    },
    {
      id: 'bdg_first_place',
      code: 'CHAMPIONSHIP_FIRST',
      title: '1st Place Laureate',
      description: 'Clinched the coveted first place in an inter-departmental technical showdown.',
      icon: 'Crown',
      category: 'excellence',
    },
    {
      id: 'bdg_research_scholar',
      code: 'RESEARCH_SCHOLAR',
      title: 'Peer-Reviewed Scholar',
      description: 'Authored an approved paper or technical monograph published in COSMOBIT.',
      icon: 'BookOpen',
      category: 'research',
    },
  ];

  const insertBadgeStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO badges (id, code, title, description, icon, category)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const b of badges) {
    insertBadgeStmt.run(b.id, b.code, b.title, b.description, b.icon, b.category);
  }

  // 10. USER BADGES
  const userBadges = [
    { id: 'ub_01', user_id: 'usr_student', badge_id: 'bdg_hackathon_pioneer', event_id: 'evt_hacksprint_2026' },
    { id: 'ub_02', user_id: 'usr_student', badge_id: 'bdg_workshop_ace', event_id: 'evt_k8s_workshop_2026' },
    { id: 'ub_03', user_id: 'usr_student', badge_id: 'bdg_first_place', event_id: 'evt_hacksprint_2026' },
  ];

  const insertUserBadgeStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO user_badges (id, user_id, badge_id, event_id)
    VALUES (?, ?, ?, ?)
  `);
  for (const ub of userBadges) {
    insertUserBadgeStmt.run(ub.id, ub.user_id, ub.badge_id, ub.event_id);
  }

  // 11. EVENT COORDINATOR DELEGATION (Aditya Rao assigned to HackSprint)
  const insertCoordinatorStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO event_coordinators (id, event_id, user_id, role, assigned_by)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertCoordinatorStmt.run('coord_hs_aditya', 'evt_hacksprint_2026', 'usr_student', 'student_coordinator', 'usr_coordinator');

  // Mark Aditya's attendance as verified
  targetDb.prepare(`
    UPDATE event_registrations
    SET attended = 1, attended_at = '2026-11-20 10:30:00', verified_by = 'usr_coordinator'
    WHERE id = 'reg_demo_01'
  `).run();

  // 12. VERIFIABLE CERTIFICATES
  const certificates = [
    {
      id: 'cert_hack_2026_01',
      certificate_ref: 'CERT-JNNCE-HACK-001',
      event_id: 'evt_hacksprint_2026',
      user_id: 'usr_student',
      recipient_name: 'Aditya Rao',
      recipient_usn: '4JN22CS012',
      type: 'winner_1st',
      title: 'First Place Winner — COSMOS HackSprint 2026',
      description: 'Awarded for architecting autonomous edge micro-controller mesh systems during the 24-hour hack marathon.',
      issued_by: 'usr_coordinator',
    },
    {
      id: 'cert_ws_2026_02',
      certificate_ref: 'CERT-JNNCE-WS-002',
      event_id: 'evt_k8s_workshop_2026',
      user_id: 'usr_student',
      recipient_name: 'Aditya Rao',
      recipient_usn: '4JN22CS012',
      type: 'participation',
      title: 'Certificate of Hands-on Mastery — Cloud-Native Kubernetes',
      description: 'Successfully deployed and debugged microservice topologies, ingress gateways, and observability clusters.',
      issued_by: 'usr_coordinator',
    },
  ];

  const insertCertStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO certificates (
      id, certificate_ref, event_id, user_id, recipient_name, recipient_usn, type, title, description, issued_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of certificates) {
    insertCertStmt.run(c.id, c.certificate_ref, c.event_id, c.user_id, c.recipient_name, c.recipient_usn, c.type, c.title, c.description, c.issued_by);
  }

  // 13. ACHIEVEMENTS & HIGHLIGHTS (Public Wall / Extracted from Magazine)
  const achievements = [
    {
      id: 'ach_sih_2025',
      title: 'Smart India Hackathon 2025 National Winners (1st Prize, AI Track)',
      category: 'Hackathon Win',
      description: 'JNNCE CSE Team BinaryBytes represented Karnataka at the national grand finale and secured the 1st prize with a Rs. 1,00,000 cash award for decentralized crop disease diagnostics.',
      student_name: 'Aditya Rao, Sneha Patil & Team',
      usn: '4JN22CS012',
      academic_year: '2025-2026',
      source_magazine_id: 'iss_vol12_iss1',
      source_event_id: 'evt_hacksprint_2026',
      image_url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=1200&auto=format&fit=crop',
    },
    {
      id: 'ach_ieee_paper',
      title: 'Best Research Paper Award — IEEE International Conference on Edge Networks',
      category: 'Research Publication',
      description: 'Published in COSMOBIT Vol 12 and indexed in IEEE Xplore: "Provably Correct Memory-Safe Dialects for Micro-Controller Real-Time Operating Systems".',
      student_name: 'Kavya R. Bhat & Dr. Nirmala Shivanand',
      usn: '4JN21CS045',
      academic_year: '2025-2026',
      source_magazine_id: 'iss_vol12_iss1',
      source_event_id: null,
      image_url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1200&auto=format&fit=crop',
    },
    {
      id: 'ach_vtu_rank',
      title: 'VTU University 4th Rank in Computer Science & Engineering',
      category: 'University Rank',
      description: 'Excellence across 8 semesters with cumulative 9.84 CGPA, celebrated in the departmental honours roll of COSMOBIT.',
      student_name: 'Pooja Hegde',
      usn: '4JN20CS088',
      academic_year: '2024-2025',
      source_magazine_id: 'iss_vol11_iss2',
      source_event_id: null,
      image_url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop',
    },
    {
      id: 'ach_patent_grant',
      title: 'Indian Patent Published: Fault-Tolerant Distributed Consensus for Constrained Silicon',
      category: 'Patent Publication',
      description: 'Joint intellectual property authored by faculty coordinator Prof. Chethan K. S. and undergraduate researchers.',
      student_name: 'Prof. Chethan K. S. & Aditya Rao',
      usn: '4JN22CS012',
      academic_year: '2025-2026',
      source_magazine_id: 'iss_vol12_iss1',
      source_event_id: null,
      image_url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?q=80&w=1200&auto=format&fit=crop',
    },
  ];

  const insertAchStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO achievements (
      id, title, category, description, student_name, usn, academic_year,
      source_magazine_id, source_event_id, image_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ach of achievements) {
    insertAchStmt.run(
      ach.id, ach.title, ach.category, ach.description, ach.student_name,
      ach.usn, ach.academic_year, ach.source_magazine_id, ach.source_event_id, ach.image_url
    );
  }

  // 14. NOTIFICATIONS & TIMELY BROADCASTS
  const notifications = [
    {
      id: 'notif_01',
      title: 'COSMOS HackSprint 2026: Team Registrations Open',
      message: '24-hour innovation marathon registrations are now live for Semesters 3 through 8. Reserve your lab bench early!',
      category: 'event',
      target_audience: 'all',
      event_id: 'evt_hacksprint_2026',
      created_by: 'usr_coordinator',
    },
    {
      id: 'notif_02',
      title: 'COSMOS Kala-Utsav 2026: Stage & Literary Entries Invited',
      message: 'Calling dancers, dramatists, poets, and musicians! Submit your cultural participation requests by Nov 26.',
      category: 'cultural',
      target_audience: 'all',
      event_id: 'evt_cultural_symphony_2026',
      created_by: 'usr_coordinator',
    },
    {
      id: 'notif_03',
      title: 'CSE Sports & E-Sports League: Fixture Draws',
      message: 'Tournament draws for Box Cricket, Badminton, and Valorant inter-batch matches have been finalized.',
      category: 'sports',
      target_audience: 'all',
      event_id: 'evt_sports_esports_2026',
      created_by: 'usr_coordinator',
    },
    {
      id: 'notif_04',
      title: 'COSMOBIT Vol. 13 Call for Research Papers & Student Articles',
      message: 'Editorial board is accepting student manuscripts, survey papers, and technical artwork for the upcoming print volume.',
      category: 'magazine',
      target_audience: 'all',
      event_id: null,
      created_by: 'usr_editor',
    },
  ];

  const insertNotifStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO notifications (id, title, message, category, target_audience, event_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const n of notifications) {
    insertNotifStmt.run(n.id, n.title, n.message, n.category, n.target_audience, n.event_id, n.created_by);
  }

  console.log('✓ COSMOSPHERE initial seed completed successfully.');
}

if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('seed.ts')) {
  seedDatabase();
}
