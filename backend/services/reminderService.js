const cron = require('node-cron');
const { pool } = require('../config/db');

function getReminderWindowHours() {
  const parsed = Number(process.env.REMINDER_WINDOW_HOURS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24;
}

/**
 * Formats HH:MM:SS to HH:MM for readable reminder notices.
 */
function shortTime(timeStr) {
  return String(timeStr || '').slice(0, 5);
}

/**
 * Scans for Scheduled events starting within the configured reminder window
 * (default: 24 hours) and inserts reminder records for assigned students.
 *
 * Uses a unique key (event_id, user_id, reminder_period) with INSERT IGNORE
 * so duplicate reminders are never created for the same student/event/period.
 *
 * @param {number|null} [targetStudentId] - Optional filter for a single student
 * @returns {Promise<number>} Number of newly inserted reminder rows
 */
async function syncUpcomingReminders(targetStudentId = null) {
  const windowHours = getReminderWindowHours();

  let sql = `
    SELECT
      e.event_id,
      e.title,
      e.event_type,
      e.event_date,
      e.start_time,
      v.venue_name,
      ea.student_id
    FROM events e
    INNER JOIN event_assignments ea ON e.event_id = ea.event_id
    INNER JOIN venues v ON e.venue_id = v.venue_id
    INNER JOIN users u ON ea.student_id = u.user_id
    WHERE e.status = 'Scheduled'
      AND u.role = 'Student'
      AND TIMESTAMP(e.event_date, e.start_time) >= NOW()
      AND TIMESTAMP(e.event_date, e.start_time) <= DATE_ADD(NOW(), INTERVAL ? HOUR)
  `;

  const params = [windowHours];
  if (targetStudentId !== null) {
    sql += ' AND ea.student_id = ?';
    params.push(targetStudentId);
  }

  const [rows] = await pool.query(sql, params);
  if (rows.length === 0) {
    return 0;
  }

  let createdCount = 0;

  for (const row of rows) {
    const periodKey = `upcoming_${windowHours}h_${row.event_date}`;
    const message = `Upcoming ${row.event_type}: "${row.title}" is scheduled on ${row.event_date} at ${shortTime(row.start_time)} in ${row.venue_name}.`;

    const [result] = await pool.query(
      `INSERT IGNORE INTO reminders
        (event_id, user_id, message, reminder_date, reminder_period, status)
       VALUES (?, ?, ?, CURDATE(), ?, 'Pending')`,
      [row.event_id, row.student_id, message, periodKey]
    );
    createdCount += result.affectedRows;
  }

  return createdCount;
}

/**
 * Generates immediate reminder notices (e.g. schedule update or cancellation)
 * for every student assigned to an event.
 */
async function createEventNoticeForAssignedStudents(eventId, periodKey, message) {
  const [assignments] = await pool.query(
    'SELECT student_id FROM event_assignments WHERE event_id = ?',
    [eventId]
  );

  if (assignments.length === 0) {
    return 0;
  }

  let inserted = 0;

  for (const row of assignments) {
    const [result] = await pool.query(
      `INSERT IGNORE INTO reminders
        (event_id, user_id, message, reminder_date, reminder_period, status)
       VALUES (?, ?, ?, CURDATE(), ?, 'Pending')`,
      [eventId, row.student_id, message, periodKey]
    );
    inserted += result.affectedRows;
  }

  return inserted;
}

let scheduledTask = null;

/**
 * Starts the server-side node-cron job (runs every 15 minutes while the server is running).
 * Also performs an immediate initial sync on startup.
 */
function startReminderScheduler() {
  syncUpcomingReminders()
    .then((count) => {
      if (count > 0) {
        console.log(`Initial reminder sync created ${count} reminder(s).`);
      }
    })
    .catch((err) => {
      console.error('Initial reminder sync error:', err.message);
    });

  if (!scheduledTask) {
    scheduledTask = cron.schedule('*/15 * * * *', async () => {
      try {
        const count = await syncUpcomingReminders();
        if (count > 0) {
          console.log(`[node-cron] Generated ${count} upcoming reminder(s).`);
        }
      } catch (err) {
        console.error('[node-cron] Reminder job error:', err.message);
      }
    });
  }

  return scheduledTask;
}

module.exports = {
  getReminderWindowHours,
  syncUpcomingReminders,
  createEventNoticeForAssignedStudents,
  startReminderScheduler,
};
