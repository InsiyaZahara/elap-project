const express = require('express');
const router  = express.Router();
const { mark, myAttendance, teamAttendance, allAttendance } = require('../controllers/attendanceController');
const { protect, managerOnly, adminOnly } = require('../middleware/auth');

// All attendance routes require login
router.use(protect);

// POST /api/attendance/mark       — employee checks in/out
router.post('/mark', mark);

// GET  /api/attendance/my         — own records
router.get('/my', myAttendance);

// GET  /api/attendance/team       — manager: team records
router.get('/team', managerOnly, teamAttendance);

// GET  /api/attendance/all        — admin: org-wide records
router.get('/all', adminOnly, allAttendance);

module.exports = router;
