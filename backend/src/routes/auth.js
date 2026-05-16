const express = require('express');
const router  = express.Router();
const { login, signup, register, me, forgotPassword, resetPassword } = require('../controllers/authController');
const { sendOTP, verifyOTP, verificationStatus } = require('../controllers/otpController');
const { protect, adminOnly } = require('../middleware/auth');

// POST /api/auth/login    — public
router.post('/login', login);

// POST /api/auth/register — public self-registration
router.post('/register', register);

// POST /api/auth/signup  — admin only
router.post('/signup', protect, adminOnly, signup);

// GET  /api/auth/me      — any logged-in user
router.get('/me', protect, me);

// Password reset routes — public
router.post('/forgot-password', forgotPassword);
router.post('/reset-password',  resetPassword);

// OTP routes — public
router.post('/send-otp',              sendOTP);
router.post('/verify-otp',            verifyOTP);
router.get ('/verification-status/:user_id', verificationStatus);

module.exports = router;
