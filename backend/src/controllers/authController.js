const bcrypt         = require('bcryptjs');
const { sendOTPEmail, sendWelcomeEmail, sendPasswordResetEmail } = require('../utils/email');
const crypto           = require('crypto');
const { query }      = require('../config/db');
const { signToken }  = require('../utils/jwt');
const { success, error } = require('../utils/response');

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Returns: { token, user }
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return error(res, 'Email and password are required.', 400);
    }

    // Fetch user (include password_hash for comparison)
    const result = await query(
      `SELECT id, uuid, first_name, last_name, email, password_hash,
              role, department_id, manager_id, is_active, must_change_pw,
              email_verified, failed_login_attempts, locked_until
       FROM users WHERE email = $1`,
      [email.toLowerCase().trim()]
    );

    const user = result.rows[0];

    if (!user) {
      return error(res, 'Invalid email or password.', 401);
    }

    if (!user.is_active) {
      return error(res, 'Your account has been deactivated. Contact HR.', 403);
    }

    // Block login if email not verified
    if (!user.email_verified) {
      return error(res, 'Please verify your email before logging in. Check your inbox for the OTP.', 403, {
        email_verified: false,
        user_id: user.id,
        action: 'verify_email',
      });
    }

    // Check account lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minutesLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return error(res, `Account locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).`, 423);
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      // Increment failed attempts
      const attempts = (user.failed_login_attempts || 0) + 1;
      const lockUpdate = attempts >= 5
        ? `failed_login_attempts = ${attempts}, locked_until = NOW() + INTERVAL '30 minutes'`
        : `failed_login_attempts = ${attempts}`;
      await query(`UPDATE users SET ${lockUpdate} WHERE id = $1`, [user.id]);

      if (attempts >= 5) {
        return error(res, 'Too many failed attempts. Account locked for 30 minutes.', 423);
      }
      return error(res, `Invalid email or password. ${5 - attempts} attempt(s) remaining.`, 401);
    }

    // Reset failed attempts on success
    await query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1',
      [user.id]
    );

    // Update last_login_at
    await query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );

    const token = signToken(user);

    // Strip sensitive fields before sending
    const { password_hash, ...safeUser } = user;

    return success(res, {
      message: 'Login successful.',
      token,
      user: safeUser,
    });

  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/signup  [Admin only]
 * Body: { first_name, last_name, email, password, role, department_id, manager_id }
 * Returns: { user }
 */
const signup = async (req, res, next) => {
  try {
    const {
      first_name, last_name, email, password,
      role = 'employee', department_id, manager_id, phone, date_of_joining
    } = req.body;

    if (!first_name || !last_name || !email || !password) {
      return error(res, 'first_name, last_name, email, and password are required.', 400);
    }

    if (password.length < 8) {
      return error(res, 'Password must be at least 8 characters.', 400);
    }

    const validRoles = ['employee', 'manager', 'admin'];
    if (!validRoles.includes(role)) {
      return error(res, `Role must be one of: ${validRoles.join(', ')}.`, 400);
    }

    // Check duplicate email
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.rows.length > 0) {
      return error(res, 'An account with this email already exists.', 409);
    }

    const password_hash = await bcrypt.hash(password, 12);

    // Generate unique employee code
    const maxResult2 = await query('SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM users');
    let nextNum2 = parseInt(maxResult2.rows[0].next_num);
    let employee_code;
    while (true) {
      employee_code = `EMP-${String(nextNum2).padStart(4, '0')}`;
      const codeCheck2 = await query('SELECT id FROM users WHERE employee_code = $1', [employee_code]);
      if (codeCheck2.rows.length === 0) break;
      nextNum2++;
    }

    const insertResult = await query(
      `INSERT INTO users
         (first_name, last_name, email, password_hash, role,
          department_id, manager_id, employee_code, phone, date_of_joining)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id, uuid, first_name, last_name, email, role,
                 department_id, manager_id, employee_code, is_active, must_change_pw, created_at`,
      [
        first_name.trim(), last_name.trim(), email.toLowerCase().trim(),
        password_hash, role, department_id || null, manager_id || null,
        employee_code, phone || null, date_of_joining || null,
      ]
    );

    const newUser = insertResult.rows[0];

    // Provision leave balances for current year
    const year = new Date().getFullYear();
    const leaveTypes = [
      { type: 'casual', days: 12 },
      { type: 'sick',   days: 12 },
      { type: 'annual', days: role === 'manager' ? 18 : 15 },
    ];
    for (const lt of leaveTypes) {
      await query(
        `INSERT INTO leave_balances (user_id, leave_type, year, total_days)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [newUser.id, lt.type, year, lt.days]
      );
    }

    return success(res, { message: 'Employee account created.', user: newUser }, 201);

  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 * Returns the currently logged-in user's profile.
 */
const me = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.uuid, u.first_name, u.last_name, u.email, u.role,
              u.employee_code, u.phone, u.date_of_joining, u.must_change_pw,
              u.last_login_at, u.created_at,
              d.name AS department_name,
              m.first_name || ' ' || m.last_name AS manager_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users m       ON m.id = u.manager_id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (!result.rows[0]) return error(res, 'User not found.', 404);
    return success(res, { user: result.rows[0] });

  } catch (err) {
    next(err);
  }
};


/**
 * POST /api/auth/register  — Public self-registration
 * Any new employee can create their own account.
 * Body: { first_name, last_name, email, password, role, department_id, phone, date_of_joining }
 */
const register = async (req, res, next) => {
  try {
    const {
      first_name, last_name, email, password,
      role = 'employee', department_id, phone, date_of_joining
    } = req.body;

    if (!first_name || !last_name || !email || !password)
      return error(res, 'first_name, last_name, email, and password are required.', 400);

    if (password.length < 8)
      return error(res, 'Password must be at least 8 characters.', 400);

    // Only allow employee or manager roles on self-registration
    if (!['employee', 'manager'].includes(role))
      return error(res, 'Role must be employee or manager.', 400);

    // Check duplicate email
    const existing = await query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    if (existing.rows.length > 0)
      return error(res, 'An account with this email already exists.', 409);

    const password_hash = await bcrypt.hash(password, 12);

    // Generate unique employee code using MAX id approach
    const maxResult = await query('SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM users');
    let nextNum = parseInt(maxResult.rows[0].next_num);
    let employee_code;
    // Keep incrementing until we find a unique code
    while (true) {
      employee_code = `EMP-${String(nextNum).padStart(4, '0')}`;
      const codeCheck = await query('SELECT id FROM users WHERE employee_code = $1', [employee_code]);
      if (codeCheck.rows.length === 0) break;
      nextNum++;
    }

    const insertResult = await query(
      `INSERT INTO users
         (first_name, last_name, email, password_hash, role,
          department_id, employee_code, phone, date_of_joining, must_change_pw)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE)
       RETURNING id, uuid, first_name, last_name, email, role,
                 department_id, employee_code, is_active, created_at`,
      [
        first_name.trim(), last_name.trim(),
        email.toLowerCase().trim(), password_hash, role,
        department_id || null, employee_code,
        phone || null, date_of_joining || null,
      ]
    );

    const newUser = insertResult.rows[0];

    // Provision leave balances for current year
    const year = new Date().getFullYear();
    const leaveTypes = [
      { type: 'casual', days: 12 },
      { type: 'sick',   days: 12 },
      { type: 'annual', days: role === 'manager' ? 18 : 15 },
    ];
    for (const lt of leaveTypes) {
      await query(
        `INSERT INTO leave_balances (user_id, leave_type, year, total_days)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [newUser.id, lt.type, year, lt.days]
      );
    }

    // Generate and send OTP
    const otp = String(require('crypto').randomInt(100000, 999999));
    await query(
      `INSERT INTO otp_verifications (user_id, otp_code, purpose, expires_at)
       VALUES ($1, $2, 'email_verification', NOW() + INTERVAL '10 minutes')`,
      [newUser.id, otp]
    );

    // Send OTP email (non-blocking)
    try {
      await sendOTPEmail(newUser.email, newUser.first_name, otp, 'email_verification');
    } catch (emailErr) {
      console.error('OTP email failed:', emailErr.message);
    }

    // Send welcome email (non-blocking)
    try {
      await sendWelcomeEmail(newUser.email, newUser.first_name, newUser.employee_code, newUser.role);
    } catch (emailErr) {
      console.error('Welcome email failed:', emailErr.message);
    }

    return success(res, {
      message: 'Account created! Please check your email for a 6-digit OTP to verify your account.',
      user: newUser,
      requires_verification: true,
    }, 201);

  } catch (err) {
    next(err);
  }
};


/**
 * POST /api/auth/forgot-password  — Public
 * Sends password reset OTP to registered email.
 * Body: { email }
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return error(res, 'Email is required.', 400);

    const result = await query(
      'SELECT id, first_name, last_name, is_active FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    const user = result.rows[0];

    // Always return success even if email not found (security: don't reveal existence)
    if (!user || !user.is_active) {
      return success(res, {
        message: 'If this email is registered, an OTP has been sent.',
      });
    }

    // Rate limit: max 3 reset OTPs per hour
    const recentOTPs = await query(
      `SELECT COUNT(*) FROM otp_verifications
       WHERE user_id = $1 AND purpose = 'password_reset'
         AND created_at > NOW() - INTERVAL '1 hour'`,
      [user.id]
    );
    if (parseInt(recentOTPs.rows[0].count) >= 3) {
      return error(res, 'Too many reset requests. Please wait 1 hour.', 429);
    }

    // Invalidate previous reset OTPs
    await query(
      `UPDATE otp_verifications SET expires_at = NOW()
       WHERE user_id = $1 AND purpose = 'password_reset' AND verified_at IS NULL`,
      [user.id]
    );

    // Generate OTP
    const otp = String(crypto.randomInt(100000, 999999));
    await query(
      `INSERT INTO otp_verifications (user_id, otp_code, purpose, expires_at)
       VALUES ($1, $2, 'password_reset', NOW() + INTERVAL '10 minutes')`,
      [user.id, otp]
    );

    // Send password reset email
    try {
      await sendPasswordResetEmail(user.email || email, user.first_name, otp);
    } catch (emailErr) {
      console.error('Password reset email failed:', emailErr.message);
      return error(res, 'Failed to send reset email. Please try again later.', 503);
    }

    return success(res, {
      message: 'If this email is registered, an OTP has been sent.',
      user_id: user.id, // needed for next step
    });

  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/reset-password  — Public
 * Resets password after OTP verification.
 * Body: { user_id, otp_code, new_password }
 */
const resetPassword = async (req, res, next) => {
  const client = await getClient();
  try {
    const { user_id, otp_code, new_password } = req.body;

    if (!user_id || !otp_code || !new_password)
      return error(res, 'user_id, otp_code, and new_password are required.', 400);

    if (new_password.length < 8)
      return error(res, 'Password must be at least 8 characters.', 400);

    if (!/^\d{6}$/.test(otp_code))
      return error(res, 'OTP must be 6 digits.', 400);

    await client.query('BEGIN');

    // Find valid OTP
    const otpResult = await client.query(
      `SELECT id, otp_code, attempts FROM otp_verifications
       WHERE user_id = $1 AND purpose = 'password_reset'
         AND verified_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [user_id]
    );

    if (!otpResult.rows[0]) {
      await client.query('ROLLBACK');
      return error(res, 'OTP has expired or does not exist. Please request a new one.', 400);
    }

    const otpRecord = otpResult.rows[0];

    if (otpRecord.attempts >= 5) {
      await client.query('ROLLBACK');
      return error(res, 'Too many incorrect attempts. Request a new OTP.', 429);
    }

    // Increment attempts
    await client.query(
      'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1',
      [otpRecord.id]
    );

    if (otpRecord.otp_code !== otp_code) {
      await client.query('COMMIT');
      const remaining = 5 - (otpRecord.attempts + 1);
      return error(res, `Incorrect OTP. ${remaining} attempt(s) remaining.`, 400);
    }

    // Mark OTP as used
    await client.query(
      'UPDATE otp_verifications SET verified_at = NOW() WHERE id = $1',
      [otpRecord.id]
    );

    // Hash new password and update
    const password_hash = await bcrypt.hash(new_password, 12);
    await client.query(
      `UPDATE users
       SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL,
           must_change_pw = FALSE
       WHERE id = $2`,
      [password_hash, user_id]
    );

    await client.query('COMMIT');
    return success(res, { message: 'Password reset successfully. Please log in with your new password.' });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

module.exports = { login, signup, register, me, forgotPassword, resetPassword };