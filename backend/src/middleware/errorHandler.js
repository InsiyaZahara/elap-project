const { pgErrorMessage } = require('../utils/response');

/**
 * Global error handler — must be the LAST middleware registered in server.js.
 * Catches anything passed to next(err).
 */
const errorHandler = (err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path}:`, err.message);

  // PostgreSQL errors
  if (err.code && err.code.match(/^[0-9P]/)) {
    return res.status(400).json({
      success: false,
      message: pgErrorMessage(err),
    });
  }

  // Validation / known app errors
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  // Fallback
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : err.message,
  });
};

/**
 * 404 handler — catches unmatched routes.
 */
const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.path}`,
  });
};

module.exports = { errorHandler, notFound };
