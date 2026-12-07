const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const cors = require('cors');
const {
  pool,
  hasExplicitDbConfig,
  testConnection,
  ensureDatabaseSchema,
  formatErrorMessage,
} = require('./config/db');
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
const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (corsOrigins.length > 0) {
  app.use(
    cors({
      origin: corsOrigins,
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
  console.warn(
    'Warning: SESSION_SECRET is not set. Set SESSION_SECRET in your environment variables (or backend/.env locally).'
  );
}

const sessionStore = new MySQLStore(
  {
    createDatabaseTable: false,
    clearExpired: false,
    checkExpirationInterval: 1000 * 60 * 15,
    expiration: 1000 * 60 * 60 * 8, // 8 hours
  },
  pool
);

const useCrossSiteCookie = isProduction && corsOrigins.length > 0;
const cookieSecure =
  process.env.COOKIE_SECURE === 'true'
    ? true
    : process.env.COOKIE_SECURE === 'false'
      ? false
      : useCrossSiteCookie
        ? true
        : isProduction
          ? 'auto'
          : false;

// Session middleware using HTTP-only cookies
app.use(
  session({
    name: 'seminar_scheduler.sid',
    store: sessionStore,
    secret: process.env.SESSION_SECRET || 'dev-only-fallback-secret-change-in-env',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: useCrossSiteCookie ? 'none' : 'lax',
      secure: cookieSecure,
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

// Serve the built React frontend when deployed as a single unified service
const frontendDistPath = path.resolve(__dirname, '../frontend/dist');
const frontendIndexPath = path.join(frontendDistPath, 'index.html');
if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res) => {
    res.sendFile(frontendIndexPath);
  });
}

app.use(errorHandler);

async function startServer() {
  try {
    await testConnection();
    await ensureDatabaseSchema();
    await sessionStore.createDatabaseTable();
    sessionStore.setExpirationInterval();
    startReminderScheduler();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Backend server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server due to MySQL connection error:', formatErrorMessage(err));
    if (isProduction && !hasExplicitDbConfig()) {
      console.error(
        'No MySQL environment variables are configured (defaulted to localhost:3306). Set MYSQL_URL / DATABASE_URL or DB_HOST / MYSQLHOST in your hosting dashboard.'
      );
    }
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
