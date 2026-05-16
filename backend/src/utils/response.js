/**
 * Send a consistent success response.
 */
const success = (res, data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    ...data,
  });
};

/**
 * Send a consistent error response.
 */
const error = (res, message, statusCode = 400, details = null) => {
  const body = { success: false, message };
  if (details) body.details = details;
  return res.status(statusCode).json(body);
};

/**
 * Calculate business days (Mon–Fri) between two dates, inclusive.
 * Excludes weekends; does NOT subtract holidays (handled separately).
 */
const calcBusinessDays = (fromDate, toDate) => {
  let count = 0;
  const cur = new Date(fromDate);
  const end = new Date(toDate);
  cur.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

/**
 * Parse PostgreSQL errors into user-friendly messages.
 */
const pgErrorMessage = (err) => {
  if (err.code === '23505') return 'A record with this value already exists.';
  if (err.code === '23503') return 'Referenced record does not exist.';
  if (err.code === 'P0001') return err.message; // RAISE EXCEPTION from trigger
  if (err.code === 'P0002') return 'This operation is not permitted.';
  return 'An unexpected database error occurred.';
};

module.exports = { success, error, calcBusinessDays, pgErrorMessage };
