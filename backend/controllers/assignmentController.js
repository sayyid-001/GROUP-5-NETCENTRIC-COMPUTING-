const { pool } = require('../config/db');
const { syncUpcomingReminders } = require('../services/reminderService');

/**
 * GET /api/students
 * Lists Student accounts (with optional ?search= filter) for Admin assignment selection.
 */
async function listStudents(req, res, next) {
  try {
    const search = req.query.search ? req.query.search.trim() : '';

    let sql = `
      SELECT
        u.user_id,
        u.full_name,
        u.email,
        u.created_at,
        COUNT(DISTINCT ea.event_id) AS assigned_events_count
      FROM users u
      LEFT JOIN event_assignments ea ON u.user_id = ea.student_id
      WHERE u.role = 'Student'
    `;
    const params = [];

    if (search) {
      const term = `%${search}%`;
      sql += ' AND (u.full_name LIKE ? OR u.email LIKE ?)';
      params.push(term, term);
    }

    sql += ' GROUP BY u.user_id ORDER BY u.full_name ASC';

    const [rows] = await pool.query(sql, params);
    return res.json({
      success: true,
      students: rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events/:id/assignments
 * Returns all students assigned to a specific event (Admin only).
 */
async function getEventAssignments(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const [eventRows] = await pool.query(
      'SELECT event_id, title, status FROM events WHERE event_id = ? LIMIT 1',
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

    return res.json({
      success: true,
      event: eventRows[0],
      assignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/events/:id/assignments
 * Assigns one student (studentId) or multiple students (studentIds) to an event.
 * Rejects non-student accounts and duplicate assignments.
 */
async function addEventAssignments(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const projectTitle = req.body.projectTitle ? req.body.projectTitle.trim() : null;

    let rawIds = [];
    if (Array.isArray(req.body.studentIds)) {
      rawIds = req.body.studentIds;
    } else if (req.body.studentId !== undefined) {
      rawIds = [req.body.studentId];
    }

    const studentIds = [...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    if (studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one valid student to assign.',
      });
    }

    const [eventRows] = await pool.query(
      'SELECT event_id, title, status FROM events WHERE event_id = ? LIMIT 1',
      [eventId]
    );
    if (eventRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    if (eventRows[0].status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot assign students to a cancelled event.',
      });
    }

    // Verify every target user exists and has role = 'Student'
    const [userRows] = await pool.query(
      'SELECT user_id, full_name, role FROM users WHERE user_id IN (?)',
      [studentIds]
    );

    if (userRows.length !== studentIds.length) {
      return res.status(404).json({
        success: false,
        message: 'One or more selected student accounts do not exist.',
      });
    }

    const nonStudents = userRows.filter((u) => u.role !== 'Student');
    if (nonStudents.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Non-student accounts cannot be assigned to seminar or defense events.',
      });
    }

    // Check for existing assignments to reject duplicates clearly
    const [existingRows] = await pool.query(
      'SELECT student_id FROM event_assignments WHERE event_id = ? AND student_id IN (?)',
      [eventId, studentIds]
    );
    if (existingRows.length > 0) {
      const existingIds = new Set(existingRows.map((r) => r.student_id));
      const dupNames = userRows
        .filter((u) => existingIds.has(u.user_id))
        .map((u) => u.full_name)
        .join(', ');
      return res.status(409).json({
        success: false,
        message: `Duplicate assignment rejected: ${dupNames} ${existingRows.length === 1 ? 'is' : 'are'} already assigned to this event.`,
      });
    }

    for (const studentId of studentIds) {
      await pool.query(
        'INSERT INTO event_assignments (event_id, student_id, project_title) VALUES (?, ?, ?)',
        [eventId, studentId, projectTitle]
      );
      await syncUpcomingReminders(studentId);
    }

    const [updatedAssignments] = await pool.query(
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

    return res.status(201).json({
      success: true,
      message: `${studentIds.length} student${studentIds.length > 1 ? 's' : ''} assigned successfully.`,
      assignments: updatedAssignments,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate assignment: student is already assigned to this event.',
      });
    }
    next(err);
  }
}

/**
 * DELETE /api/events/:id/assignments/:assignmentId
 * Removes a student assignment from an event (Admin only).
 */
async function removeEventAssignment(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    const assignmentId = Number(req.params.assignmentId);

    const [result] = await pool.query(
      'DELETE FROM event_assignments WHERE assignment_id = ? AND event_id = ?',
      [assignmentId, eventId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Assignment record not found for this event.',
      });
    }

    return res.json({
      success: true,
      message: 'Student assignment removed successfully.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listStudents,
  getEventAssignments,
  addEventAssignments,
  removeEventAssignment,
};

