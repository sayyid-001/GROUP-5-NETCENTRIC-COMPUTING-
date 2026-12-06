const { pool } = require('../config/db');
const { normalizeTime, findVenueTimeConflicts } = require('../services/conflictService');
const {
  getReminderWindowHours,
  syncUpcomingReminders,
  createEventNoticeForAssignedStudents,
} = require('../services/reminderService');

/**
 * Helper to verify that end_time is strictly after start_time.
 */
function isEndAfterStart(startTime, endTime) {
  return normalizeTime(endTime) > normalizeTime(startTime);
}

/**
 * Helper to fetch a venue by ID.
 */
async function getVenueById(venueId) {
  const [rows] = await pool.query(
    'SELECT venue_id, venue_name, location, capacity, availability_status FROM venues WHERE venue_id = ? LIMIT 1',
    [venueId]
  );
  return rows[0] || null;
}

/**
 * GET /api/admin/dashboard
 * Returns coordinator overview counts and next upcoming scheduled events.
 */
async function getAdminDashboard(req, res, next) {
  try {
    const [eventCounts] = await pool.query(`
      SELECT
        COUNT(*) AS totalEvents,
        SUM(CASE WHEN status = 'Scheduled' AND TIMESTAMP(event_date, end_time) >= NOW() THEN 1 ELSE 0 END) AS upcomingEvents,
        SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelledEvents
      FROM events
    `);

    const [venueCounts] = await pool.query(`
      SELECT
        COUNT(*) AS totalVenues,
        SUM(CASE WHEN availability_status = 'Available' THEN 1 ELSE 0 END) AS availableVenues
      FROM venues
    `);

    const [studentCounts] = await pool.query(`
      SELECT
        (SELECT COUNT(DISTINCT ea.student_id)
         FROM event_assignments ea
         INNER JOIN events e ON ea.event_id = e.event_id
         WHERE e.status = 'Scheduled') AS assignedStudents,
        (SELECT COUNT(*) FROM users WHERE role = 'Student') AS totalStudents
    `);

    const [upcomingList] = await pool.query(`
      SELECT
        e.event_id,
        e.title,
        e.event_type,
        e.event_date,
        e.start_time,
        e.end_time,
        e.status,
        v.venue_name,
        v.location,
        COUNT(ea.assignment_id) AS assigned_count
      FROM events e
      INNER JOIN venues v ON e.venue_id = v.venue_id
      LEFT JOIN event_assignments ea ON e.event_id = ea.event_id
      WHERE e.status = 'Scheduled'
        AND TIMESTAMP(e.event_date, e.end_time) >= NOW()
      GROUP BY e.event_id
      ORDER BY e.event_date ASC, e.start_time ASC
      LIMIT 5
    `);

    return res.json({
      success: true,
      counts: {
        totalEvents: Number(eventCounts[0].totalEvents || 0),
        upcomingEvents: Number(eventCounts[0].upcomingEvents || 0),
        cancelledEvents: Number(eventCounts[0].cancelledEvents || 0),
        totalVenues: Number(venueCounts[0].totalVenues || 0),
        availableVenues: Number(venueCounts[0].availableVenues || 0),
        assignedStudents: Number(studentCounts[0].assignedStudents || 0),
        totalStudents: Number(studentCounts[0].totalStudents || 0),
      },
      upcomingEvents: upcomingList,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events
 * Lists events for Admins with optional search/filters:
 * ?search=...&date=YYYY-MM-DD&type=Seminar|Defense&venueId=1&studentId=2&status=Scheduled|Cancelled
 */
async function listEvents(req, res, next) {
  try {
    const { search, date, type, venueId, studentId, status } = req.query;

    let sql = `
      SELECT
        e.event_id,
        e.title,
        e.event_type,
        e.description,
        e.event_date,
        e.start_time,
        e.end_time,
        e.venue_id,
        e.status,
        e.created_at,
        e.updated_at,
        v.venue_name,
        v.location,
        u.full_name AS created_by_name,
        COUNT(DISTINCT ea.assignment_id) AS assigned_count,
        GROUP_CONCAT(DISTINCT su.full_name ORDER BY su.full_name SEPARATOR ', ') AS assigned_student_names
      FROM events e
      INNER JOIN venues v ON e.venue_id = v.venue_id
      INNER JOIN users u ON e.created_by = u.user_id
      LEFT JOIN event_assignments ea ON e.event_id = ea.event_id
      LEFT JOIN users su ON ea.student_id = su.user_id
      WHERE 1=1
    `;

    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      sql += ' AND (e.title LIKE ? OR e.description LIKE ? OR v.venue_name LIKE ?)';
      params.push(term, term, term);
    }

    if (date) {
      sql += ' AND e.event_date = ?';
      params.push(date);
    }

    if (type && ['Seminar', 'Defense'].includes(type)) {
      sql += ' AND e.event_type = ?';
      params.push(type);
    }

    if (venueId) {
      sql += ' AND e.venue_id = ?';
      params.push(Number(venueId));
    }

    if (status && ['Scheduled', 'Cancelled'].includes(status)) {
      sql += ' AND e.status = ?';
      params.push(status);
    }

    if (studentId) {
      sql +=
        ' AND EXISTS (SELECT 1 FROM event_assignments f_ea WHERE f_ea.event_id = e.event_id AND f_ea.student_id = ?)';
      params.push(Number(studentId));
    }

    sql += ' GROUP BY e.event_id ORDER BY e.event_date DESC, e.start_time ASC';

    const [rows] = await pool.query(sql, params);
    return res.json({
      success: true,
      events: rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events/my
 * Returns ONLY events assigned to the currently signed-in Student.
 */
async function getMyEvents(req, res, next) {
  try {
    const studentId = req.session.user.userId;
    const windowHours = getReminderWindowHours();

    // Ensure any approaching events have reminder records generated
    await syncUpcomingReminders(studentId);

    const [rows] = await pool.query(
      `SELECT
        e.event_id,
        e.title,
        e.event_type,
        e.description,
        e.event_date,
        e.start_time,
        e.end_time,
        e.status,
        e.updated_at,
        v.venue_id,
        v.venue_name,
        v.location,
        ea.assignment_id,
        ea.project_title,
        ea.assigned_at,
        (e.status = 'Scheduled' AND TIMESTAMP(e.event_date, e.end_time) >= NOW()) AS is_upcoming,
        (e.status = 'Scheduled'
          AND TIMESTAMP(e.event_date, e.start_time) >= NOW()
          AND TIMESTAMP(e.event_date, e.start_time) <= DATE_ADD(NOW(), INTERVAL ? HOUR)) AS is_approaching
      FROM event_assignments ea
      INNER JOIN events e ON ea.event_id = e.event_id
      INNER JOIN venues v ON e.venue_id = v.venue_id
      WHERE ea.student_id = ?
      ORDER BY e.event_date ASC, e.start_time ASC`,
      [windowHours, studentId]
    );

    const events = rows.map((row) => ({
      ...row,
      is_upcoming: Boolean(row.is_upcoming),
      is_approaching: Boolean(row.is_approaching),
    }));

    return res.json({
      success: true,
      reminderWindowHours: windowHours,
      events,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events/:id
 * Admins can view any event; Students can view ONLY events assigned to them.
 */
async function getEventById(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const currentUser = req.session.user;

    const [eventRows] = await pool.query(
      `SELECT
        e.event_id,
        e.title,
        e.event_type,
        e.description,
        e.event_date,
        e.start_time,
        e.end_time,
        e.venue_id,
        e.status,
        e.created_by,
        e.created_at,
        e.updated_at,
        v.venue_name,
        v.location,
        v.capacity,
        v.availability_status,
        u.full_name AS created_by_name
      FROM events e
      INNER JOIN venues v ON e.venue_id = v.venue_id
      INNER JOIN users u ON e.created_by = u.user_id
      WHERE e.event_id = ?
      LIMIT 1`,
      [eventId]
    );

    if (eventRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const [assignments] = await pool.query(
      `SELECT
        ea.assignment_id,
        ea.event_id,
        ea.student_id,
        ea.project_title,
        ea.assigned_at,
        u.full_name,
        u.email
      FROM event_assignments ea
      INNER JOIN users u ON ea.student_id = u.user_id
      WHERE ea.event_id = ?
      ORDER BY u.full_name ASC`,
      [eventId]
    );

    if (currentUser.role !== 'Admin') {
      const isAssigned = assignments.some((a) => a.student_id === currentUser.userId);
      if (!isAssigned) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view events assigned to you.',
        });
      }
    }

    const formattedAssignments =
      currentUser.role === 'Admin'
        ? assignments
        : assignments.map((a) => ({
            assignment_id: a.assignment_id,
            student_id: a.student_id,
            full_name: a.full_name,
            project_title: a.project_title,
            is_current_student: a.student_id === currentUser.userId,
          }));

    return res.json({
      success: true,
      event: eventRows[0],
      assignments: formattedAssignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/events/check-conflicts
 * Allows the Coordinator UI to preview venue/time overlaps before saving.
 */
async function checkConflicts(req, res, next) {
  try {
    const { venueId, eventDate, startTime, endTime, excludeEventId } = req.body;

    if (!isEndAfterStart(startTime, endTime)) {
      return res.status(400).json({
        success: false,
        message: 'End time must be later than start time.',
      });
    }

    const venue = await getVenueById(Number(venueId));
    if (!venue) {
      return res.status(404).json({
        success: false,
        message: 'Selected venue does not exist.',
      });
    }

    const conflicts = await findVenueTimeConflicts({
      venueId: Number(venueId),
      eventDate,
      startTime,
      endTime,
      excludeEventId: excludeEventId ? Number(excludeEventId) : null,
    });

    return res.json({
      success: true,
      hasConflict: conflicts.length > 0 || venue.availability_status !== 'Available',
      venueStatus: venue.availability_status,
      conflicts,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/events
 * Creates a new seminar or defense event (Admin only).
 */
async function createEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const {
      title,
      eventType,
      description = '',
      eventDate,
      startTime,
      endTime,
      venueId,
      studentIds = [],
      projectTitle = null,
    } = req.body;

    if (!isEndAfterStart(startTime, endTime)) {
      return res.status(400).json({
        success: false,
        message: 'End time must be later than start time.',
      });
    }

    const venue = await getVenueById(Number(venueId));
    if (!venue) {
      return res.status(404).json({
        success: false,
        message: 'Selected venue does not exist.',
      });
    }

    if (venue.availability_status !== 'Available') {
      return res.status(400).json({
        success: false,
        message: `Venue "${venue.venue_name}" is currently marked as ${venue.availability_status} and cannot host new events.`,
      });
    }

    const conflicts = await findVenueTimeConflicts({
      venueId: Number(venueId),
      eventDate,
      startTime,
      endTime,
    });

    if (conflicts.length > 0) {
      const first = conflicts[0];
      return res.status(409).json({
        success: false,
        message: `Scheduling conflict: "${first.title}" is already scheduled at ${first.venue_name} on ${first.event_date} from ${first.start_time.slice(0, 5)} to ${first.end_time.slice(0, 5)}.`,
        conflicts,
      });
    }

    const uniqueStudentIds = Array.isArray(studentIds)
      ? [...new Set(studentIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))]
      : [];

    if (uniqueStudentIds.length > 0) {
      const [validStudents] = await connection.query(
        'SELECT user_id, role FROM users WHERE user_id IN (?)',
        [uniqueStudentIds]
      );
      if (
        validStudents.length !== uniqueStudentIds.length ||
        validStudents.some((u) => u.role !== 'Student')
      ) {
        return res.status(400).json({
          success: false,
          message: 'All assigned users must be valid Student accounts.',
        });
      }
    }

    await connection.beginTransaction();

    const [insertRes] = await connection.query(
      `INSERT INTO events
        (title, event_type, description, event_date, start_time, end_time, venue_id, created_by, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled')`,
      [
        title.trim(),
        eventType,
        description.trim(),
        eventDate,
        normalizeTime(startTime),
        normalizeTime(endTime),
        Number(venueId),
        req.session.user.userId,
      ]
    );

    const newEventId = insertRes.insertId;

    for (const studentId of uniqueStudentIds) {
      await connection.query(
        'INSERT INTO event_assignments (event_id, student_id, project_title) VALUES (?, ?, ?)',
        [newEventId, studentId, projectTitle ? projectTitle.trim() : null]
      );
    }

    await connection.commit();

    // Sync reminders immediately in case the new event falls inside the reminder window
    await syncUpcomingReminders();

    const [createdRows] = await pool.query(
      `SELECT e.*, v.venue_name, v.location
       FROM events e
       INNER JOIN venues v ON e.venue_id = v.venue_id
       WHERE e.event_id = ? LIMIT 1`,
      [newEventId]
    );

    return res.status(201).json({
      success: true,
      message: 'Event created successfully.',
      event: createdRows[0],
    });
  } catch (err) {
    try {
      await connection.rollback();
    } catch (_) {
      // ignore rollback error if transaction wasn't started
    }
    next(err);
  } finally {
    connection.release();
  }
}

/**
 * PATCH /api/events/:id
 * Updates an existing event and notifies assigned students if schedule details change.
 */
async function updateEvent(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const [existingRows] = await pool.query('SELECT * FROM events WHERE event_id = ? LIMIT 1', [
      eventId,
    ]);

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const existing = existingRows[0];
    const title = req.body.title !== undefined ? req.body.title.trim() : existing.title;
    const eventType = req.body.eventType !== undefined ? req.body.eventType : existing.event_type;
    const description =
      req.body.description !== undefined ? req.body.description.trim() : existing.description;
    const eventDate = req.body.eventDate !== undefined ? req.body.eventDate : existing.event_date;
    const startTime =
      req.body.startTime !== undefined ? normalizeTime(req.body.startTime) : existing.start_time;
    const endTime =
      req.body.endTime !== undefined ? normalizeTime(req.body.endTime) : existing.end_time;
    const venueId = req.body.venueId !== undefined ? Number(req.body.venueId) : existing.venue_id;

    if (!isEndAfterStart(startTime, endTime)) {
      return res.status(400).json({
        success: false,
        message: 'End time must be later than start time.',
      });
    }

    const venue = await getVenueById(venueId);
    if (!venue) {
      return res.status(404).json({
        success: false,
        message: 'Selected venue does not exist.',
      });
    }

    if (existing.status === 'Scheduled' && venue.availability_status !== 'Available') {
      return res.status(400).json({
        success: false,
        message: `Venue "${venue.venue_name}" is currently marked as ${venue.availability_status}.`,
      });
    }

    if (existing.status === 'Scheduled') {
      const conflicts = await findVenueTimeConflicts({
        venueId,
        eventDate,
        startTime,
        endTime,
        excludeEventId: eventId,
      });

      if (conflicts.length > 0) {
        const first = conflicts[0];
        return res.status(409).json({
          success: false,
          message: `Scheduling conflict: "${first.title}" is already scheduled at ${first.venue_name} on ${first.event_date} from ${first.start_time.slice(0, 5)} to ${first.end_time.slice(0, 5)}.`,
          conflicts,
        });
      }
    }

    await pool.query(
      `UPDATE events
       SET title = ?, event_type = ?, description = ?, event_date = ?, start_time = ?, end_time = ?, venue_id = ?
       WHERE event_id = ?`,
      [title, eventType, description, eventDate, startTime, endTime, venueId, eventId]
    );

    const scheduleChanged =
      existing.event_date !== eventDate ||
      existing.start_time !== startTime ||
      existing.end_time !== endTime ||
      existing.venue_id !== venueId;

    if (existing.status === 'Scheduled' && scheduleChanged) {
      const noticePeriod = `updated_${Date.now()}`;
      const noticeMessage = `Schedule Update: "${title}" is now set for ${eventDate} (${startTime.slice(0, 5)} - ${endTime.slice(0, 5)}) at ${venue.venue_name}.`;
      await createEventNoticeForAssignedStudents(eventId, noticePeriod, noticeMessage);
      await syncUpcomingReminders();
    }

    const [updatedRows] = await pool.query(
      `SELECT e.*, v.venue_name, v.location
       FROM events e
       INNER JOIN venues v ON e.venue_id = v.venue_id
       WHERE e.event_id = ? LIMIT 1`,
      [eventId]
    );

    return res.json({
      success: true,
      message: 'Event updated successfully.',
      event: updatedRows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/events/:id/cancel
 * Cancels an event without deleting its database history and notifies assigned students.
 */
async function cancelEvent(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const [rows] = await pool.query(
      'SELECT event_id, title, event_date, status FROM events WHERE event_id = ? LIMIT 1',
      [eventId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const event = rows[0];
    if (event.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'This event is already cancelled.',
      });
    }

    await pool.query("UPDATE events SET status = 'Cancelled' WHERE event_id = ?", [eventId]);

    const cancelMessage = `Cancellation Notice: "${event.title}" scheduled for ${event.event_date} has been cancelled.`;
    await createEventNoticeForAssignedStudents(eventId, 'cancelled', cancelMessage);

    return res.json({
      success: true,
      message: 'Event cancelled and assigned students notified.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAdminDashboard,
  listEvents,
  getMyEvents,
  getEventById,
  checkConflicts,
  createEvent,
  updateEvent,
  cancelEvent,
};

