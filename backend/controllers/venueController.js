const { pool } = require('../config/db');

/**
 * GET /api/venues
 * Lists all venues ordered alphabetically.
 */
async function listVenues(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT
        v.venue_id,
        v.venue_name,
        v.location,
        v.capacity,
        v.availability_status,
        v.created_at,
        COUNT(CASE WHEN e.status = 'Scheduled' THEN 1 END) AS scheduled_events_count
      FROM venues v
      LEFT JOIN events e ON v.venue_id = e.venue_id
      GROUP BY v.venue_id
      ORDER BY v.venue_name ASC`
    );

    return res.json({
      success: true,
      venues: rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/venues
 * Creates a new venue (Admin only).
 */
async function createVenue(req, res, next) {
  try {
    const venueName = req.body.venueName.trim();
    const location = req.body.location.trim();
    const capacity =
      req.body.capacity !== undefined && req.body.capacity !== '' && req.body.capacity !== null
        ? Number(req.body.capacity)
        : null;
    const availabilityStatus = req.body.availabilityStatus || 'Available';

    const [existing] = await pool.query(
      'SELECT venue_id FROM venues WHERE venue_name = ? LIMIT 1',
      [venueName]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A venue with this name already exists.',
      });
    }

    const [result] = await pool.query(
      'INSERT INTO venues (venue_name, location, capacity, availability_status) VALUES (?, ?, ?, ?)',
      [venueName, location, capacity, availabilityStatus]
    );

    const [rows] = await pool.query('SELECT * FROM venues WHERE venue_id = ? LIMIT 1', [
      result.insertId,
    ]);

    return res.status(201).json({
      success: true,
      message: 'Venue created successfully.',
      venue: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/venues/:id
 * Updates an existing venue's details or availability status (Admin only).
 */
async function updateVenue(req, res, next) {
  try {
    const venueId = Number(req.params.id);
    const [existingRows] = await pool.query('SELECT * FROM venues WHERE venue_id = ? LIMIT 1', [
      venueId,
    ]);

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Venue not found.',
      });
    }

    const existing = existingRows[0];
    const venueName =
      req.body.venueName !== undefined ? req.body.venueName.trim() : existing.venue_name;
    const location =
      req.body.location !== undefined ? req.body.location.trim() : existing.location;
    const capacity =
      req.body.capacity !== undefined
        ? req.body.capacity === '' || req.body.capacity === null
          ? null
          : Number(req.body.capacity)
        : existing.capacity;
    const availabilityStatus =
      req.body.availabilityStatus !== undefined
        ? req.body.availabilityStatus
        : existing.availability_status;

    const [duplicate] = await pool.query(
      'SELECT venue_id FROM venues WHERE venue_name = ? AND venue_id != ? LIMIT 1',
      [venueName, venueId]
    );
    if (duplicate.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Another venue already uses this name.',
      });
    }

    await pool.query(
      'UPDATE venues SET venue_name = ?, location = ?, capacity = ?, availability_status = ? WHERE venue_id = ?',
      [venueName, location, capacity, availabilityStatus, venueId]
    );

    const [rows] = await pool.query('SELECT * FROM venues WHERE venue_id = ? LIMIT 1', [venueId]);

    return res.json({
      success: true,
      message: 'Venue updated successfully.',
      venue: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listVenues, createVenue, updateVenue };

