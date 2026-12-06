const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Please enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
    handleValidationErrors,
  ],
  authController.login
);

router.post(
  '/register',
  [
    body('fullName')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Full name must be between 2 and 120 characters.'),
    body('email')
      .trim()
      .isEmail()
      .withMessage('Please enter a valid email address.')
      .isLength({ max: 160 })
      .withMessage('Email address is too long.'),
    body('password')
      .isLength({ min: 8, max: 100 })
      .withMessage('Password must be at least 8 characters long.'),
    handleValidationErrors,
  ],
  authController.registerStudent
);

router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getCurrentUser);

module.exports = router;

