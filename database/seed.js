/**
 * Development Seed Script for Seminar and Defense Scheduler
 *
 * Inserts sample Coordinator/Admin, Students, Venues, Events (past, upcoming within 24h,
 * future, and cancelled), Event Assignments (including a multi-student defense group),
 * and Reminders using real bcrypt password hashes.
 *
 * Run from project root: node database/seed.js
 * Or from backend/:      node ../database/seed.js
 */

const path = require('path');
const { createRequire } = require('module');

// Resolve backend dependencies cleanly regardless of current working directory
const backendRequire = createRequire(path.resolve(__dirname, '../backend/package.json'));
const dotenv = backendRequire('dotenv');
const mysql = backendRequire('mysql2/promise');
const bcrypt = backendRequire('bcrypt');

dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

function formatDateOffset(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function seed() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'seminar_scheduler',
  });

  try {
    console.log('Connected to MySQL database:', process.env.DB_NAME || 'seminar_scheduler');

    const [existingUsers] = await connection.query('SELECT COUNT(*) AS count FROM users');
    if (existingUsers[0].count > 0) {
      console.log('Database already contains user records. Skipping duplicate seed.');
      console.log('Tip: To re-seed fresh sample data, truncate tables or drop/recreate the database first.');
      return;
    }

    const saltRounds = 10;
    const adminPasswordHash = await bcrypt.hash('Admin123!', saltRounds);
    const studentPasswordHash = await bcrypt.hash('Admin123!', saltRounds);

    // 1. Insert sample Coordinator/Admin and Student users
    const [adminRes] = await connection.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Dr. Amina Bello (Coordinator)', 'admin@uni.edu', adminPasswordHash, 'Admin']
    );
    const adminId = adminRes.insertId;

    const students = [
      ['Gfive Student', 'gfive@student.uni.ng'],
      ['Chidinma Okafor', 'chidinma.okafor@student.university.edu'],
      ['Daniel Adeyemi', 'daniel.adeyemi@student.university.edu'],
      ['Fatima Yusuf', 'fatima.yusuf@student.university.edu'],
    ];

    const studentIds = [];
    for (const [fullName, email] of students) {
      const [res] = await connection.query(
        'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [fullName, email, studentPasswordHash, 'Student']
      );
      studentIds.push(res.insertId);
    }

    // 2. Insert sample Venues
    const venuesData = [
      ['CS Seminar Room 101', 'Faculty of Computing, 1st Floor', 40, 'Available'],
      ['Main Auditorium Hall B', 'Senate & Lecture Complex, Ground Floor', 150, 'Available'],
      ['Net-Centric Lab 3', 'Computing Annex, 2nd Floor', 25, 'Available'],
      ['Conference Room 204', 'Academic Block C, 2nd Floor', 20, 'Maintenance'],
    ];

    const venueIds = [];
    for (const [name, location, capacity, status] of venuesData) {
      const [res] = await connection.query(
        'INSERT INTO venues (venue_name, location, capacity, availability_status) VALUES (?, ?, ?, ?)',
        [name, location, capacity, status]
      );
      venueIds.push(res.insertId);
    }

    // 3. Insert sample Events relative to today so reminders & past/upcoming views work immediately
    const today = formatDateOffset(0);
    const tomorrow = formatDateOffset(1);
    const nextWeek = formatDateOffset(5);
    const lastWeek = formatDateOffset(-4);

    const eventsData = [
      [
        'CSC4306 Final Year Project Defense - Group A',
        'Defense',
        'Oral defense and live system demonstration of the Seminar & Defense Scheduler project.',
        tomorrow,
        '09:00:00',
        '10:30:00',
        venueIds[0],
        adminId,
        'Scheduled',
      ],
      [
        'Cloud Security & Microservices Research Seminar',
        'Seminar',
        'Departmental research seminar covering zero-trust architectures in university networks.',
        tomorrow,
        '11:00:00',
        '12:30:00',
        venueIds[1],
        adminId,
        'Scheduled',
      ],
      [
        'AI Traffic Prediction Proposal Defense',
        'Defense',
        'Proposal defense with panel Q&A session. Arrive 15 minutes early with slides.',
        nextWeek,
        '14:00:00',
        '15:30:00',
        venueIds[2],
        adminId,
        'Scheduled',
      ],
      [
        'Academic Writing & Research Methodology Seminar',
        'Seminar',
        'Completed departmental seminar for final-year undergraduate researchers.',
        lastWeek,
        '10:00:00',
        '11:30:00',
        venueIds[0],
        adminId,
        'Scheduled',
      ],
      [
        'Legacy Distributed Systems Workshop (Cancelled)',
        'Seminar',
        'Cancelled due to venue maintenance. Students will be notified of the new slot.',
        today,
        '16:00:00',
        '17:30:00',
        venueIds[3],
        adminId,
        'Cancelled',
      ],
    ];

    const eventIds = [];
    for (const ev of eventsData) {
      const [res] = await connection.query(
        `INSERT INTO events
          (title, event_type, description, event_date, start_time, end_time, venue_id, created_by, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ev
      );
      eventIds.push(res.insertId);
    }

    // 4. Insert Event Assignments (including multiple students in a defense group)
    const assignmentsData = [
      // Group A Defense (tomorrow) -> 2 students in one project group
      [eventIds[0], studentIds[0], 'Seminar and Defense Scheduler with Reminders'],
      [eventIds[0], studentIds[1], 'Seminar and Defense Scheduler with Reminders'],
      // Research Seminar (tomorrow) -> student 1 & student 3
      [eventIds[1], studentIds[0], 'Zero-Trust Campus Wi-Fi Study'],
      [eventIds[1], studentIds[2], 'Microservices Gateway Benchmark'],
      // Proposal Defense (nextWeek) -> student 2 & student 4
      [eventIds[2], studentIds[1], 'Smart Campus Shuttle Forecasting'],
      [eventIds[2], studentIds[3], 'Edge Vision Traffic Classifier'],
      // Past Seminar -> student 1
      [eventIds[3], studentIds[0], null],
      // Cancelled Seminar -> student 1 & student 3
      [eventIds[4], studentIds[0], null],
      [eventIds[4], studentIds[2], null],
    ];

    for (const [eventId, studentId, projectTitle] of assignmentsData) {
      await connection.query(
        'INSERT INTO event_assignments (event_id, student_id, project_title) VALUES (?, ?, ?)',
        [eventId, studentId, projectTitle]
      );
    }

    // 5. Insert initial Reminder notices (cancelled notice + upcoming notice)
    await connection.query(
      `INSERT INTO reminders (event_id, user_id, message, reminder_date, reminder_period, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        eventIds[4],
        studentIds[0],
        'Notice: "Legacy Distributed Systems Workshop (Cancelled)" has been cancelled.',
        today,
        'cancelled',
        'Pending',
      ]
    );

    await connection.query(
      `INSERT INTO reminders (event_id, user_id, message, reminder_date, reminder_period, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        eventIds[4],
        studentIds[2],
        'Notice: "Legacy Distributed Systems Workshop (Cancelled)" has been cancelled.',
        today,
        'cancelled',
        'Pending',
      ]
    );

    console.log('Seed completed successfully!');
    console.log('Demo accounts (development only):');
    console.log('  Admin:   admin@uni.edu / Admin123!');
    console.log('  Student: gfive@student.uni.ng / Admin123!');
  } finally {
    await connection.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

