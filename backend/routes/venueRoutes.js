const express = require('express');
const { body, param } = require('express-validator');
const venueController = require('../controllers/venueController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireRole('Admin'));

router.get('/', venueController.listVenues);

router.post(
  '/',
  [
    body('venueName')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Venue name must be between 2 and 120 characters.'),
    body('location')
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Venue location must be between 2 and 200 characters.'),
    body('capacity')
      .optional({ nullable: true, checkFalsy: true })
      .isInt({ min: 1, max: 5000 })
      .withMessage('Capacity must be a positive whole number.'),
    body('availabilityStatus')
      .optional()
      .isIn(['Available', 'Maintenance', 'Unavailable'])
      .withMessage('Availability status must be Available, Maintenance, or Unavailable.'),
    handleValidationErrors,
  ],
  venueController.createVenue
);

router.patch(
  '/:id',
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid venue ID.'),
    body('venueName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Venue name must be between 2 and 120 characters.'),
    body('location')
      .optional()
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Venue location must be between 2 and 200 characters.'),
    body('capacity')
      .optional({ nullable: true, checkFalsy: true })
      .isInt({ min: 1, max: 5000 })
      .withMessage('Capacity must be a positive whole number.'),
    body('availabilityStatus')
      .optional()
      .isIn(['Available', 'Maintenance', 'Unavailable'])
      .withMessage('Availability status must be Available, Maintenance, or Unavailable.'),
    handleValidationErrors,
  ],
  venueController.updateVenue
);

module.exports = router;

