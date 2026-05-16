const { query, getClient } = require('../config/db');
const { success, error }   = require('../utils/response');

/**
 * POST /api/attendance/mark
 * Employee checks in or checks out.
 * Body: { action: 'checkin' | 'checkout' }
 */
const mark = async (req, res, next) => {
  const client = await getClient();
  try {
    const { action } = req.body;
    const userId = req.user.id;
    const today  = new Date().toISOString().split('T')[0];

    if (!['checkin', 'checkout'].includes(action)) {
      return error(res, 'action must be "checkin" or "checkout".', 400);
    }

    await client.query('BEGIN');

    // Check for existing record today
    const existing = await client.query(
      'SELECT id, check_in, check_out FROM attendance WHERE user_id = $1 AND date = $2',
      [userId, today]
    );

    let record;

    if (action === 'checkin') {
      if (existing.rows.length > 0) {
        await client.query('ROLLBACK');
        return error(res, 'You have already checked in today.', 409);
      }
      const result = await client.query(
        `INSERT INTO attendance (user_id, date, check_in, status)
         VALUES ($1, $2, NOW(), 'present')
         RETURNING *`,
        [userId, today]
      );
      record = result.rows[0];

    } else {
      // checkout
      if (existing.rows.length === 0) {
        await client.query('ROLLBACK');
        return error(res, 'You have not checked in today.', 400);
      }
      if (existing.rows[0].check_out) {
        await client.query('ROLLBACK');
        return error(res, 'You have already checked out today.', 409);
      }
      const result = await client.query(
        `UPDATE attendance SET check_out = NOW()
         WHERE user_id = $1 AND date = $2
         RETURNING *`,
        [userId, today]
      );
      record = result.rows[0];
    }

    await client.query('COMMIT');
    return success(res, {
      message: action === 'checkin' ? 'Checked in successfully.' : 'Checked out successfully.',
      attendance: record,
    });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * GET /api/attendance/my?month=2026-05
 * Employee views their own attendance records.
 */
const myAttendance = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { month } = req.query; // format: YYYY-MM

    let dateFilter = '';
    const params = [userId];

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      dateFilter = `AND date >= DATE_TRUNC('month', $2::DATE)
                    AND date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'`;
      params.push(`${month}-01`);
    }

    const result = await query(
      `SELECT id, date, check_in, check_out, hours_worked, status, notes
       FROM attendance
       WHERE user_id = $1 ${dateFilter}
       ORDER BY date DESC`,
      params
    );

    // Summary stats
    const records = result.rows;
    const summary = {
      total:     records.length,
      present:   records.filter(r => r.status === 'present').length,
      absent:    records.filter(r => r.status === 'absent').length,
      half_day:  records.filter(r => r.status === 'half_day').length,
      on_leave:  records.filter(r => r.status === 'on_leave').length,
    };

    return success(res, { summary, attendance: records });

  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/attendance/team?date=2026-05-06&employee_id=5
 * Manager views attendance of their direct reports.
 */
const teamAttendance = async (req, res, next) => {
  try {
    const managerId = req.user.id;
    const { date, employee_id, month } = req.query;

    let whereClause = 'WHERE u.manager_id = $1';
    const params = [managerId];

    if (employee_id) {
      params.push(employee_id);
      whereClause += ` AND u.id = $${params.length}`;
    }

    if (date) {
      params.push(date);
      whereClause += ` AND a.date = $${params.length}`;
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      params.push(`${month}-01`);
      whereClause += ` AND a.date >= DATE_TRUNC('month', $${params.length}::DATE)
                       AND a.date <  DATE_TRUNC('month', $${params.length}::DATE) + INTERVAL '1 month'`;
    }

    const result = await query(
      `SELECT a.id, a.date, a.check_in, a.check_out, a.hours_worked, a.status,
              u.id AS user_id, u.first_name || ' ' || u.last_name AS employee_name,
              u.employee_code, d.name AS department
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN departments d ON d.id = u.department_id
       ${whereClause}
       ORDER BY a.date DESC, u.first_name`,
      params
    );

    return success(res, { count: result.rows.length, attendance: result.rows });

  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/attendance?department_id=1&month=2026-05
 * Admin views org-wide attendance.
 */
const allAttendance = async (req, res, next) => {
  try {
    const { department_id, employee_id, month, date } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (department_id) {
      params.push(department_id);
      whereClause += ` AND u.department_id = $${params.length}`;
    }
    if (employee_id) {
      params.push(employee_id);
      whereClause += ` AND u.id = $${params.length}`;
    }
    if (date) {
      params.push(date);
      whereClause += ` AND a.date = $${params.length}`;
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      params.push(`${month}-01`);
      whereClause += ` AND a.date >= DATE_TRUNC('month', $${params.length}::DATE)
                       AND a.date <  DATE_TRUNC('month', $${params.length}::DATE) + INTERVAL '1 month'`;
    }

    const result = await query(
      `SELECT a.id, a.date, a.check_in, a.check_out, a.hours_worked, a.status,
              u.id AS user_id, u.first_name || ' ' || u.last_name AS employee_name,
              u.employee_code, u.role,
              d.name AS department
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN departments d ON d.id = u.department_id
       ${whereClause}
       ORDER BY a.date DESC, u.first_name`,
      params
    );

    return success(res, { count: result.rows.length, attendance: result.rows });

  } catch (err) {
    next(err);
  }
};

module.exports = { mark, myAttendance, teamAttendance, allAttendance };
