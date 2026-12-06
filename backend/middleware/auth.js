/**
 * Authentication middleware: ensures a valid logged-in session exists.
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in to continue.',
    });
  }
  next();
}

/**
 * Role-checking middleware factory: restricts route access to allowed roles.
 * Must be used after requireAuth.
 *
 * @param {...string} allowedRoles - e.g. 'Admin' or 'Student'
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    if (!allowedRoles.includes(req.session.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to perform this action.',
      });
    }

    next();
  };
}

module.exports = { requireAuth, requireRole };

