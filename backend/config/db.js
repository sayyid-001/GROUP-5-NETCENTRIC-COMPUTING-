const mysql = require('mysql2/promise');

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Student', 'Admin') NOT NULL DEFAULT 'Student',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email),
    INDEX idx_users_role (role)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS venues (
    venue_id INT AUTO_INCREMENT PRIMARY KEY,
    venue_name VARCHAR(120) NOT NULL,
    location VARCHAR(200) NOT NULL,
    capacity INT NULL,
    availability_status ENUM('Available', 'Maintenance', 'Unavailable') NOT NULL DEFAULT 'Available',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_venues_name (venue_name),
    INDEX idx_venues_status (availability_status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS events (
    event_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    event_type ENUM('Seminar', 'Defense') NOT NULL,
    description TEXT,
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    venue_id INT NOT NULL,
    created_by INT NOT NULL,
    status ENUM('Scheduled', 'Cancelled') NOT NULL DEFAULT 'Scheduled',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_events_venue
      FOREIGN KEY (venue_id) REFERENCES venues(venue_id)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_events_creator
      FOREIGN KEY (created_by) REFERENCES users(user_id)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_events_time_order
      CHECK (end_time > start_time),
    INDEX idx_events_venue_date_status (venue_id, event_date, status),
    INDEX idx_events_date_status (event_date, status),
    INDEX idx_events_type (event_type)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS event_assignments (
    assignment_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    student_id INT NOT NULL,
    project_title VARCHAR(255) NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_assignments_event
      FOREIGN KEY (event_id) REFERENCES events(event_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_assignments_student
      FOREIGN KEY (student_id) REFERENCES users(user_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE KEY uq_event_student (event_id, student_id),
    INDEX idx_assignments_student (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS reminders (
    reminder_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    user_id INT NOT NULL,
    message VARCHAR(500) NOT NULL,
    reminder_date DATE NOT NULL,
    reminder_period VARCHAR(64) NOT NULL DEFAULT 'upcoming_24h',
    status ENUM('Pending', 'Displayed', 'Read') NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reminders_event
      FOREIGN KEY (event_id) REFERENCES events(event_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_reminders_user
      FOREIGN KEY (user_id) REFERENCES users(user_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE KEY uq_reminder_dedup (event_id, user_id, reminder_period),
    INDEX idx_reminders_user_status (user_id, status),
    INDEX idx_reminders_date (reminder_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

function hasExplicitDbConfig() {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.MYSQL_URL ||
      process.env.MYSQL_PUBLIC_URL ||
      process.env.JAWSDB_URL ||
      process.env.CLEARDB_DATABASE_URL ||
      process.env.DB_HOST ||
      process.env.MYSQLHOST
  );
}

/**
 * Formats MySQL / Node AggregateError instances into a readable message.
 */
function formatErrorMessage(err) {
  if (!err) return 'Unknown error';
  if (err.message) return err.message;
  if (Array.isArray(err.errors) && err.errors.length > 0) {
    return err.errors.map((e) => e.message || e.code || String(e)).join('; ');
  }
  return err.code || String(err);
}

/**
 * Builds MySQL connection options supporting local DB_* variables as well as
 * Railway, Heroku (JawsDB/ClearDB), and generic DATABASE_URL / MYSQL* variables.
 */
function buildDbConfig() {
  const connectionUrl =
    process.env.DATABASE_URL ||
    process.env.MYSQL_URL ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.JAWSDB_URL ||
    process.env.CLEARDB_DATABASE_URL;

  const baseConfig = {
    dateStrings: ['DATE', 'TIME'],
  };

  let sslRequested = process.env.DB_SSL === 'true';

  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    const sslParam =
      parsed.searchParams.get('ssl') || parsed.searchParams.get('ssl-mode') || '';
    if (/^(true|1|required|verify_ca|verify_identity)$/i.test(sslParam)) {
      sslRequested = true;
    }

    baseConfig.host = parsed.hostname;
    baseConfig.port = Number(parsed.port) || 3306;
    baseConfig.user = decodeURIComponent(parsed.username);
    baseConfig.password = decodeURIComponent(parsed.password);
    baseConfig.database = parsed.pathname.replace(/^\//, '') || 'seminar_scheduler';
  } else {
    baseConfig.host = process.env.DB_HOST || process.env.MYSQLHOST || 'localhost';
    baseConfig.port = Number(process.env.DB_PORT || process.env.MYSQLPORT) || 3306;
    baseConfig.user = process.env.DB_USER || process.env.MYSQLUSER || 'root';
    baseConfig.password = process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '';
    baseConfig.database =
      process.env.DB_NAME || process.env.MYSQLDATABASE || 'seminar_scheduler';
  }

  if (sslRequested) {
    baseConfig.ssl = {
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
    };
  }

  return baseConfig;
}

/**
 * Create a reusable MySQL connection pool using environment variables.
 * dateStrings: ['DATE', 'TIME'] prevents timezone shifts when serializing
 * DATE and TIME columns to JSON.
 */
const pool = mysql.createPool({
  ...buildDbConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Verify that the backend can connect to MySQL at startup.
 */
async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1');
    console.log('MySQL connection pool verified successfully.');
  } finally {
    connection.release();
  }
}

/**
 * Idempotently creates required application tables on fresh databases
 * without requiring CREATE DATABASE privileges.
 */
async function ensureDatabaseSchema(connectionOrPool = pool) {
  for (const statement of SCHEMA_STATEMENTS) {
    await connectionOrPool.query(statement);
  }
}

module.exports = {
  pool,
  buildDbConfig,
  hasExplicitDbConfig,
  testConnection,
  ensureDatabaseSchema,
  formatErrorMessage,
};

