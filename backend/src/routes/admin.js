const express = require('express');
const router  = express.Router();
const { listEmployees, updateEmployee, deactivateEmployee, listDepartments } = require('../controllers/adminController');
const { monthlyReport, teamReport } = require('../controllers/reportsController');
const { protect, managerOnly, adminOnly } = require('../middleware/auth');

// GET /api/admin/departments — public (needed for register page dropdown)
router.get('/departments/public', listDepartments);

router.use(protect);

// Admin — employees
router.get  ('/employees',                 adminOnly, listEmployees);
router.put  ('/employees/:id',             adminOnly, updateEmployee);
router.put  ('/employees/:id/deactivate',  adminOnly, deactivateEmployee);

// Admin — departments
router.get  ('/departments',               adminOnly, listDepartments);

// Reports — monthly (employee can view own, manager/admin can view anyone)
router.get  ('/reports/monthly/:user_id',  monthlyReport);

// Reports — team (manager/admin only)
router.get  ('/reports/team/:manager_id',  managerOnly, teamReport);

module.exports = router;
