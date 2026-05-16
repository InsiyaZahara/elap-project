const express = require('express');
const router  = express.Router();
const { exportExcel, exportPDF } = require('../controllers/exportController');
const { protect } = require('../middleware/auth');

router.use(protect);

// GET /api/export/attendance/excel?month=2026-05
router.get('/attendance/excel', exportExcel);

// GET /api/export/attendance/pdf?month=2026-05
router.get('/attendance/pdf', exportPDF);

module.exports = router;
