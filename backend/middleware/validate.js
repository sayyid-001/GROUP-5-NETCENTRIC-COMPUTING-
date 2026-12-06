const { validationResult } = require('express-validator');

/**
 * Collects express-validator errors and returns a consistent 400 JSON payload.
 */
function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));

  return res.status(400).json({
    success: false,
    message: errors[0].message,
    errors,
  });
}

module.exports = { handleValidationErrors };

