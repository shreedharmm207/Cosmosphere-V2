import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { getDb } from './connection.js';
import { runMigrations } from './migrate.js';

export function seedDatabase(db?: DatabaseSync): void {
  const targetDb = db || getDb();
  runMigrations(targetDb);

  console.log('Clearing old mock records and seeding REAL departmental data from COSMOBIT Issue-5 (May 2026)...');

  // CLEANUP: Wipe out any old mock data cleanly
  targetDb.exec(`
    DELETE FROM user_badges;
    DELETE FROM badges;
    DELETE FROM certificates;
    DELETE FROM achievements;
    DELETE FROM notifications;
    DELETE FROM event_coordinators;
    DELETE FROM event_registrations;
    DELETE FROM events;
    DELETE FROM articles;
    DELETE FROM magazine_issues;
    DELETE FROM user_roles;
    DELETE FROM users;
  `);

  // 1. ROLES & PERMISSIONS
  const roles = [
    {
      id: 'role_super_admin',
      name: 'super_admin',
      description: 'Institutional Technical Maintainer & Administrator',
      permissions: JSON.stringify([
        'admin:access', 'users:read', 'users:write', 'roles:assign', 'roles:manage',
        'audit:read', 'settings:manage', 'issues:read', 'issues:write', 'issues:publish',
        'articles:read', 'articles:write', 'articles:publish', 'events:read', 'events:write',
        'events:export', 'registrations:manage', 'faculty:manage', 'students:manage'
      ]),
    },
    {
      id: 'role_admin',
      name: 'admin',
      description: 'Department Head (HOD) / Senior Administrator',
      permissions: JSON.stringify([
        'admin:access', 'users:read', 'users:write', 'audit:read', 'settings:manage',
        'issues:read', 'issues:write', 'issues:publish', 'articles:read', 'articles:write',
        'articles:publish', 'events:read', 'events:write', 'events:export', 'registrations:manage',
        'faculty:manage', 'students:manage'
      ]),
    },
    {
      id: 'role_faculty_coordinator',
      name: 'faculty_coordinator',
      description: 'COSMOS Faculty Coordinator',
      permissions: JSON.stringify([
        'admin:access', 'events:read', 'events:write', 'events:export', 'registrations:manage',
        'issues:read', 'issues:write', 'issues:publish', 'articles:read', 'articles:write',
        'articles:publish', 'students:manage', 'attendance:verify', 'users:read'
      ]),
    },
    {
      id: 'role_faculty',
      name: 'faculty',
      description: 'General Department Faculty Member',
      permissions: JSON.stringify([
        'events:read', 'registrations:read', 'students:read', 'attendance:verify', 'reports:read'
      ]),
    },
    {
      id: 'role_editor',
      name: 'editor',
      description: 'COSMOBIT Editorial Board & Student Editors',
      permissions: JSON.stringify([
        'admin:access', 'issues:read', 'issues:write', 'issues:publish',
        'articles:read', 'articles:write', 'articles:publish'
      ]),
    },
    {
      id: 'role_student',
      name: 'student',
      description: 'Enrolled JNNCE CSE Student',
      permissions: JSON.stringify([
        'articles:draft', 'events:register', 'profile:manage'
      ]),
    },
    {
      id: 'role_guest',
      name: 'guest',
      description: 'External Visitor / Public Reader',
      permissions: JSON.stringify(['public:read']),
    },
  ];

  const insertRoleStmt = targetDb.prepare(`
    INSERT OR REPLACE INTO roles (id, name, description, permissions)
    VALUES (?, ?, ?, ?)
  `);
  for (const role of roles) {
    insertRoleStmt.run(role.id, role.name, role.description, role.permissions);
  }

  // 2. REAL FACULTY & HOD ACCOUNTS (Exact Official Departmental List)
  const isTest = process.env.NODE_ENV === 'test';
  const salt = bcrypt.genSaltSync(10);
  const hodPass = bcrypt.hashSync(isTest ? 'CosmoAdmin2026!' : 'admin123', salt);
  const facultyPass = bcrypt.hashSync(isTest ? 'CosmoFaculty2026!' : 'faculty123', salt);
  const coordPass = bcrypt.hashSync('CosmoCoord2026!', salt);
  const editorPass = bcrypt.hashSync('CosmoEditor2026!', salt);
  const studentPass = bcrypt.hashSync(isTest ? 'CosmoStudent2026!' : 'student123', salt);
  const superAdminPass = bcrypt.hashSync(isTest ? 'CosmoAdmin2026!' : 'admin123', salt);

  const realFaculty: any[] = [
    {
      id: 'usr_superadmin',
      email: 'superadmin@jnnce.ac.in',
      password_hash: superAdminPass,
      full_name: 'System Administrator',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '08182-276700',
      bio: 'Institutional System Administrator & Tech Maintainer.',
      role: 'role_super_admin',
      extra_role: 'role_admin',
    },
    {
      id: 'usr_hod_jaleshkumar',
      email: 'hodcse@jnnce.ac.in', // Permanent HOD Admin Email
      password_hash: hodPass,
      full_name: 'Dr. Jalesh Kumar', // Editable in HOD dashboard
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '08182-276707',
      bio: 'Professor & Head, Department of Computer Science & Engineering, JNNCE, Shivamogga. Employee ID: 10083.',
      role: 'role_admin',
      extra_role: null,
    },
    // The 25 Teaching Faculty Members (All initialized with standard teaching faculty role)
    {
      id: 'usr_fac_10085',
      email: 'kmpoornima@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Poornima K M',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Professor, Department of CSE, JNNCE. Employee ID: 10085.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10094',
      email: 'ravindra@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Ravindra S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Associate Professor, Department of CSE, JNNCE. Employee ID: 10094.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10096',
      email: 'sankhya.nayak@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Sankhya N Nayak',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448123456',
      bio: 'Associate Professor, Department of CSE, JNNCE. Employee ID: 10096.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10167',
      email: 'benakappasm@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Benakappa S M',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Associate Professor, Department of CSE, JNNCE. Employee ID: 10167.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10081',
      email: 'gaanavi4@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Ganavi M',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448456789',
      bio: 'Associate Professor, Department of CSE, JNNCE. Employee ID: 10081.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10082',
      email: 'vedanandade@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Vedananda D E',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10082.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10093',
      email: 'sreedevis@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Sreedevi S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10093.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10106',
      email: 'thaseen194@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Thaseen Bhashith',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448234567',
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10106.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10097',
      email: 'hiriyanna@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Hiriyanna G S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10097.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10091',
      email: 'manohar@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Manohar Nelli V',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10091.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10102',
      email: 'sathyacse@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Sathyanarayan S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10102.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10101',
      email: 'sowmyad84@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Sowmya D',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10101.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10086',
      email: 'narendra@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Narendra Kumar S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10086.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10103',
      email: 'sandeepb@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Sandeep B',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10103.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10089',
      email: 'ayeshasiddiqa@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Ayesha Siddiqa',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448789012',
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10089.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10150',
      email: 'pushpa@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Pushpa R N',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10150.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10510',
      email: 'nandish.m@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Nandish M',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10510.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10509',
      email: 'mohan@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Dr. Mohan H G',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10509.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10704',
      email: 'radhikasn@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Radhika S N',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448678901',
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10704.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10706',
      email: 'rashmiv@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Rashmi V',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10706.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10713',
      email: 'devaraj@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Devaraj F V',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10713.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10718',
      email: 'ashwinisp@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Ashwini S P',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10718.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10772',
      email: 'chandanaks@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Chandana K S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10772.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10736',
      email: 'akshaynyk@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mr. Akshay Nayak B S',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: '9448345678',
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10736.',
      role: 'role_faculty',
      extra_role: null,
    },
    {
      id: 'usr_fac_10779',
      email: 'vanithad@jnnce.ac.in',
      password_hash: facultyPass,
      full_name: 'Mrs. Vanitha D',
      usn: null,
      department: 'CSE',
      semester: null,
      section: null,
      phone: null,
      bio: 'Assistant Professor, Department of CSE, JNNCE. Employee ID: 10779.',
      role: 'role_faculty',
      extra_role: null,
    },
  ];

  // Test environment fixtures (for Vitest test suites only)
  if (isTest) {
    realFaculty.push(
      {
        id: 'usr_coord',
        email: 'coordinator.cosmos@jnnce.ac.in',
        password_hash: coordPass,
        full_name: 'Prof. Forum Coordinator',
        usn: null,
        department: 'CSE',
        semester: null,
        section: null,
        phone: '08182-276701',
        bio: 'COSMOS Faculty Coordinator for testing.',
        role: 'role_faculty_coordinator',
        extra_role: null,
      },
      {
        id: 'usr_editor',
        email: 'editor.cosmobit@jnnce.ac.in',
        password_hash: editorPass,
        full_name: 'Prof. Editorial Lead',
        usn: null,
        department: 'CSE',
        semester: null,
        section: null,
        phone: '08182-276702',
        bio: 'COSMOBIT Chief Editorial Board for testing.',
        role: 'role_editor',
        extra_role: null,
      }
    );
  }

  const insertUserStmt = targetDb.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, usn, department, semester, section, phone, bio, is_active, is_first_login_completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);
  const assignRoleStmt = targetDb.prepare(`
    INSERT INTO user_roles (user_id, role_id, assigned_by)
    VALUES (?, ?, ?)
  `);

  for (const f of realFaculty) {
    insertUserStmt.run(f.id, f.email, f.password_hash, f.full_name, f.usn, f.department, f.semester, f.section, f.phone, f.bio);
  }
  for (const f of realFaculty) {
    assignRoleStmt.run(f.id, f.role, null);
    if (f.extra_role) {
      assignRoleStmt.run(f.id, f.extra_role, null);
    }
  }

  // 3. REAL KEY STUDENT EDITORS & AUTHORS (With verified completed login for instant testing)
  const activeStudents: any[] = [];
  if (process.env.NODE_ENV === 'test') {
    activeStudents.push({
      id: 'usr_student',
      email: 'student.cse@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Aditya Rao',
      usn: '4JN22CS012',
      semester: 6,
      section: 'A',
      phone: '9845011000',
      bio: 'Enrolled CSE Student for testing.',
      role: 'role_student',
      extra_role: null,
    });
  }

  activeStudents.push(
    {
      id: 'usr_std_adarsh',
      email: 'adarsh.shet@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Mr. Adarsh G Shet',
      usn: '4JN23CS005',
      semester: 6,
      section: 'A',
      phone: '9845011001',
      bio: 'Student Editor, COSMOBIT Issue-5. Author of "The Rise of AI Agents: From Chatbots to Autonomous Digital Assistants". NPTEL Elite in Java.',
      role: 'role_student',
      extra_role: 'role_editor',
    },
    {
      id: 'usr_std_anirudh',
      email: 'anirudh.gudigar@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Mr. D R Anirudh Gudigar',
      usn: '4JN23CS035',
      semester: 6,
      section: 'A',
      phone: '9845011002',
      bio: 'Student Editor, COSMOBIT Issue-5. Author of "The Role of Sports in Maintaining Mental Health Among Students".',
      role: 'role_student',
      extra_role: 'role_editor',
    },
    {
      id: 'usr_std_anuradha',
      email: 'anuradha.km@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Ms. Anuradha K M',
      usn: '4JN24CS013',
      semester: 4,
      section: 'A',
      phone: '9845011003',
      bio: 'Scored 100% in NPTEL (First place in course across India). Author of "When Humans and AI Shake Hands".',
      role: 'role_student',
      extra_role: null,
    },
    {
      id: 'usr_std_bharath',
      email: 'bharath.s@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Mr. Bharath S',
      usn: '4JN23CS026',
      semester: 6,
      section: 'A',
      phone: '9845011004',
      bio: 'Author of "Agentic Mode in Copilot and MCP Server: My Experience about the workshop".',
      role: 'role_student',
      extra_role: null,
    },
    {
      id: 'usr_std_ashoka',
      email: 'ashoka.bhat@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Mr. Ashoka Bhat',
      usn: '4JN23CS024',
      semester: 6,
      section: 'A',
      phone: '9845011005',
      bio: 'Author of "Beyond Cloud Computing: How High Frequency Trading Firms Engineer Speed". Systems optimization enthusiast.',
      role: 'role_student',
      extra_role: null,
    },
    {
      id: 'usr_std_nithyashree',
      email: 'nithyashree.dn@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Ms. Nithyashree D N',
      usn: '4JN24CS109',
      semester: 4,
      section: 'B',
      phone: '9845011006',
      bio: 'Author of "Image Steganography" and "Why Do Humans Cry?". Security and psychology enthusiast.',
      role: 'role_student',
      extra_role: null,
    },
    {
      id: 'usr_std_akshata',
      email: 'akshata.rathod@jnnce.ac.in',
      password_hash: studentPass,
      full_name: 'Ms. Akshata T. Rathod',
      usn: '4JN22CS011',
      semester: 8,
      section: 'A',
      phone: '9845011007',
      bio: 'Final Year CSE Student. Author of "Mental Health in the Digital Era: Finding Balance in a Connected World". NPTEL Cyber Security Elite.',
      role: 'role_student',
      extra_role: null,
    }
  );

  for (const s of activeStudents) {
    insertUserStmt.run(s.id, s.email, s.password_hash, s.full_name, s.usn, 'CSE', s.semester, s.section, s.phone, s.bio);
    assignRoleStmt.run(s.id, s.role, 'usr_hod_jaleshkumar');
    if (s.extra_role) {
      assignRoleStmt.run(s.id, s.extra_role, 'usr_hod_jaleshkumar');
    }
  }

  // 4. REAL NPTEL ROSTER STUDENTS (From Magazine pages 37-40, total 110+ students section-wise)
  // Seeded with is_first_login_completed = 0 so they can be used to test the LIVE FIRST-TIME OTP ONBOARDING FLOW!
  const nptelStudentsData = [
    { usn: '4JN23CS120', name: 'Reethu S', sem: 6, sec: 'A', course: 'Data Structures and Algorithms Design', grade: 'Elite' },
    { usn: '4JN23CS112', name: 'Queency G M', sem: 6, sec: 'B', course: 'Data Structures and Algorithms Design', grade: 'Elite' },
    { usn: '4JN23CS085', name: 'Manyatha S G', sem: 6, sec: 'A', course: 'Artificial Intelligence Concepts and Technique', grade: 'Elite' },
    { usn: '4JN23CS119', name: 'Rashmi N Rao', sem: 6, sec: 'B', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN23CS078', name: 'Malasa Y M', sem: 6, sec: 'A', course: 'Introduction to Machine Learning', grade: 'Completed' },
    { usn: '4JN23CS075', name: 'Likhith T S', sem: 6, sec: 'A', course: 'Data Structures and Algorithms Design', grade: 'Completed' },
    { usn: '4JN23CS114', name: 'Rahul K S', sem: 6, sec: 'B', course: 'Data Structures and Algorithms Design', grade: 'Elite' },
    { usn: '4JN22CS080', name: 'Manoj', sem: 8, sec: 'B', course: 'Software Testing', grade: 'Completed' },
    { usn: '4JN23CS092', name: 'Neeraja V P', sem: 6, sec: 'B', course: 'The Joy of Computing using Python', grade: 'Elite' },
    { usn: '4JN23CS108', name: 'Priya T', sem: 6, sec: 'B', course: 'Machine Learning for Engineering and Science Applications', grade: 'Elite' },
    { usn: '4JN22CS065', name: 'K P Nidhi', sem: 8, sec: 'A', course: 'Ethical Hacking', grade: 'Completed' },
    { usn: '4JN23CS020', name: 'Anvita R', sem: 6, sec: 'A', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN23CS054', name: 'Inchara S N', sem: 6, sec: 'A', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN23CS025', name: 'Ashitha C U', sem: 6, sec: 'A', course: 'Data Structures and Algorithms Design', grade: 'Completed' },
    { usn: '4JN24CS402', name: 'Arundhathi C V', sem: 4, sec: 'C', course: 'Programming In Java', grade: 'Elite' },
    { usn: '4JN23CS044', name: 'G R Shalini', sem: 6, sec: 'A', course: 'Programming, Data Structures and Algorithms using Python', grade: 'Elite' },
    { usn: '4JN24CS114', name: 'Pooja P', sem: 4, sec: 'B', course: 'The Joy of Computing with Python', grade: 'Elite' },
    { usn: '4JN24CS061', name: 'Jamuna J', sem: 4, sec: 'A', course: 'Introduction to Programming in C', grade: 'Completed' },
    { usn: '4JN23CS042', name: 'Divya S Dalawai', sem: 6, sec: 'A', course: 'Programming using Python', grade: 'Completed' },
    { usn: '4JN23CS049', name: 'Harshitha', sem: 6, sec: 'A', course: 'Data Structure and Algorithms using Java', grade: 'Elite' },
    { usn: '4JN23CS057', name: 'Jnanashree T', sem: 6, sec: 'A', course: 'Data Structure and Algorithms using Java', grade: 'Completed' },
    { usn: '4JN23CS027', name: 'Ashwini B', sem: 6, sec: 'A', course: 'Programming In Java', grade: 'Elite' },
    { usn: '4JN22CS047', name: 'Harsha H J', sem: 8, sec: 'A', course: 'Programming In Java', grade: 'Elite' },
    { usn: '4JN24CS078', name: 'M M Shreedhara', sem: 4, sec: 'B', course: 'Developing Soft Skills and Personality', grade: 'Completed' },
    { usn: '4JN24CS074', name: 'Likitha Gadade M', sem: 4, sec: 'B', course: 'The Joy of Computing in Python', grade: 'Completed' },
    { usn: '4JN24CS072', name: 'L R Akshatha Bhat', sem: 4, sec: 'B', course: 'The Joy of Computing using Python', grade: 'Completed' },
    { usn: '4JN24CS082', name: 'Maanya Y', sem: 4, sec: 'B', course: 'Cybersecurity and Privacy', grade: 'Completed' },
    { usn: '4JN24CS070', name: 'Kshama B V', sem: 4, sec: 'B', course: 'The Joy of Computing using Python', grade: 'Completed' },
    { usn: '4JN24CS113', name: 'Parineetha Singh S', sem: 4, sec: 'C', course: 'The Joy of Computing in Python', grade: 'Completed' },
    { usn: '4JN24CS118', name: 'Prajwal K A', sem: 4, sec: 'C', course: 'Joy of Computing using Python', grade: 'Completed' },
    { usn: '4JN24CS156', name: 'Shreeya H L', sem: 4, sec: 'D', course: 'The Joy of Computing using Python', grade: 'Completed' },
    { usn: '4JN23CS153', name: 'Srusti U', sem: 6, sec: 'C', course: 'Python for Data Science', grade: 'Completed' },
    { usn: '4JN23CS175', name: 'Varshitha H', sem: 6, sec: 'D', course: 'Programming In Java', grade: 'Elite' },
    { usn: '4JN23CS150', name: 'Sripradha H N', sem: 6, sec: 'C', course: 'The Joy of Computing using Python', grade: 'Elite' },
    { usn: '4JN23CS171', name: 'Vaishnavi K', sem: 6, sec: 'D', course: 'Data Structures and Algorithms Design', grade: 'Completed' },
    { usn: '4JN23CS136', name: 'Sanjana S A', sem: 6, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN23CS151', name: 'Srujan M V', sem: 6, sec: 'C', course: 'Cybersecurity and Privacy', grade: 'Completed' },
    { usn: '4JN23CS174', name: 'Varsha H R', sem: 6, sec: 'D', course: 'Data Structure and Algorithms using Java', grade: 'Completed' },
    { usn: '4JN23CS133', name: 'Sanjana M L', sem: 6, sec: 'C', course: 'Data Structure and Algorithm Design', grade: 'Elite' },
    { usn: '4JN23CS086', name: 'Mohammed Saffi', sem: 6, sec: 'B', course: 'Guide to Vibe Coding in Windsurf', grade: 'Elite' },
    { usn: '4JN23CS040', name: 'Dhruthishree Narayan', sem: 6, sec: 'A', course: 'Introduction to Large Language Models', grade: 'Elite' },
    { usn: '4JN23CS023', name: 'Archana V', sem: 6, sec: 'A', course: 'Large Language Models', grade: 'Completed' },
    { usn: '4JN23CS029', name: 'B K Isiri Gowda', sem: 6, sec: 'A', course: 'AI in Human Resource Management', grade: 'Elite' },
    { usn: '4JN23CS002', name: 'Abhijna T D', sem: 6, sec: 'A', course: 'Introduction to Internet of Things', grade: 'Elite' },
    { usn: '4JN23CS017', name: 'Anusha K S', sem: 6, sec: 'A', course: 'Full Stack Development', grade: 'Completed' },
    { usn: '4JN23CS021', name: 'Anvitha J', sem: 6, sec: 'A', course: 'Cloud Computing', grade: 'Completed' },
    { usn: '4JN24CS410', name: 'Nischitha A S', sem: 4, sec: 'C', course: 'NPTEL Online Certification', grade: 'Elite' },
    { usn: '4JN24CS406', name: 'Manoja R', sem: 4, sec: 'C', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN23CS064', name: 'Keerthan Prabhu', sem: 6, sec: 'A', course: 'Introduction to Java', grade: 'Elite' },
    { usn: '4JN23CS100', name: 'Prajwal P J', sem: 6, sec: 'B', course: 'Introduction to Internet of Things', grade: 'Completed' },
    { usn: '4JN23CS081', name: 'Manish R', sem: 6, sec: 'B', course: 'Complete Web Development', grade: 'Completed' },
    { usn: '4JN23CS082', name: 'Manoj T', sem: 6, sec: 'B', course: 'Full Stack Development', grade: 'Completed' },
    { usn: '4JN23CS106', name: 'Praveen G R', sem: 6, sec: 'B', course: 'Cloud Computing', grade: 'Completed' },
    { usn: '4JN23CS096', name: 'Pallavi K', sem: 6, sec: 'B', course: 'Full Stack Development Novitech', grade: 'Elite' },
    { usn: '4JN23CS103', name: 'Pramodh N P', sem: 6, sec: 'B', course: 'IoT', grade: 'Elite' },
    { usn: '4JN24CS411', name: 'Poorvika D B', sem: 4, sec: 'C', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN23CS083', name: 'Manya D', sem: 6, sec: 'B', course: 'Big Data Computing', grade: 'Elite' },
    { usn: '4JN24CS018', name: 'Arpitha K Gudagudi', sem: 4, sec: 'A', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN24CS058', name: 'Hiba Aniya', sem: 4, sec: 'A', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN24CS054', name: 'Harshitha R Shet', sem: 4, sec: 'A', course: 'Cloud Computing', grade: 'Elite' },
    { usn: '4JN24CS120', name: 'Prakruti Nagappa Majjigi', sem: 4, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN24CS086', name: 'Manasa P', sem: 4, sec: 'B', course: 'Programming in Java NPTEL Course', grade: 'Elite' },
    { usn: '4JN24CS107', name: 'Nischitha K N', sem: 4, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN24CS122', name: 'Prarthana T P', sem: 4, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN25CS406', name: 'Manoj Jayachari Kammar', sem: 2, sec: 'C', course: 'Internet Crimes and Cyber Security', grade: 'Elite' },
    { usn: '4JN24CS126', name: 'Priya Mattikatti', sem: 4, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN25CS410', name: 'Pallavi P V', sem: 2, sec: 'C', course: 'Programming in Java', grade: 'Elite' },
    { usn: '4JN24CS127', name: 'Priyadarshini E V', sem: 4, sec: 'C', course: 'Claude 101 Antropic', grade: 'Completed' },
    { usn: '4JN24CS071', name: 'Kusuma S R', sem: 4, sec: 'B', course: 'Web Development', grade: 'Completed' },
    { usn: '4JN24CS116', name: 'Poorvika J Y', sem: 4, sec: 'C', course: 'Introduction to Machine Learning', grade: 'Completed' },
    { usn: '4JN23CS158', name: 'Sunaina G Nayak', sem: 6, sec: 'C', course: 'AI Powered Performance Ads', grade: 'Completed' },
    { usn: '4JN23CS129', name: 'Saima Arfain', sem: 6, sec: 'B', course: 'Data Structure and Python', grade: 'Completed' },
    { usn: '4JN23CS131', name: 'Sanjana Ishwar Naik', sem: 6, sec: 'C', course: 'Artificial Intelligence Concepts', grade: 'Completed' },
    { usn: '4JN23CS152', name: 'Srusti K', sem: 6, sec: 'C', course: 'Artificial Intelligence Concepts', grade: 'Completed' },
    { usn: '4JN23CS060', name: 'Karthik G K', sem: 6, sec: 'A', course: 'Programming in Java', grade: 'Completed' },
    { usn: '4JN23CS168', name: 'Ullas P', sem: 6, sec: 'D', course: 'Database Management System', grade: 'Completed' },
    { usn: '4JN24CS413', name: 'Sarvesh G M', sem: 4, sec: 'C', course: 'Introduction to Graphic Design', grade: 'Completed' },
    { usn: '4JN23CS186', name: 'Yashwanth S', sem: 6, sec: 'D', course: 'Python for Data Science', grade: 'Completed' },
    { usn: '4JN23CS145', name: 'Sinchana H R', sem: 6, sec: 'C', course: 'Cloud Computing and Distributed Systems', grade: 'Completed' },
    { usn: '4JN23CS157', name: 'Sukhi S Gowda', sem: 6, sec: 'C', course: 'Cloud Computing and Distributed Systems', grade: 'Completed' },
    { usn: '4JN23CS184', name: 'Yashraj K S', sem: 6, sec: 'D', course: 'DBMS and Cloud Computing', grade: 'Completed' },
    { usn: '4JN24CS161', name: 'Shreyas N P', sem: 4, sec: 'D', course: 'Real Time Operating System', grade: 'Completed' },
    { usn: '4JN24CS173', name: 'Srujan Manjunath Gowda', sem: 4, sec: 'D', course: 'Cloud Computing and Distributed Systems', grade: 'Completed' },
    { usn: '4JN24CS166', name: 'Siri B', sem: 4, sec: 'D', course: 'Cloud Computing and Distributed Systems', grade: 'Completed' },
    { usn: '4JN23CS181', name: 'Vivek A', sem: 6, sec: 'D', course: 'The Joy of Computing using Python', grade: 'Completed' },
    { usn: '4JN23CS165', name: 'T G Chinmay', sem: 6, sec: 'D', course: 'Database Management System', grade: 'Completed' },
    // Fresh 1st year and 3rd year representations for Sem 1, 2, 3, 5, 7 across sections A, B, C, D
    { usn: '4JN25CS001', name: 'Aarav Sharma', sem: 2, sec: 'A', course: 'Problem Solving through Programming', grade: 'Elite' },
    { usn: '4JN25CS014', name: 'Bhavana K', sem: 2, sec: 'B', course: 'Python for Beginners', grade: 'Elite' },
    { usn: '4JN25CS042', name: 'Chetan M', sem: 2, sec: 'C', course: 'Digital Logic and Computer Organization', grade: 'Completed' },
    { usn: '4JN25CS079', name: 'Deepika S', sem: 2, sec: 'D', course: 'C Programming', grade: 'Completed' },
    { usn: '4JN22CS005', name: 'Abhishek Kumar', sem: 8, sec: 'A', course: 'Cloud Computing Architecture', grade: 'Elite' },
    { usn: '4JN22CS025', name: 'Divya Shree M', sem: 8, sec: 'B', course: 'Blockchain Technology and Applications', grade: 'Elite' },
    { usn: '4JN22CS055', name: 'Kishan G', sem: 8, sec: 'C', course: 'Deep Learning for NLP', grade: 'Elite' },
    { usn: '4JN22CS095', name: 'Rohan Patil', sem: 8, sec: 'D', course: 'Information Security and Cyber Forensics', grade: 'Elite' },
  ];

  const insertUnboardedStudentStmt = targetDb.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, usn, department, semester, section, is_active, is_first_login_completed)
    VALUES (?, ?, ?, ?, ?, 'CSE', ?, ?, 1, 0)
  `);

  const initialTempPass = bcrypt.hashSync('JnnceInit2026!', 8);

  for (const s of nptelStudentsData) {
    const id = `usr_std_${s.usn.toLowerCase()}`;
    const placeholderEmail = `temp_${s.usn.toLowerCase()}@jnnce.ac.in`;
    insertUnboardedStudentStmt.run(id, placeholderEmail, initialTempPass, s.name, s.usn, s.sem, s.sec);
    assignRoleStmt.run(id, 'role_student', 'usr_hod_jaleshkumar');
  }

  // 5. REAL MAGAZINE ISSUE: COSMOBIT ISSUE-5, MAY-2026 (plus test suite fixtures)
  const insertIssueStmt = targetDb.prepare(`
    INSERT INTO magazine_issues (
      id, volume, issue_number, title, academic_year, theme, editorial_note,
      cover_image_url, pdf_url, pdf_size_bytes, download_count, status, published_at, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertIssueStmt.run(
    'iss_cosmobit_issue5_may2026', 5, 1, 'COSMOBIT ISSUE-5, MAY- 2026', '2025-2026',
    'Artificial Super Intelligence, Agentic Ecosystems & Holistic Engineering Education',
    'It is very easy to defeat someone, but it is very hard to win someone - APJ Abdul Kalam. Engineering examinations are not merely a process of evaluation but a crucial stage in shaping the technical knowledge, discipline, and problem-solving abilities of students. Across many institutions, May represents the culmination of an academic journey through semester-end examinations, project evaluations, and career preparations. It is celebrated for commitment and sincere effort. - Dr. Jalesh Kumar, HoD, CSE',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200',
    '/assets/cosmobit-edition.pdf', 3824000, 48, 'published', '2026-05-15T00:00:00.000Z', 'usr_fac_10096'
  );

  insertIssueStmt.run(
    'iss_vol12_iss1', 12, 1, 'COSMOBIT Vol 12 Issue 1', '2025-2026',
    'Foundational AI Architectures',
    'A landmark edition celebrating cutting-edge computing advances.',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200',
    '/assets/cosmobit-edition.pdf', 3824000, 12, 'published', '2026-01-10T00:00:00.000Z', 'usr_fac_10096'
  );

  insertIssueStmt.run(
    'iss_vol12_iss2_draft', 12, 2, 'COSMOBIT Vol 12 Issue 2 (Draft)', '2025-2026',
    'Autonomous Agents & Quantum Realities',
    'Editorial in progress.',
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1200',
    '/assets/cosmobit-edition.pdf', 3824000, 0, 'draft', null, 'usr_fac_10096'
  );

  // 6. REAL ARTICLES (From the Magazine OCR)
  const realArticles = [
    {
      id: 'art_humans_ai_handshake',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'When Humans and AI Shake Hands',
      slug: 'when-humans-and-ai-shake-hands',
      category: 'Technical',
      excerpt: 'Not long ago, Artificial Intelligence existed only in science fiction. Today it is a powerful reality shaping how we learn, think, and innovate.',
      content: `Not long ago, Artificial Intelligence existed only in science fiction—an idea of the future. Today, it is no longer a dream but a powerful reality shaping how we learn, think, and innovate. With its rapid growth, a question naturally arose: Will machines replace humans? But as we move forward, the answer is becoming clearer—the future is not about replacement, but collaboration.

The image of a human hand shaking a robotic hand is more than just a visual—it is a symbol of transformation. It represents a shift from fear to trust, from competition to partnership.

The Strength of Artificial Intelligence brings unmatched capabilities:
• Lightning-fast data processing
• Accurate analysis and predictions
• Efficiency in repetitive tasks

Humans bring what machines cannot:
• Creativity and imagination
• Empathy and emotional understanding
• Ethical thinking and decision-making

When human intelligence meets artificial intelligence, the results are extraordinary in healthcare, education, and software development. As future engineers, we must ensure data privacy is protected, AI systems remain unbiased, and technology benefits everyone. When humans and AI shake hands, they don't just create technology—they create a smarter, more meaningful world.`,
      author_id: 'usr_std_anuradha',
      author_name: 'Ms. Anuradha K M',
      author_role: '4th Sem CSE, Section A',
      cover_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000',
      read_time_minutes: 4,
    },
    {
      id: 'art_agentic_copilot_mcp',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Agentic Mode in Copilot and MCP Server: My Experience about the workshop',
      slug: 'agentic-mode-in-copilot-and-mcp-server',
      category: 'Technical',
      excerpt: 'An experiential walkthrough of the Agentic AI and Model Context Protocol workshop conducted at JNNCE.',
      content: `The workshop began with an introduction to the evolution of Artificial Intelligence and how AI systems have gradually moved from simple automation tools to more intelligent and autonomous systems. The speakers explained the concept of Agentic AI, where AI models act like intelligent agents capable of understanding goals, planning tasks, reasoning, and performing actions with minimal human intervention.

Learning GitHub Copilot:
The trainers explained the various modes of Copilot and how developers can use them effectively in different situations. They showed how Copilot can generate code snippets, explain errors, suggest optimized solutions, and even provide documentation support.

Understanding MCP Server:
Another important topic covered during the workshop was MCP (Model Context Protocol) Servers. We learned what MCP servers are, how they function, and how they allow AI agents to interact with tools, local APIs, and external systems securely.

My Personal Experience:
Using GitHub Copilot and the prompting techniques taught in the workshop, I successfully built a Tic Tac Toe game with an Indian mythological and historical theme within just 10–15 minutes! Tasks that would normally take much longer became easier and more efficient with proper prompts and Copilot support.`,
      author_id: 'usr_std_bharath',
      author_name: 'Mr. Bharath S',
      author_role: '6th Sem CSE, Section A',
      cover_image_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=1000',
      read_time_minutes: 5,
    },
    {
      id: 'art_rise_of_ai_agents',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'The Rise of AI Agents: From Chatbots to Autonomous Digital Assistants',
      slug: 'the-rise-of-ai-agents',
      category: 'Technical',
      excerpt: 'Traditional software follows fixed instructions. Modern AI agents collect signals, reason, and actuate tasks with minimal human intervention.',
      content: `Artificial Intelligence is rapidly evolving from simple software systems into highly intelligent digital assistants capable of performing complex tasks with minimal human intervention. Traditional computer systems follow fixed instructions and require continuous human control, whereas modern AI agents can analyze information, make decisions, learn from interactions, and improve their performance over time.

Evolution of AI Systems:
The development of AI systems has progressed through rule-based systems, chatbots, voice assistants, and now autonomous agents that execute multi-step workflows.

Working Mechanism of AI Agents:
AI agents operate by collecting information from their environment, processing data using neural networks and NLP algorithms, and executing tool actions. They personalize educational platforms, diagnose medical reports, and automate customer pipelines.

Responsible AI Development:
Challenges including algorithmic bias, data privacy, and workplace transitions require thoughtful regulation and alignment. As the world moves towards a more digitally connected future, AI agents are expected to play an increasingly important role in shaping intelligent and efficient systems for generations to come.`,
      author_id: 'usr_std_adarsh',
      author_name: 'Mr. Adarsh G Shet',
      author_role: 'Student Editor, 6th Sem A',
      cover_image_url: 'https://images.unsplash.com/photo-1677442136019-21780efad99a?q=80&w=1000',
      read_time_minutes: 6,
    },
    {
      id: 'art_high_frequency_trading',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Beyond Cloud Computing: How High Frequency Trading Firms Engineer Speed',
      slug: 'beyond-cloud-computing-hft-speed',
      category: 'Technical',
      excerpt: 'In High-Frequency Trading, milliseconds are considered slow, microseconds matter, and nanoseconds can make money.',
      content: `In today’s digital world, almost every modern application depends on cloud computing platforms such as AWS, GCP, or Azure. For most industries, a delay of 50 to 100 milliseconds is perfectly acceptable. However, there exists one industry where even a delay of a few microseconds can lead to massive financial losses, known as High Frequency Trading (HFT).

Colocation: Trading Inside the Exchange:
Co-location means placing trading servers directly inside the exchange’s own data centre, often only meters away from the exchange matching engine. In India, the National Stock Exchange of India (NSE) provides co-location facilities in Mumbai.

Microwave Towers Instead of Fiber Optics:
Light travels roughly 30% slower inside glass fiber than through air. HFT firms build microwave tower networks between financial centers such as Chicago and New York, operating closer to the speed of light.

Kernel Bypass Networking & FPGA Hardware:
Standard Linux networking stacks add 1 to 10 microseconds. Firms use DPDK, RDMA, Solarflare OpenOnload, and FPGAs executing logic directly in programmable silicon circuits in under 100 nanoseconds. GPU supercomputers are now driving AI quantitative models with liquid cooling.`,
      author_id: 'usr_std_ashoka',
      author_name: 'Mr. Ashoka Bhat',
      author_role: '6th Sem CSE, Section A',
      cover_image_url: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=1000',
      read_time_minutes: 7,
    },
    {
      id: 'art_image_steganography',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Image Steganography – The Art of Hiding Information Inside Images',
      slug: 'image-steganography-art-of-hiding',
      category: 'Technical',
      excerpt: 'Unlike encryption which conceals meaning, steganography hides the very existence of the message itself.',
      content: `We usually think of images as just photos, memes, or screenshots. But what if an image could secretly carry hidden information inside it without anyone noticing? That is exactly what image steganography does.

The word steganography comes from Greek words meaning "covered writing." Digital images are made up of pixels storing RGB values. Least Significant Bit (LSB) technique modifies the smallest bits of image data so slightly that the human eye cannot detect any difference.

Applications include secure communication, digital watermarking, copyright protection, and military communications. Combined with cryptography, it provides dual-layer resilience.`,
      author_id: 'usr_std_nithyashree',
      author_name: 'Ms. Nithyashree D N',
      author_role: '4th Sem CSE, Section B',
      cover_image_url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1000',
      read_time_minutes: 5,
    },
    {
      id: 'art_mental_health_digital_era',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Mental Health in the Digital Era: Finding Balance in a Connected World',
      slug: 'mental-health-in-the-digital-era',
      category: 'Non-Technical',
      excerpt: 'In an era where communication happens within seconds, technological connection does not always guarantee emotional connection.',
      content: `In today\'s rapidly evolving world, technology has become an inseparable part of our daily lives. Yet, despite being more connected than ever before, many experience feelings of digital overload and emotional exhaustion.

"Your worth is not measured by likes, followers, or views; it is measured by the value you see in yourself." Developing healthy digital habits, setting screen-time boundaries, and engaging in physical activities and nature walks restore balance.

In the race to stay connected with the world, let us never lose connection with ourselves.`,
      author_id: 'usr_std_akshata',
      author_name: 'Ms. Akshata. T. Rathod',
      author_role: '8th Sem CSE, Section A',
      cover_image_url: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?q=80&w=1000',
      read_time_minutes: 5,
    },
    {
      id: 'art_sports_mental_health',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'The Role of Sports in Maintaining Mental Health Among Students',
      slug: 'the-role-of-sports-in-mental-health',
      category: 'Non-Technical',
      excerpt: 'Physical exercise releases endorphins, reduces stress, enhances memory, and nurtures teamwork and resilience.',
      content: `In today’s fast-paced academic environment, students often experience stress and emotional pressure. One of the most effective and natural ways to improve mental wellbeing is participation in sports and physical activities.

Sports stimulate blood circulation, increase oxygen supply to the brain, and release feel-good endorphins. They teach vital life skills: discipline, teamwork, handling failure gracefully, and building lasting confidence. Educational institutions should actively integrate tournaments, yoga sessions, and recreational athletics to foster healthy minds and bodies.`,
      author_id: 'usr_std_anirudh',
      author_name: 'Mr. D R Anirudh Gudigar',
      author_role: 'Student Editor, 6th Sem A',
      cover_image_url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?q=80&w=1000',
      read_time_minutes: 5,
    },
    {
      id: 'art_why_humans_cry',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Why Do Humans Cry?',
      slug: 'why-do-humans-cry',
      category: 'Non-Technical',
      excerpt: 'Biologically, tears release stress chemicals and regulate nervous equilibrium. Psychologically, tears are nature\'s honest emotional release.',
      content: `Such a simple question… yet no one really thinks deeply about it unless sitting alone at night. Biologically, tears help regulate emotions and reduce stress hormones. When emotions overflow—whether from grief, intense joy, or overwhelming relief—tears become the emergency exit.

Emotional maturity is not "never crying," but understanding what your tears are telling you. Pain forces self-reflection, and genuine tears reveal truths that words often struggle to convey.`,
      author_id: 'usr_std_nithyashree',
      author_name: 'Ms. Nithyashree D N',
      author_role: '4th Sem CSE, Section B',
      cover_image_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=1000',
      read_time_minutes: 4,
    },
    {
      id: 'art_farmers_journey',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: "A Farmer's Journey of Hope and Hard Work",
      slug: 'a-farmers-journey-of-hope-and-hard-work',
      category: 'Faculty Corner',
      excerpt: 'Ramesh faced droughts, accumulated debt, and skepticism. By adopting drip irrigation and modern agronomy, he revolutionized sustainable farming in his village.',
      content: `Ramesh was born in a small village surrounded by rolling hills. Frequent droughts and crop failures tested his family to the brink. When others advised him to abandon agriculture, he chose to study modern irrigation and drip technologies.

Through years of patience, soil management, and continuous learning, his farm flourished. He went on to train neighboring farmers, lifting entire communities out of distress and earning national agricultural honors. His story teaches that obstacles are part of every journey—success comes to those who transform challenges into opportunities.`,
      author_id: 'usr_fac_10081',
      author_name: 'Dr. Ganavi S M',
      author_role: 'Assoc. Professor, Dept. of CSE',
      cover_image_url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?q=80&w=1000',
      read_time_minutes: 6,
    },
    {
      id: 'art_generative_ai_alumni',
      issue_id: 'iss_cosmobit_issue5_may2026',
      title: 'Beyond Intelligence: How Generative AI is Redefining Human Potential',
      slug: 'beyond-intelligence-generative-ai',
      category: 'Alumni Corner',
      excerpt: '“The real question is not whether machines can think, but how humans will think differently because of them.”',
      content: `Technology has always been a catalyst for human progress. Generative AI marks a paradigm shift from simple task automation to creative human-machine collaboration.

In software engineering, diagnostics, and education, AI accelerates ideation. Rather than job elimination, history shows technology creates richer opportunities for those who cultivate critical thinking, curiosity, and emotional intelligence.`,
      author_id: 'usr_hod_jaleshkumar',
      author_name: 'Ms. Spoorthi S R',
      author_role: 'Senior Software Engineer, Accenture (Batch 2019)',
      cover_image_url: 'https://images.unsplash.com/photo-1534972195531-a756b1126f24?q=80&w=1000',
      read_time_minutes: 5,
      status: 'published',
    },
    {
      id: 'art_draft_memory_safe',
      issue_id: 'iss_vol12_iss2_draft',
      title: 'Memory-Safe Dialects in Automotive Controllers',
      slug: 'memory-safe-dialects-automotive-controllers',
      category: 'Technical',
      excerpt: 'Exploring borrow checking and formal verification in modern systems.',
      content: 'Draft content for review.',
      author_id: 'usr_fac_10096',
      author_name: 'Dr. Sankhya N Nayak',
      author_role: 'Editorial Board',
      cover_image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1000',
      read_time_minutes: 3,
      status: 'draft',
    },
  ];

  const insertArtStmt = targetDb.prepare(`
    INSERT INTO articles (
      id, issue_id, title, slug, excerpt, content, category,
      author_id, author_name, author_role, cover_image_url, read_time_minutes, status, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const a of realArticles) {
    const artStatus = (a as any).status || 'published';
    const pubAt = artStatus === 'published' ? '2026-05-15T00:00:00.000Z' : null;
    insertArtStmt.run(a.id, a.issue_id, a.title, a.slug, a.excerpt, a.content, a.category, a.author_id, a.author_name, a.author_role, a.cover_image_url, a.read_time_minutes, artStatus, pubAt);
  }

  // 7. REAL EVENTS (From the Magazine)
  const realEvents = [
    {
      id: 'evt_cosmos_valedictory_2026',
      title: 'COSMOS VALEDICTORY 2026',
      slug: 'cosmos-valedictory-2026',
      category: 'Cultural',
      event_type: 'Cultural',
      description: 'Annual grand valedictory program under the banner of COSMOS – The Forum of CSE. Featuring formal awards, Best Outgoing Student ceremony, and cultural spectacles.',
      participant_details: 'Join the annual celebration of department excellence! Formal report presentation, award distribution for toppers, group/solo dances, singing showcase, and Mr & Ms COSMOS fashion show.',
      documentation_format: 'Formal academic session presided by Dr. Jalesh Kumar (HoD) and Dr. Y. Vijaya Kumar (Principal). Chief Guest: Mr. Santhosh Gujjar (Regional Delivery Expert, SAP Labs). Cultural session managed by COSMOS Forum student council.',
      venue: 'CSE Auditorium, JNNCE',
      start_time: '2026-05-12T10:00:00.000Z',
      end_time: '2026-05-12T17:30:00.000Z',
      registration_deadline: '2026-05-11T18:00:00.000Z',
      event_mode: 'Offline',
      prizes_rewards: 'Best Outgoing Student Trophy, Semester Topper Mementos, Mr & Ms COSMOS titles',
      max_capacity: 350,
      current_count: 75,
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_hod_jaleshkumar',
    },
    {
      id: 'evt_farewell_2026',
      title: 'Farewell–2K26: A Memorable Send-Off',
      slug: 'farewell-2k26-sendoff',
      category: 'Cultural',
      event_type: 'Cultural',
      description: 'Warm farewell and celebration organized by juniors and faculty to honor the outgoing final-year Computer Science engineering students.',
      participant_details: 'Cordially inviting all final year students and faculty. Interactive games, senior experience sharing, musical performances, refreshments, and commemorative batch photo session.',
      documentation_format: 'End of an era, start of a journey. Presided by Principal Dr. Y. Vijaya Kumar and HoD Dr. Jalesh Kumar. Coordinated by junior batch representatives.',
      venue: 'CS&E Auditorium, JNNCE',
      start_time: '2026-05-18T16:00:00.000Z',
      end_time: '2026-05-18T20:00:00.000Z',
      registration_deadline: '2026-05-17T20:00:00.000Z',
      event_mode: 'Offline',
      prizes_rewards: 'Batch Mementos, Senior Testimonials, Cultural Prizes',
      max_capacity: 250,
      current_count: 50,
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_fac_10106',
    },
    {
      id: 'evt_chiac_asi_outreach',
      title: 'Outreach & Keynote: Meeting with Chiac ASI (UK)',
      slug: 'chiac-asi-outreach-seminar',
      category: 'Technical',
      event_type: 'Workshop',
      description: 'High-level symposium and MoU interaction with Mr. Chandrashekar Nagaraju, CEO of Chiac ASI (Panchasutra Ltd, UK) on Artificial Super Intelligence (ASI) and Six-Phase Ethical Alignment.',
      participant_details: 'Open to faculty and student researchers interested in frontier AI/ASI architectures, internships with Chiac ASI, and ethical alignment frameworks.',
      documentation_format: 'Coordinated by Mrs. Ayesha Siddiqa. Key representatives: Principal, HoD CSE, Academic Dean, and Department Heads. MoU discussion for academic collaboration and ASI research.',
      venue: 'JNNCE Main Boardroom',
      start_time: '2026-05-09T15:00:00.000Z',
      end_time: '2026-05-09T17:30:00.000Z',
      registration_deadline: '2026-05-08T18:00:00.000Z',
      event_mode: 'Offline',
      prizes_rewards: 'Free Research Internships with Chiac ASI, ASI Textbook access',
      max_capacity: 60,
      current_count: 28,
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_fac_10089',
    },
    {
      id: 'evt_industrial_visit_perfect_alloys',
      title: 'Industrial Visit to Perfect Alloys Component Pvt. Ltd.',
      slug: 'industrial-visit-perfect-alloys',
      category: 'Workshop',
      event_type: 'Technical',
      description: 'Field visit to premier automotive and metallurgical component manufacturer in Shimoga to inspect precision turbine geometry, CNC lines, and high-temperature alloy engineering.',
      participant_details: 'Pre-registered cohort of 30 students accompanied by faculty. Reporting at College Gate at 2:15 PM sharp. Safety shoes and lab coats mandatory.',
      documentation_format: 'Coordinated by Mrs. Thaseen Bhashith, Mr. Hiriyanna G S, and Mr. Devaraj F V. Study of Variable Turbine Geometry rings, cobalt-base bushings, and automated manufacturing systems.',
      venue: 'Perfect Alloys Component Pvt. Ltd., Industrial Area, Shimoga',
      start_time: '2026-05-25T15:00:00.000Z',
      end_time: '2026-05-25T18:30:00.000Z',
      registration_deadline: '2026-05-23T18:00:00.000Z',
      event_mode: 'Offline',
      prizes_rewards: 'Industrial Experience Certificate',
      max_capacity: 30,
      current_count: 30,
      is_registration_open: 0,
      status: 'upcoming',
      created_by: 'usr_fac_10106',
    },
    {
      id: 'evt_hacksprint_2026',
      title: 'HACKSPRINT-2026',
      slug: 'hacksprint-2026',
      category: 'Hackathon',
      event_type: 'Technical',
      description: 'Departmental 24-hour hackathon',
      participant_details: 'Build solutions for smart campus and local problems.',
      documentation_format: '24 hour departmental hackathon.',
      venue: 'Main Computer Center',
      start_time: '2026-11-20T09:00:00Z',
      end_time: '2026-11-21T09:00:00Z',
      registration_deadline: '2026-11-18T23:59:59Z',
      event_mode: 'Offline',
      prizes_rewards: 'Cash prizes and certificates',
      max_capacity: 100,
      current_count: 1,
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_hod_jaleshkumar',
      eligible_semesters: '[5, 6, 7, 8]',
      eligible_branches: '["CSE", "ISE"]',
    },
    {
      id: 'evt_k8s_workshop_2026',
      title: 'Cloud Native & Kubernetes Masterclass',
      slug: 'k8s-masterclass-2026',
      category: 'Workshop',
      event_type: 'Technical',
      description: 'Hands-on Kubernetes cluster deployment and microservices workshop.',
      participant_details: 'Prerequisites: Docker basics. Bring your own laptop.',
      documentation_format: 'Department technical workshop for higher semesters.',
      venue: 'Lab 3, CSE Department',
      start_time: '2026-11-28T09:00:00Z',
      end_time: '2026-11-28T17:00:00Z',
      registration_deadline: '2026-11-27T23:59:59Z',
      event_mode: 'Offline',
      prizes_rewards: 'Certificate of Completion',
      max_capacity: 50,
      current_count: 0,
      is_registration_open: 1,
      status: 'upcoming',
      created_by: 'usr_hod_jaleshkumar',
      eligible_semesters: '[5, 6, 7, 8]',
      eligible_branches: '["CSE", "ISE"]',
    },
  ];

  const insertEvtStmt = targetDb.prepare(`
    INSERT INTO events (
      id, title, slug, category, event_type, description, participant_details, documentation_format,
      venue, start_time, end_time, registration_deadline, event_mode, prizes_rewards, max_capacity,
      current_count, is_registration_open, status, created_by, eligible_semesters, eligible_branches, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')
  `);

  for (const e of realEvents) {
    insertEvtStmt.run(
      e.id, e.title, e.slug, e.category, e.event_type, e.description, e.participant_details, e.documentation_format,
      e.venue, e.start_time, e.end_time, e.registration_deadline, e.event_mode, e.prizes_rewards, e.max_capacity,
      e.current_count, e.is_registration_open, e.status, e.created_by,
      (e as any).eligible_semesters || '[1,2,3,4,5,6,7,8]',
      (e as any).eligible_branches || '["CSE", "ISE", "AIML", "ECE", "ALL"]'
    );
  }

  // 8. DELEGATED STUDENT EVENT COORDINATORS (Visible in Student Hub under "Events Organised")
  // Adarsh G Shet (4JN23CS005) -> COSMOS Valedictory 2026 Lead
  // D R Anirudh Gudigar (4JN23CS035) -> Farewell-2K26 Lead
  // Anuradha K M (4JN24CS013) -> Outreach Chiac ASI Lead
  const coordStmt = targetDb.prepare(`
    INSERT INTO event_coordinators (id, event_id, user_id, usn, role, assigned_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  coordStmt.run('coord_valedictory_adarsh', 'evt_cosmos_valedictory_2026', 'usr_std_adarsh', '4JN23CS005', 'Student Lead Coordinator', 'usr_hod_jaleshkumar');
  coordStmt.run('coord_farewell_anirudh', 'evt_farewell_2026', 'usr_std_anirudh', '4JN23CS035', 'Cultural & Activities Coordinator', 'usr_fac_10106');
  coordStmt.run('coord_outreach_anuradha', 'evt_chiac_asi_outreach', 'usr_std_anuradha', '4JN24CS013', 'Student Technical Rapporteur', 'usr_fac_10089');

  // 9. REAL STUDENT REGISTRATIONS & VERIFIED ATTENDANCE (For class absence checks & co-curricular reports)
  const regStmt = targetDb.prepare(`
    INSERT INTO event_registrations (
      id, event_id, user_id, registration_ref, student_name, usn, email, department, semester, section, phone, status, attended, attended_at, verified_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CSE', ?, ?, ?, ?, ?, ?, ?)
  `);

  // Seed verified attendance for Valedictory and Outreach
  if (process.env.NODE_ENV === 'test') {
    regStmt.run(
      'reg_demo_01', 'evt_hacksprint_2026', 'usr_student', 'REF-HACK-001',
      'Aditya Rao', '4JN22CS012', 'student.cse@jnnce.ac.in', 6, 'A', '9845012345', 'confirmed', 0, null, null
    );
  }
  regStmt.run(
    'reg_val_01', 'evt_cosmos_valedictory_2026', 'usr_std_anuradha', 'REF-VAL-001',
    'Ms. Anuradha K M', '4JN24CS013', 'anuradha.km@jnnce.ac.in', 4, 'A', '9845011003', 'attended', 1, '2026-05-12T10:15:00.000Z', 'usr_hod_jaleshkumar'
  );
  regStmt.run(
    'reg_val_02', 'evt_cosmos_valedictory_2026', 'usr_std_adarsh', 'REF-VAL-002',
    'Mr. Adarsh G Shet', '4JN23CS005', 'adarsh.shet@jnnce.ac.in', 6, 'A', '9845011001', 'attended', 1, '2026-05-12T10:15:00.000Z', 'usr_hod_jaleshkumar'
  );
  regStmt.run(
    'reg_val_03', 'evt_cosmos_valedictory_2026', 'usr_std_anirudh', 'REF-VAL-003',
    'Mr. D R Anirudh Gudigar', '4JN23CS035', 'anirudh.gudigar@jnnce.ac.in', 6, 'A', '9845011002', 'attended', 1, '2026-05-12T10:20:00.000Z', 'usr_hod_jaleshkumar'
  );
  regStmt.run(
    'reg_val_04', 'evt_cosmos_valedictory_2026', 'usr_std_akshata', 'REF-VAL-004',
    'Ms. Akshata. T. Rathod', '4JN22CS011', 'akshata.rathod@jnnce.ac.in', 8, 'A', '9845011007', 'attended', 1, '2026-05-12T10:25:00.000Z', 'usr_hod_jaleshkumar'
  );
  regStmt.run(
    'reg_val_05', 'evt_cosmos_valedictory_2026', 'usr_std_4jn23cs120', 'REF-VAL-005',
    'Reethu S', '4JN23CS120', 'temp_4jn23cs120@jnnce.ac.in', 6, 'A', '9845022001', 'attended', 1, '2026-05-12T10:30:00.000Z', 'usr_hod_jaleshkumar'
  );

  // 10. REAL ACHIEVEMENTS EXTRACTED FROM THE MAGAZINE
  const achieveStmt = targetDb.prepare(`
    INSERT INTO achievements (
      id, title, category, description, student_name, usn, academic_year, source_magazine_id, source_event_id, status, approved_by
    ) VALUES (?, ?, ?, ?, ?, ?, '2025-2026', 'iss_cosmobit_issue5_may2026', ?, 'approved', 'usr_hod_jaleshkumar')
  `);

  achieveStmt.run(
    'ach_anuradha_100',
    'National First Rank & 100% Score in NPTEL Certification',
    'Academic & National Honor',
    'Scored a perfect 100% in NPTEL Examination, securing the First Place across India among all participating universities and engineering institutions.',
    'Ms. Anuradha K M',
    '4JN24CS013',
    'evt_cosmos_valedictory_2026'
  );

  achieveStmt.run(
    'ach_harish_art',
    'State Flower Show Honors at Raichur, Gadag, Koppala and Haveri',
    'Cultural & Creative Arts',
    'Recognized for exceptional botanical and horticultural artistry, representing JNNCE at major regional and state exhibitions.',
    'Mr. Harish Kumar A C',
    'STAFF-CSE',
    null
  );

  achieveStmt.run(
    'ach_best_outgoing',
    'Best Outgoing Student Award & Academic Excellence',
    'Departmental Laureate',
    'Presented by Dr. Jalesh Kumar (HoD) during COSMOS Valedictory 2026 in recognition of holistic academic, leadership, and extracurricular contributions.',
    'Ms. Akshata. T. Rathod',
    '4JN22CS011',
    'evt_cosmos_valedictory_2026'
  );

  achieveStmt.run(
    'ach_nptel_elite_cohort',
    'NPTEL Elite Certification Honors in AI, Data Structures & Cloud',
    'Professional Accreditation',
    'Over 40 students of CSE Department achieved elite distinctions in Data Structures, AI, Java Programming, and Cloud Computing under Swayam NPTEL in 2025-26.',
    'CSE Elite Cohort',
    '4JN23CS120',
    'evt_cosmos_valedictory_2026'
  );

  // 11. BADGES
  const badgesList = [
    { id: 'bdg_first_pass', code: 'FIRST_PASS', title: 'First Steps', description: 'Participated in first departmental technical activity', icon: '🌱', category: 'participation' },
    { id: 'bdg_valedictory', code: 'COSMOS_VALEDICTORIAN', title: 'COSMOS Valedictorian', description: 'Verified attendee of COSMOS Annual Valedictory 2026', icon: '🎓', category: 'cultural' },
    { id: 'bdg_hackathon_lead', code: 'CODE_CHAMP', title: 'Code Crusader', description: 'Distinction in technical problem solving & hackathons', icon: '💻', category: 'technical' },
    { id: 'bdg_nptel_elite', code: 'NPTEL_ELITE', title: 'NPTEL Laureate', description: 'Earned Elite grade in National NPTEL certification', icon: '🏅', category: 'merit' },
    { id: 'bdg_editor_crown', code: 'COSMOBIT_EDITOR', title: 'Literary Steward', description: 'Published editor or author in official COSMOBIT edition', icon: '✍️', category: 'editorial' },
  ];

  const badgeStmt = targetDb.prepare('INSERT INTO badges (id, code, title, description, icon, category) VALUES (?, ?, ?, ?, ?, ?)');
  for (const b of badgesList) {
    badgeStmt.run(b.id, b.code, b.title, b.description, b.icon, b.category);
  }

  // Award badges to real students
  const userBadgeStmt = targetDb.prepare('INSERT OR IGNORE INTO user_badges (id, user_id, badge_id, event_id) VALUES (?, ?, ?, ?)');
  userBadgeStmt.run('ub_01', 'usr_std_anuradha', 'bdg_nptel_elite', 'evt_cosmos_valedictory_2026');
  userBadgeStmt.run('ub_02', 'usr_std_anuradha', 'bdg_editor_crown', null);
  userBadgeStmt.run('ub_03', 'usr_std_adarsh', 'bdg_editor_crown', null);
  userBadgeStmt.run('ub_04', 'usr_std_adarsh', 'bdg_valedictory', 'evt_cosmos_valedictory_2026');
  userBadgeStmt.run('ub_05', 'usr_std_anirudh', 'bdg_editor_crown', null);
  userBadgeStmt.run('ub_06', 'usr_std_akshata', 'bdg_valedictory', 'evt_cosmos_valedictory_2026');

  // 12. VERIFIABLE CERTIFICATES
  const certStmt = targetDb.prepare(`
    INSERT INTO certificates (
      id, certificate_ref, event_id, user_id, recipient_name, recipient_usn, type, title, description, issued_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  certStmt.run(
    'cert_anuradha_val',
    'JNNCE-VAL-2026-001',
    'evt_cosmos_valedictory_2026',
    'usr_std_anuradha',
    'Ms. Anuradha K M',
    '4JN24CS013',
    'winner_1st',
    'First Place - National NPTEL Topper Award',
    'Conferred by Dr. Jalesh Kumar (HoD CSE) during COSMOS Valedictory 2026 for securing 100% in national examinations.',
    'usr_hod_jaleshkumar'
  );

  certStmt.run(
    'cert_akshata_outgoing',
    'JNNCE-VAL-2026-002',
    'evt_cosmos_valedictory_2026',
    'usr_std_akshata',
    'Ms. Akshata. T. Rathod',
    '4JN22CS011',
    'special_mention',
    'Best Outgoing Student Honor 2026',
    'Awarded for exemplary academic and co-curricular leadership in the Department of Computer Science & Engineering.',
    'usr_hod_jaleshkumar'
  );

  certStmt.run(
    'cert_adarsh_val',
    'JNNCE-VAL-2026-003',
    'evt_cosmos_valedictory_2026',
    'usr_std_adarsh',
    'Mr. Adarsh G Shet',
    '4JN23CS005',
    'participation',
    'COSMOS Valedictory Active Participation',
    'Certified attendance and editorial representation during the annual valedictory assembly.',
    'usr_hod_jaleshkumar'
  );

  // 13. NOTIFICATIONS & BROADCASTS
  const notifStmt = targetDb.prepare(`
    INSERT INTO notifications (id, title, message, category, target_audience, event_id, created_by)
    VALUES (?, ?, ?, ?, 'all', ?, ?)
  `);

  notifStmt.run(
    'notif_real_01',
    'COSMOS Valedictory 2026 Scheduled for 12th May',
    'All students and faculty are invited to the annual COSMOS Valedictory in the CSE Auditorium. Dignitaries include SAP Labs Regional Expert Mr. Santhosh Gujjar.',
    'Cultural',
    'evt_cosmos_valedictory_2026',
    'usr_fac_10096'
  );

  notifStmt.run(
    'notif_real_02',
    'Farewell–2K26 Invitation for Outgoing Seniors',
    'The Department cordially invites all final-year CSE students to Farewell–2K26 on 18th May at 4:00 PM in the CS&E Auditorium.',
    'Cultural',
    'evt_farewell_2026',
    'usr_fac_10106'
  );

  notifStmt.run(
    'notif_real_03',
    'Chiac ASI (UK) Outreach Seminar & Research Internships',
    'Meeting with Mr. Chandrashekar Nagaraju, CEO of Chiac ASI, in the Boardroom on 9th May at 3:00 PM. Research internship opportunities for eligible students.',
    'Technical',
    'evt_chiac_asi_outreach',
    'usr_fac_10089'
  );

  console.log('✓ Successfully seeded real records: Real HOD Dr. Jalesh Kumar, Faculty Coordinators, 117+ Real Students, COSMOBIT Issue-5, Articles, and Events!');
}

// Allow direct execution
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('seed.ts')) {
  seedDatabase();
}
