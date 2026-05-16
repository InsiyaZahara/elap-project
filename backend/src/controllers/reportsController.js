const { query }          = require('../config/db');
const { success, error } = require('../utils/response');

/**
 * GET /api/reports/monthly/:user_id?month=2026-05
 * Monthly attendance summary for a user.
 */
const monthlyReport = async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.user_id);
    const month    = req.query.month || new Date().toISOString().slice(0, 7);

    // Employees can only view their own report
    if (req.user.role === 'employee' && req.user.id !== targetId) {
      return error(res, 'You can only view your own report.', 403);
    }

    const attendance = await query(
      `SELECT date, check_in, check_out, hours_worked, status
       FROM attendance
       WHERE user_id = $1
         AND date >= DATE_TRUNC('month', $2::DATE)
         AND date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'
       ORDER BY date`,
      [targetId, `${month}-01`]
    );

    const rows = attendance.rows;
    const summary = {
      month,
      total_working_days: rows.length,
      present:    rows.filter(r => r.status === 'present').length,
      absent:     rows.filter(r => r.status === 'absent').length,
      half_day:   rows.filter(r => r.status === 'half_day').length,
      on_leave:   rows.filter(r => r.status === 'on_leave').length,
      total_hours: rows.reduce((s, r) => s + parseFloat(r.hours_worked || 0), 0).toFixed(2),
      attendance_pct: rows.length
        ? ((rows.filter(r => ['present','half_day','on_leave'].includes(r.status)).length / rows.length) * 100).toFixed(1)
        : '0.0',
    };

    return success(res, { summary, records: rows });
  } catch (err) { next(err); }
};

/**
 * GET /api/reports/team/:manager_id?month=2026-05
 * Team-level attendance + leave summary.
 */
const teamReport = async (req, res, next) => {
  try {
    const managerId = parseInt(req.params.manager_id);
    const month     = req.query.month || new Date().toISOString().slice(0, 7);

    const result = await query(
      `SELECT u.id, u.first_name || ' ' || u.last_name AS employee_name,
              u.employee_code,
              COUNT(a.id)                                                     AS total_days,
              COUNT(a.id) FILTER (WHERE a.status = 'present')                AS present,
              COUNT(a.id) FILTER (WHERE a.status = 'absent')                 AS absent,
              COUNT(a.id) FILTER (WHERE a.status = 'half_day')               AS half_day,
              COUNT(a.id) FILTER (WHERE a.status = 'on_leave')               AS on_leave,
              COALESCE(SUM(a.hours_worked),0)                                AS total_hours,
              ROUND(
                COUNT(a.id) FILTER (WHERE a.status IN ('present','half_day','on_leave'))
                * 100.0 / NULLIF(COUNT(a.id),0), 1
              )                                                               AS attendance_pct
       FROM users u
       LEFT JOIN attendance a
         ON a.user_id = u.id
        AND a.date >= DATE_TRUNC('month', $2::DATE)
        AND a.date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'
       WHERE u.manager_id = $1 AND u.is_active = TRUE
       GROUP BY u.id
       ORDER BY u.first_name`,
      [managerId, `${month}-01`]
    );

    return success(res, { month, team_report: result.rows });
  } catch (err) { next(err); }
};

module.exports = { monthlyReport, teamReport };
