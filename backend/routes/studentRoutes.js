const express = require('express');
const { listStudents } = require('../controllers/assignmentController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireRole('Admin'), listStudents);

module.exports = router;

