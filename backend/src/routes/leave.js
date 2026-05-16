const express = require('express');
const router  = express.Router();
const {
  applyLeave, myLeaves, myBalance,
  pendingLeaves, approveLeave, rejectLeave, cancelLeave, allLeaves,
} = require('../controllers/leaveController');
const { protect, managerOnly, adminOnly } = require('../middleware/auth');

router.use(protect);

// Employee routes
router.post  ('/',             applyLeave);      // POST   /api/leave
router.get   ('/my',          myLeaves);         // GET    /api/leave/my
router.get   ('/balance',     myBalance);        // GET    /api/leave/balance
router.put   ('/cancel/:id',  cancelLeave);      // PUT    /api/leave/cancel/:id

// Manager routes
router.get   ('/pending',     managerOnly, pendingLeaves);    // GET /api/leave/pending
router.put   ('/approve/:id', managerOnly, approveLeave);     // PUT /api/leave/approve/:id
router.put   ('/reject/:id',  managerOnly, rejectLeave);      // PUT /api/leave/reject/:id

// Admin routes
router.get   ('/all',         adminOnly, allLeaves);          // GET /api/leave/all

module.exports = router;
