/**
 * Handle unmatched API routes with a clean 404 JSON response.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: 'The requested API endpoint was not found.',
  });
}

/**
 * Centralized error handler.
 * Logs details on the server for debugging while returning a safe, generic
 * message to the client so internal SQL details or stack traces are never exposed.
 */
function errorHandler(err, req, res, _next) {
  console.error('Unhandled server error:', err.message);

  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const clientMessage =
    statusCode < 500 && err.expose
      ? err.message
      : 'An unexpected server error occurred. Please try again later.';

  res.status(statusCode).json({
    success: false,
    message: clientMessage,
  });
}

module.exports = { notFoundHandler, errorHandler };

