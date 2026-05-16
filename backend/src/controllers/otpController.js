const crypto             = require('crypto');
const { query, getClient } = require('../config/db');
const { sendOTPEmail }   = require('../utils/email');
const { success, error } = require('../utils/response');

// Generate a secure 6-digit OTP
const generateOTP = () => {
  return String(crypto.randomInt(100000, 999999));
};

/**
 * POST /api/auth/send-otp
 * Sends a fresh OTP to the user's email.
 * Called automatically after registration, or manually via "Resend".
 * Body: { user_id } OR uses req.user.id if authenticated
 */
const sendOTP = async (req, res, next) => {
  try {
    const userId = req.body.user_id || req.user?.id;
    if (!userId) return error(res, 'user_id is required.', 400);

    // Fetch user
    const userResult = await query(
      'SELECT id, first_name, last_name, email, email_verified FROM users WHERE id = $1',
      [userId]
    );
    const user = userResult.rows[0];
    if (!user)              return error(res, 'User not found.', 404);
    if (user.email_verified) return error(res, 'Email is already verified.', 400);

    // Rate limit: max 3 OTPs per hour
    const recentOTPs = await query(
      `SELECT COUNT(*) FROM otp_verifications
       WHERE user_id = $1
         AND purpose = 'email_verification'
         AND created_at > NOW() - INTERVAL '1 hour'`,
      [userId]
    );
    if (parseInt(recentOTPs.rows[0].count) >= 3) {
      return error(res, 'Too many OTP requests. Please wait 1 hour before requesting again.', 429);
    }

    // Invalidate all previous OTPs for this user+purpose
    await query(
      `UPDATE otp_verifications
       SET expires_at = NOW()
       WHERE user_id = $1 AND purpose = 'email_verification' AND verified_at IS NULL`,
      [userId]
    );

    // Generate and store new OTP
    const otp = generateOTP();
    await query(
      `INSERT INTO otp_verifications (user_id, otp_code, purpose, expires_at)
       VALUES ($1, $2, 'email_verification', NOW() + INTERVAL '10 minutes')`,
      [userId, otp]
    );

    // Send email
    await sendOTPEmail(
      user.email,
      user.first_name,
      otp,
      'email_verification'
    );

    return success(res, {
      message: `OTP sent to ${maskEmail(user.email)}. Valid for 10 minutes.`,
      email:   maskEmail(user.email),
    });

  } catch (err) {
    // Email send failure — don't crash the app
    if (err.code === 'EAUTH' || err.responseCode === 535) {
      return error(res, 'Email service not configured. Please contact your administrator.', 503);
    }
    next(err);
  }
};

/**
 * POST /api/auth/verify-otp
 * Verifies the OTP entered by the user.
 * Body: { user_id, otp_code }
 */
const verifyOTP = async (req, res, next) => {
  const client = await getClient();
  try {
    const { user_id, otp_code } = req.body;

    if (!user_id || !otp_code)
      return error(res, 'user_id and otp_code are required.', 400);

    if (!/^\d{6}$/.test(otp_code))
      return error(res, 'OTP must be a 6-digit number.', 400);

    await client.query('BEGIN');

    // Find the latest valid OTP
    const otpResult = await client.query(
      `SELECT id, otp_code, expires_at, attempts, verified_at
       FROM otp_verifications
       WHERE user_id = $1
         AND purpose = 'email_verification'
         AND verified_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [user_id]
    );

    if (!otpResult.rows[0]) {
      await client.query('ROLLBACK');
      return error(res, 'OTP has expired or does not exist. Please request a new one.', 400);
    }

    const otpRecord = otpResult.rows[0];

    // Max 5 attempts
    if (otpRecord.attempts >= 5) {
      await client.query('ROLLBACK');
      return error(res, 'Too many incorrect attempts. Please request a new OTP.', 429);
    }

    // Increment attempt count
    await client.query(
      'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1',
      [otpRecord.id]
    );

    // Check OTP match
    if (otpRecord.otp_code !== otp_code) {
      await client.query('COMMIT');
      const remaining = 5 - (otpRecord.attempts + 1);
      return error(res, `Incorrect OTP. ${remaining} attempt(s) remaining.`, 400);
    }

    // Mark OTP as verified
    await client.query(
      'UPDATE otp_verifications SET verified_at = NOW() WHERE id = $1',
      [otpRecord.id]
    );

    // Mark user email as verified
    await client.query(
      'UPDATE users SET email_verified = TRUE WHERE id = $1',
      [user_id]
    );

    await client.query('COMMIT');

    return success(res, {
      message: 'Email verified successfully! You can now log in.',
    });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * GET /api/auth/verification-status/:user_id
 * Check if a user's email is verified (used by frontend to poll)
 */
const verificationStatus = async (req, res, next) => {
  try {
    const result = await query(
      'SELECT email_verified, email FROM users WHERE id = $1',
      [req.params.user_id]
    );
    if (!result.rows[0]) return error(res, 'User not found.', 404);

    return success(res, {
      email_verified: result.rows[0].email_verified,
      email:          maskEmail(result.rows[0].email),
    });
  } catch (err) {
    next(err);
  }
};

// Helper: mask email for display (sn***@elap.dev)
const maskEmail = (email) => {
  const [local, domain] = email.split('@');
  const masked = local.slice(0, 2) + '***';
  return `${masked}@${domain}`;
};

module.exports = { sendOTP, verifyOTP, verificationStatus };
