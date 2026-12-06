const express = require('express');
const { getAdminDashboard } = require('../controllers/eventController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', requireAuth, requireRole('Admin'), getAdminDashboard);

module.exports = router;

