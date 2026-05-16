const { verifyToken } = require('../utils/jwt');
const { error }       = require('../utils/response');

/**
 * protect — verifies JWT on every protected route.
 * Attaches decoded payload to req.user.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return error(res, 'No token provided. Please log in.', 401);
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 'Your session has expired. Please log in again.', 401);
    }
    return error(res, 'Invalid token. Please log in again.', 401);
  }
};

/**
 * Role guard factory — returns middleware that allows only the given roles.
 * Usage: allowRoles('manager', 'admin')
 */
const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user) {
    return error(res, 'Unauthorized.', 401);
  }
  if (!roles.includes(req.user.role)) {
    return error(
      res,
      `Access denied. Required role(s): ${roles.join(', ')}.`,
      403
    );
  }
  next();
};

// Shorthand guards used throughout routes
const employeeOnly = allowRoles('employee', 'manager', 'admin'); // all logged-in users
const managerOnly  = allowRoles('manager', 'admin');
const adminOnly    = allowRoles('admin');

module.exports = { protect, allowRoles, employeeOnly, managerOnly, adminOnly };
