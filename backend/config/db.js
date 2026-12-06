const mysql = require('mysql2/promise');

/**
 * Create a reusable MySQL connection pool using environment variables.
 * dateStrings: ['DATE', 'TIME'] prevents timezone shifts when serializing
 * DATE and TIME columns to JSON.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'seminar_scheduler',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: ['DATE', 'TIME'],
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

module.exports = { pool, testConnection };

