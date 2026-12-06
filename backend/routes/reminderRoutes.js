const express = require('express');
const { param } = require('express-validator');
const reminderController = require('../controllers/reminderController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireRole('Student'));

router.get('/my', reminderController.getMyReminders);
router.patch('/read-all', reminderController.markAllRemindersRead);
router.patch(
  '/:id/read',
  [param('id').isInt({ min: 1 }).withMessage('Invalid reminder ID.'), handleValidationErrors],
  reminderController.markReminderRead
);

module.exports = router;

