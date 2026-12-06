const express = require('express');
const { body, param } = require('express-validator');
const eventController = require('../controllers/eventController');
const assignmentController = require('../controllers/assignmentController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const eventIdParam = [
  param('id').isInt({ min: 1 }).withMessage('Invalid event ID.'),
  handleValidationErrors,
];

// Student: view own assigned events (must come before /:id)
router.get('/my', requireAuth, requireRole('Student'), eventController.getMyEvents);

// Admin: preview venue/time conflicts before saving
router.post(
  '/check-conflicts',
  requireAuth,
  requireRole('Admin'),
  [
    body('venueId').isInt({ min: 1 }).withMessage('Please select a valid venue.'),
    body('eventDate').isISO8601().withMessage('Please provide a valid event date (YYYY-MM-DD).'),
    body('startTime').matches(timeRegex).withMessage('Start time must be in HH:MM format.'),
    body('endTime').matches(timeRegex).withMessage('End time must be in HH:MM format.'),
    handleValidationErrors,
  ],
  eventController.checkConflicts
);

// Admin: list/filter all events
router.get('/', requireAuth, requireRole('Admin'), eventController.listEvents);

// Admin: create a new event
router.post(
  '/',
  requireAuth,
  requireRole('Admin'),
  [
    body('title')
      .trim()
      .isLength({ min: 3, max: 200 })
      .withMessage('Event title must be between 3 and 200 characters.'),
    body('eventType')
      .isIn(['Seminar', 'Defense'])
      .withMessage('Event type must be either Seminar or Defense.'),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('eventDate').isISO8601().withMessage('Please provide a valid event date (YYYY-MM-DD).'),
    body('startTime').matches(timeRegex).withMessage('Start time must be in HH:MM format.'),
    body('endTime').matches(timeRegex).withMessage('End time must be in HH:MM format.'),
    body('venueId').isInt({ min: 1 }).withMessage('Please select a valid venue.'),
    handleValidationErrors,
  ],
  eventController.createEvent
);

// Admin or assigned Student: view single event details
router.get('/:id', requireAuth, eventIdParam, eventController.getEventById);

// Admin: update an event
router.patch(
  '/:id',
  requireAuth,
  requireRole('Admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid event ID.'),
    body('title')
      .optional()
      .trim()
      .isLength({ min: 3, max: 200 })
      .withMessage('Event title must be between 3 and 200 characters.'),
    body('eventType')
      .optional()
      .isIn(['Seminar', 'Defense'])
      .withMessage('Event type must be either Seminar or Defense.'),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('eventDate')
      .optional()
      .isISO8601()
      .withMessage('Please provide a valid event date (YYYY-MM-DD).'),
    body('startTime')
      .optional()
      .matches(timeRegex)
      .withMessage('Start time must be in HH:MM format.'),
    body('endTime').optional().matches(timeRegex).withMessage('End time must be in HH:MM format.'),
    body('venueId').optional().isInt({ min: 1 }).withMessage('Please select a valid venue.'),
    handleValidationErrors,
  ],
  eventController.updateEvent
);

// Admin: cancel an event (retains database history)
router.patch('/:id/cancel', requireAuth, requireRole('Admin'), eventIdParam, eventController.cancelEvent);

// Admin: manage student assignments for an event
router.get(
  '/:id/assignments',
  requireAuth,
  requireRole('Admin'),
  eventIdParam,
  assignmentController.getEventAssignments
);

router.post(
  '/:id/assignments',
  requireAuth,
  requireRole('Admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid event ID.'),
    body('projectTitle').optional({ nullable: true }).isString().isLength({ max: 255 }),
    handleValidationErrors,
  ],
  assignmentController.addEventAssignments
);

router.delete(
  '/:id/assignments/:assignmentId',
  requireAuth,
  requireRole('Admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid event ID.'),
    param('assignmentId').isInt({ min: 1 }).withMessage('Invalid assignment ID.'),
    handleValidationErrors,
  ],
  assignmentController.removeEventAssignment
);

module.exports = router;

