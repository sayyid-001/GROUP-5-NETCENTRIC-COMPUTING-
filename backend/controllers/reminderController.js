const { pool } = require('../config/db');
const { getReminderWindowHours, syncUpcomingReminders } = require('../services/reminderService');

/**
 * GET /api/reminders/my
 * Syncs upcoming reminders for the current student and returns their reminders.
 * If ?ackDisplay=true is passed (e.g. when opening the Reminders page),
 * marks currently 'Pending' reminders as 'Displayed' after reading them.
 */
async function getMyReminders(req, res, next) {
  try {
    const userId = req.session.user.userId;
    const windowHours = getReminderWindowHours();

    await syncUpcomingReminders(userId);

    const [reminders] = await pool.query(
      `SELECT
        r.reminder_id,
        r.event_id,
        r.user_id,
        r.message,
        r.reminder_date,
        r.reminder_period,
        r.status,
        r.created_at,
        e.title AS event_title,
        e.event_type,
        e.event_date,
        e.start_time,
        e.end_time,
        e.status AS event_status,
        v.venue_name,
        v.location
      FROM reminders r
      INNER JOIN events e ON r.event_id = e.event_id
      INNER JOIN venues v ON e.venue_id = v.venue_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC, r.reminder_id DESC`,
      [userId]
    );

    if (req.query.ackDisplay === 'true') {
      const pendingIds = reminders
        .filter((r) => r.status === 'Pending')
        .map((r) => r.reminder_id);

      if (pendingIds.length > 0) {
        await pool.query(
          "UPDATE reminders SET status = 'Displayed' WHERE user_id = ? AND reminder_id IN (?) AND status = 'Pending'",
          [userId, pendingIds]
        );
      }
    }

    return res.json({
      success: true,
      reminderWindowHours: windowHours,
      reminders,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/reminders/:id/read
 * Marks a single reminder owned by the signed-in student as 'Read'.
 */
async function markReminderRead(req, res, next) {
  try {
    const userId = req.session.user.userId;
    const reminderId = Number(req.params.id);

    const [result] = await pool.query(
      "UPDATE reminders SET status = 'Read' WHERE reminder_id = ? AND user_id = ?",
      [reminderId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found.',
      });
    }

    return res.json({
      success: true,
      message: 'Reminder marked as read.',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/reminders/read-all
 * Marks all unread reminders for the signed-in student as 'Read'.
 */
async function markAllRemindersRead(req, res, next) {
  try {
    const userId = req.session.user.userId;
    await pool.query(
      "UPDATE reminders SET status = 'Read' WHERE user_id = ? AND status != 'Read'",
      [userId]
    );

    return res.json({
      success: true,
      message: 'All reminders marked as read.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyReminders,
  markReminderRead,
  markAllRemindersRead,
};

