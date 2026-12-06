const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const cors = require('cors');
const { pool, testConnection } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { startReminderScheduler } = require('./services/reminderService');
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');
const eventRoutes = require('./routes/eventRoutes');
const venueRoutes = require('./routes/venueRoutes');
const studentRoutes = require('./routes/studentRoutes');
const reminderRoutes = require('./routes/reminderRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Security headers via Helmet
app.use(helmet());

// Enable CORS only when explicitly configured for cross-origin deployment
if (process.env.CORS_ORIGIN) {
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN,
      credentials: true,
    })
  );
}

app.use(express.json({ limit: '1mb' }));

if (isProduction) {
  // Required behind reverse proxies (e.g. Render, Railway, Nginx) for secure cookies
  app.set('trust proxy', 1);
}

if (!process.env.SESSION_SECRET) {
  console.warn('Warning: SESSION_SECRET is not set. Set a strong secret in backend/.env.');
}

// Session middleware using HTTP-only cookies
app.use(
  session({
    name: 'seminar_scheduler.sid',
    secret: process.env.SESSION_SECRET || 'dev-only-fallback-secret-change-in-env',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: isProduction && process.env.CORS_ORIGIN ? 'none' : 'lax',
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 8, // 8 hours
    },
  })
);

// Health check route to verify server and MySQL connectivity
app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1 AS ok');
    res.json({
      success: true,
      message: 'Server and MySQL database are connected.',
      environment: process.env.NODE_ENV || 'development',
    });
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/reminders', reminderRoutes);

// Fallback handlers
app.use('/api', notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await testConnection();
    startReminderScheduler();
    app.listen(PORT, () => {
      console.log(`Backend server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server due to MySQL connection error:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
