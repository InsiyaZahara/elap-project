require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');

const authRoutes       = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes      = require('./routes/leave');
const adminRoutes      = require('./routes/admin');
const exportRoutes     = require('./routes/export');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const { pool }         = require('./config/db');
const rateLimit        = require('express-rate-limit');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Security & logging middleware ──────────────────────────
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── CORS ───────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));

// ── Rate limiting ─────────────────────────────────────────
// General API limiter
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
}));

// Strict limiter for auth routes
app.use('/api/auth/login',      rateLimit({ windowMs: 15 * 60 * 1000, max: 10,  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' } }));
app.use('/api/auth/register',   rateLimit({ windowMs: 60 * 60 * 1000, max: 5,   message: { success: false, message: 'Too many registrations from this IP.' } }));
app.use('/api/auth/send-otp',   rateLimit({ windowMs: 60 * 60 * 1000, max: 5,   message: { success: false, message: 'Too many OTP requests. Wait 1 hour.' } }));
app.use('/api/auth/verify-otp', rateLimit({ windowMs: 15 * 60 * 1000, max: 15,  message: { success: false, message: 'Too many verification attempts.' } }));

// ── Body parsing ─────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ── Health check ───────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

// ── API Routes ─────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave',      leaveRoutes);
app.use('/api/admin',      adminRoutes);
app.use('/api/export',     exportRoutes);

// ── 404 & error handlers (must be last) ───────────────────
app.use(notFound);
app.use(errorHandler);

// ── Start server ───────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  ELAP Backend running on http://localhost:${PORT}`);
  console.log(`📋  Health check: http://localhost:${PORT}/health`);
  console.log(`🌍  Environment: ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = app; // for tests
