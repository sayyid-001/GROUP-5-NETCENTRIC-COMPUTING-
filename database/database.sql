-- ============================================================================
-- Seminar and Defense Scheduler with Reminders (CSC4306)
-- Database Initialization Script for MySQL / MariaDB (XAMPP & MySQL Workbench)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS seminar_scheduler
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE seminar_scheduler;

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE
-- Stores both Student and Admin (Coordinator) accounts with bcrypt hashes.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('Student', 'Admin') NOT NULL DEFAULT 'Student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. VENUES TABLE
-- Stores rooms, halls, and labs where seminars and defenses take place.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS venues (
  venue_id INT AUTO_INCREMENT PRIMARY KEY,
  venue_name VARCHAR(120) NOT NULL,
  location VARCHAR(200) NOT NULL,
  capacity INT NULL,
  availability_status ENUM('Available', 'Maintenance', 'Unavailable') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_venues_name (venue_name),
  INDEX idx_venues_status (availability_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. EVENTS TABLE
-- Stores Seminar and Defense events. Cancelled events are retained for history.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. EVENT ASSIGNMENTS TABLE
-- Links one or more students to an event (supports project groups).
-- Prevents assigning the same student twice to the same event.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_assignments (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. REMINDERS TABLE
-- Stores in-app reminder notices for assigned students.
-- Unique constraint prevents duplicate reminders per student/event/period.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reminders (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

