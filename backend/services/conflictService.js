const { pool } = require('../config/db');

/**
 * Normalizes a time string (HH:MM or HH:MM:SS) to HH:MM:SS for MySQL TIME comparison.
 */
function normalizeTime(timeStr) {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
}

/**
 * Checks whether any active ('Scheduled') event at the same venue and date
 * overlaps the proposed time window.
 *
 * Overlap condition:
 *   existing.start_time < proposed.end_time AND existing.end_time > proposed.start_time
 *
 * @param {object} params
 * @param {number} params.venueId
 * @param {string} params.eventDate - YYYY-MM-DD
 * @param {string} params.startTime - HH:MM or HH:MM:SS
 * @param {string} params.endTime - HH:MM or HH:MM:SS
 * @param {number|null} [params.excludeEventId] - Event ID to ignore when editing an existing event
 * @returns {Promise<Array>} List of conflicting scheduled events
 */
async function findVenueTimeConflicts({
  venueId,
  eventDate,
  startTime,
  endTime,
  excludeEventId = null,
}) {
  const normStart = normalizeTime(startTime);
  const normEnd = normalizeTime(endTime);

  let sql = `
    SELECT
      e.event_id,
      e.title,
      e.event_type,
      e.event_date,
      e.start_time,
      e.end_time,
      v.venue_name,
      v.location
    FROM events e
    INNER JOIN venues v ON e.venue_id = v.venue_id
    WHERE e.venue_id = ?
      AND e.event_date = ?
      AND e.status = 'Scheduled'
      AND e.start_time < ?
      AND e.end_time > ?
  `;

  const params = [venueId, eventDate, normEnd, normStart];

  if (excludeEventId !== null && excludeEventId !== undefined) {
    sql += ' AND e.event_id != ?';
    params.push(excludeEventId);
  }

  sql += ' ORDER BY e.start_time ASC';

  const [rows] = await pool.query(sql, params);
  return rows;
}

module.exports = { normalizeTime, findVenueTimeConflicts };

