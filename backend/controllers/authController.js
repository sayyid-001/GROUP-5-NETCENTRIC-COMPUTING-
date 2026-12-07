const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

const SALT_ROUNDS = 10;

/**
 * Helper to shape user data safely (never include password_hash).
 */
function formatUser(row) {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

/**
 * Helper to persist user session cleanly with session regeneration.
 */
function saveUserSession(req, userPayload) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        return reject(regenErr);
      }
      req.session.user = userPayload;
      req.session.save((saveErr) => {
        if (saveErr) {
          return reject(saveErr);
        }
        resolve();
      });
    });
  });
}

/**
 * POST /api/auth/login
 * Authenticates an existing Student or Admin user and establishes a session cookie.
 */
async function login(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, password_hash, role, created_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email address or password.',
      });
    }

    const userRow = rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email address or password.',
      });
    }

    const user = formatUser(userRow);
    await saveUserSession(req, {
      userId: user.userId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });

    return res.json({
      success: true,
      message: 'Signed in successfully.',
      user,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/register
 * Public registration for Student accounts ONLY.
 * Role is always hardcoded to 'Student' on the server regardless of input.
 */
async function registerStudent(req, res, next) {
  try {
    const fullName = req.body.fullName.trim();
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const [insertResult] = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [fullName, email, passwordHash, 'Student']
    );

    const [createdRows] = await pool.query(
      'SELECT user_id, full_name, email, role, created_at FROM users WHERE user_id = ? LIMIT 1',
      [insertResult.insertId]
    );

    const user = formatUser(createdRows[0]);
    await saveUserSession(req, {
      userId: user.userId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });

    return res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      user,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/logout
 * Destroys the active login session and clears the session cookie.
 */
function logout(req, res, next) {
  if (!req.session) {
    return res.json({ success: true, message: 'Signed out successfully.' });
  }

  req.session.destroy((err) => {
    if (err) {
      return next(err);
    }
    res.clearCookie('seminar_scheduler.sid');
    return res.json({
      success: true,
      message: 'Signed out successfully.',
    });
  });
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's current record from the database.
 */
async function getCurrentUser(req, res, next) {
  try {
    const userId = req.session.user.userId;
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, role, created_at FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );

    if (rows.length === 0) {
      return req.session.destroy(() => {
        res.clearCookie('seminar_scheduler.sid');
        res.status(401).json({
          success: false,
          message: 'Your session is no longer valid. Please sign in again.',
        });
      });
    }

    return res.json({
      success: true,
      user: formatUser(rows[0]),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/profile
 * Returns profile details and role-appropriate summary counts for the logged-in user.
 */
async function getProfile(req, res, next) {
  try {
    const userId = req.session.user.userId;
    const [userRows] = await pool.query(
      'SELECT user_id, full_name, email, role, created_at FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );

    if (userRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    const profile = formatUser(userRows[0]);

    if (profile.role === 'Student') {
      const [statsRows] = await pool.query(
        `SELECT
           COUNT(DISTINCT ea.event_id) AS assignedEventsCount,
           SUM(CASE WHEN e.status = 'Scheduled' AND e.event_date >= CURDATE() THEN 1 ELSE 0 END) AS upcomingEventsCount
         FROM event_assignments ea
         INNER JOIN events e ON ea.event_id = e.event_id
         WHERE ea.student_id = ?`,
        [userId]
      );
      const [unreadRows] = await pool.query(
        "SELECT COUNT(*) AS unreadRemindersCount FROM reminders WHERE user_id = ? AND status != 'Read'",
        [userId]
      );
      profile.stats = {
        assignedEventsCount: Number(statsRows[0].assignedEventsCount || 0),
        upcomingEventsCount: Number(statsRows[0].upcomingEventsCount || 0),
        unreadRemindersCount: Number(unreadRows[0].unreadRemindersCount || 0),
      };
    } else {
      const [createdRows] = await pool.query(
        'SELECT COUNT(*) AS createdEventsCount FROM events WHERE created_by = ?',
        [userId]
      );
      profile.stats = {
        createdEventsCount: Number(createdRows[0].createdEventsCount || 0),
      };
    }

    return res.json({
      success: true,
      profile,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  registerStudent,
  logout,
  getCurrentUser,
  getProfile,
};

