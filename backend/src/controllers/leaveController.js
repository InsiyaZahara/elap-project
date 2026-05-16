const { query, getClient }   = require('../config/db');
const { sendLeaveAppliedEmail, sendLeaveStatusEmail } = require('../utils/email');
const { success, error, calcBusinessDays } = require('../utils/response');

/**
 * POST /api/leave/apply
 * Body: { leave_type, from_date, to_date, reason }
 */
const applyLeave = async (req, res, next) => {
  const client = await getClient();
  try {
    const { leave_type, from_date, to_date, reason } = req.body;
    const userId = req.user.id;

    // Validate required fields
    if (!leave_type || !from_date || !to_date || !reason) {
      return error(res, 'leave_type, from_date, to_date, and reason are required.', 400);
    }
    if (!['casual', 'sick', 'annual'].includes(leave_type)) {
      return error(res, 'leave_type must be casual, sick, or annual.', 400);
    }
    if (reason.trim().length < 10) {
      return error(res, 'Reason must be at least 10 characters.', 400);
    }

    const from = new Date(from_date);
    const to   = new Date(to_date);
    if (isNaN(from) || isNaN(to)) {
      return error(res, 'Invalid date format. Use YYYY-MM-DD.', 400);
    }
    if (to < from) {
      return error(res, 'to_date must be on or after from_date.', 400);
    }

    // Disallow past leave (except sick leave which can be backdated 1 day)
    const today = new Date(); today.setHours(0,0,0,0);
    if (leave_type !== 'sick' && from < today) {
      return error(res, 'Leave cannot start in the past (except sick leave).', 400);
    }

    const total_days = calcBusinessDays(from_date, to_date);
    if (total_days === 0) {
      return error(res, 'Leave period contains no business days.', 400);
    }

    await client.query('BEGIN');

    // Check leave balance
    const year = from.getFullYear();
    const balResult = await client.query(
      `SELECT total_days, used_days, pending_days
       FROM leave_balances
       WHERE user_id = $1 AND leave_type = $2 AND year = $3`,
      [userId, leave_type, year]
    );

    if (!balResult.rows[0]) {
      await client.query('ROLLBACK');
      return error(res, `No leave balance found for ${leave_type} in ${year}.`, 400);
    }

    const { total_days: total, used_days: used, pending_days: pending } = balResult.rows[0];
    const available = total - used - pending;

    if (total_days > available) {
      await client.query('ROLLBACK');
      return error(
        res,
        `Insufficient ${leave_type} leave balance. Available: ${available} day(s), Requested: ${total_days} day(s).`,
        400
      );
    }

    // Insert leave request (overlap check done by DB trigger)
    const insertResult = await client.query(
      `INSERT INTO leave_requests
         (user_id, leave_type, from_date, to_date, total_days, reason)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [userId, leave_type, from_date, to_date, total_days, reason.trim()]
    );

    // Reserve pending days
    await client.query(
      `UPDATE leave_balances
       SET pending_days = pending_days + $1
       WHERE user_id = $2 AND leave_type = $3 AND year = $4`,
      [total_days, userId, leave_type, year]
    );

    await client.query('COMMIT');

    // Notify manager by email (non-blocking)
    try {
      const userResult = await query(
        `SELECT u.first_name, u.last_name,
                m.email AS mgr_email,
                m.first_name AS mgr_first,
                m.last_name  AS mgr_last
         FROM users u
         LEFT JOIN users m ON m.id = u.manager_id
         WHERE u.id = $1`,
        [userId]
      );
      const u = userResult.rows[0];
      if (u && u.mgr_email) {
        await sendLeaveAppliedEmail(
          u.mgr_email,
          `${u.mgr_first} ${u.mgr_last}`,
          `${u.first_name} ${u.last_name}`,
          leave_type,
          new Date(from_date).toDateString(),
          new Date(to_date).toDateString(),
          total_days,
          reason.trim()
        );
      }
    } catch (emailErr) {
      console.error('Apply notification email failed:', emailErr.message);
    }

    return success(res, {
      message: 'Leave request submitted successfully.',
      leave_request: insertResult.rows[0],
    }, 201);

  } catch (err) {
    await client.query('ROLLBACK');
    // Overlap trigger raises P0001
    if (err.code === 'P0001') {
      return error(res, err.message, 409);
    }
    next(err);
  } finally {
    client.release();
  }
};

/**
 * GET /api/leave/my?status=pending&year=2026
 * Employee views their own leave requests.
 */
const myLeaves = async (req, res, next) => {
  try {
    const { status, year } = req.query;
    const params = [req.user.id];
    let where = 'WHERE lr.user_id = $1';

    if (status) {
      params.push(status);
      where += ` AND lr.status = $${params.length}`;
    }
    if (year) {
      params.push(year);
      where += ` AND EXTRACT(YEAR FROM lr.from_date) = $${params.length}`;
    }

    const result = await query(
      `SELECT lr.id, lr.uuid, lr.leave_type, lr.from_date, lr.to_date,
              lr.total_days, lr.reason, lr.status, lr.rejection_reason,
              lr.actioned_at, lr.created_at,
              m.first_name || ' ' || m.last_name AS approver_name
       FROM leave_requests lr
       LEFT JOIN users m ON m.id = lr.approver_id
       ${where}
       ORDER BY lr.created_at DESC`,
      params
    );

    return success(res, { count: result.rows.length, leave_requests: result.rows });

  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/leave/balance?year=2026
 * Employee views their leave balance.
 */
const myBalance = async (req, res, next) => {
  try {
    const year = req.query.year || new Date().getFullYear();
    const result = await query(
      `SELECT leave_type, total_days, used_days, pending_days,
              (total_days - used_days - pending_days) AS remaining_days
       FROM leave_balances
       WHERE user_id = $1 AND year = $2
       ORDER BY leave_type`,
      [req.user.id, year]
    );
    return success(res, { year, balances: result.rows });

  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/leave/pending
 * Manager views pending leave requests from direct reports.
 */
const pendingLeaves = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT lr.id, lr.uuid, lr.leave_type, lr.from_date, lr.to_date,
              lr.total_days, lr.reason, lr.status, lr.created_at,
              e.id AS employee_id, e.uuid AS employee_uuid,
              e.first_name || ' ' || e.last_name AS employee_name,
              e.employee_code, d.name AS department
       FROM leave_requests lr
       JOIN users e ON e.id = lr.user_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE e.manager_id = $1 AND lr.status = 'pending'
       ORDER BY lr.created_at ASC`,
      [req.user.id]
    );
    return success(res, { count: result.rows.length, leave_requests: result.rows });

  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/leave/approve/:id
 * Manager approves a pending leave request.
 */
const approveLeave = async (req, res, next) => {
  const client = await getClient();
  try {
    const leaveId   = parseInt(req.params.id);
    const managerId = req.user.id;

    await client.query('BEGIN');

    // Fetch the leave request and verify it belongs to a direct report
    const lrResult = await client.query(
      `SELECT lr.*, u.manager_id, u.first_name || ' ' || u.last_name AS employee_name
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       WHERE lr.id = $1`,
      [leaveId]
    );

    const lr = lrResult.rows[0];
    if (!lr) {
      await client.query('ROLLBACK');
      return error(res, 'Leave request not found.', 404);
    }
    if (lr.manager_id !== managerId && req.user.role !== 'admin') {
      await client.query('ROLLBACK');
      return error(res, 'You can only approve requests from your direct reports.', 403);
    }
    if (lr.status !== 'pending') {
      await client.query('ROLLBACK');
      return error(res, `Cannot approve a request with status: ${lr.status}.`, 400);
    }

    // Update leave request
    await client.query(
      `UPDATE leave_requests
       SET status = 'approved', approver_id = $1, actioned_at = NOW()
       WHERE id = $2`,
      [managerId, leaveId]
    );

    // Move pending_days → used_days in balance
    const year = new Date(lr.from_date).getFullYear();
    await client.query(
      `UPDATE leave_balances
       SET used_days    = used_days    + $1,
           pending_days = pending_days - $1
       WHERE user_id = $2 AND leave_type = $3 AND year = $4`,
      [lr.total_days, lr.user_id, lr.leave_type, year]
    );

    // Mark attendance as on_leave for each business day (JS loop avoids generate_series type issues)
    const fromDate = new Date(lr.from_date);
    const toDate   = new Date(lr.to_date);
    const cur      = new Date(fromDate);
    while (cur <= toDate) {
      const dayOfWeek = cur.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const dateStr = cur.toISOString().split('T')[0];
        await client.query(
          `INSERT INTO attendance (user_id, date, status)
           VALUES ($1, $2, 'on_leave')
           ON CONFLICT (user_id, date) DO UPDATE SET status = 'on_leave'`,
          [lr.user_id, dateStr]
        );
      }
      cur.setDate(cur.getDate() + 1);
    }

    // Audit log
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, new_value)
       VALUES ($1, 'LEAVE_APPROVED', 'leave_requests', $2, $3)`,
      [managerId, leaveId, JSON.stringify({ status: 'approved', employee: lr.employee_name })]
    );

    await client.query('COMMIT');

    // Send email notification to employee (non-blocking)
    try {
      const empResult = await query('SELECT email FROM users WHERE id = $1', [lr.user_id]);
      const managerResult = await query('SELECT first_name, last_name FROM users WHERE id = $1', [managerId]);
      if (empResult.rows[0]) {
        const fromDateStr = new Date(lr.from_date).toDateString();
        const toDateStr   = new Date(lr.to_date).toDateString();
        await sendLeaveStatusEmail(
          empResult.rows[0].email,
          lr.employee_name,
          'approved',
          lr.leave_type,
          fromDateStr,
          toDateStr,
          lr.total_days,
          null
        );
      }
    } catch (emailErr) {
      console.error('Approve email failed:', emailErr.message);
    }

    return success(res, { message: `Leave approved for ${lr.employee_name}.` });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * PUT /api/leave/reject/:id
 * Body: { rejection_reason }
 * Manager rejects a pending leave request.
 */
const rejectLeave = async (req, res, next) => {
  const client = await getClient();
  try {
    const leaveId        = parseInt(req.params.id);
    const managerId      = req.user.id;
    const { rejection_reason } = req.body;

    // rejection_reason is optional; if provided, minimum 2 characters
    if (rejection_reason && rejection_reason.trim().length < 2) {
      return error(res, 'Rejection reason must be at least 2 characters.', 400);
    }

    await client.query('BEGIN');

    const lrResult = await client.query(
      `SELECT lr.*, u.manager_id, u.first_name || ' ' || u.last_name AS employee_name
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       WHERE lr.id = $1`,
      [leaveId]
    );

    const lr = lrResult.rows[0];
    if (!lr) {
      await client.query('ROLLBACK');
      return error(res, 'Leave request not found.', 404);
    }
    if (lr.manager_id !== managerId && req.user.role !== 'admin') {
      await client.query('ROLLBACK');
      return error(res, 'You can only reject requests from your direct reports.', 403);
    }
    if (lr.status !== 'pending') {
      await client.query('ROLLBACK');
      return error(res, `Cannot reject a request with status: ${lr.status}.`, 400);
    }

    await client.query(
      `UPDATE leave_requests
       SET status = 'rejected', approver_id = $1,
           rejection_reason = $2, actioned_at = NOW()
       WHERE id = $3`,
      [managerId, rejection_reason.trim(), leaveId]
    );

    // Release the pending_days back
    const year = new Date(lr.from_date).getFullYear();
    await client.query(
      `UPDATE leave_balances
       SET pending_days = pending_days - $1
       WHERE user_id = $2 AND leave_type = $3 AND year = $4`,
      [lr.total_days, lr.user_id, lr.leave_type, year]
    );

    // Audit log
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, new_value)
       VALUES ($1, 'LEAVE_REJECTED', 'leave_requests', $2, $3)`,
      [managerId, leaveId, JSON.stringify({ status: 'rejected', reason: rejection_reason.trim() })]
    );

    await client.query('COMMIT');

    // Send email notification to employee (non-blocking)
    try {
      const empResult = await query('SELECT email FROM users WHERE id = $1', [lr.user_id]);
      if (empResult.rows[0]) {
        const fromDateStr = new Date(lr.from_date).toDateString();
        const toDateStr   = new Date(lr.to_date).toDateString();
        await sendLeaveStatusEmail(
          empResult.rows[0].email,
          lr.employee_name,
          'rejected',
          lr.leave_type,
          fromDateStr,
          toDateStr,
          lr.total_days,
          rejection_reason ? rejection_reason.trim() : null
        );
      }
    } catch (emailErr) {
      console.error('Reject email failed:', emailErr.message);
    }

    return success(res, { message: `Leave rejected for ${lr.employee_name}.` });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * PUT /api/leave/cancel/:id
 * Employee cancels their own pending leave request.
 */
const cancelLeave = async (req, res, next) => {
  const client = await getClient();
  try {
    const leaveId = parseInt(req.params.id);
    const userId  = req.user.id;

    await client.query('BEGIN');

    const lrResult = await client.query(
      'SELECT * FROM leave_requests WHERE id = $1',
      [leaveId]
    );
    const lr = lrResult.rows[0];

    if (!lr)                     { await client.query('ROLLBACK'); return error(res, 'Leave request not found.', 404); }
    if (lr.user_id !== userId)   { await client.query('ROLLBACK'); return error(res, 'You can only cancel your own requests.', 403); }
    if (lr.status !== 'pending') { await client.query('ROLLBACK'); return error(res, `Only pending requests can be cancelled. Current status: ${lr.status}.`, 400); }

    await client.query(
      `UPDATE leave_requests SET status = 'cancelled' WHERE id = $1`,
      [leaveId]
    );

    const year = new Date(lr.from_date).getFullYear();
    await client.query(
      `UPDATE leave_balances SET pending_days = pending_days - $1
       WHERE user_id = $2 AND leave_type = $3 AND year = $4`,
      [lr.total_days, userId, lr.leave_type, year]
    );

    await client.query('COMMIT');
    return success(res, { message: 'Leave request cancelled.' });

  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

/**
 * GET /api/leave/all  [Admin only]
 * Org-wide leave requests with filters.
 */
const allLeaves = async (req, res, next) => {
  try {
    const { status, department_id, employee_id, year } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (status)        { params.push(status);        where += ` AND lr.status = $${params.length}`; }
    if (employee_id)   { params.push(employee_id);   where += ` AND lr.user_id = $${params.length}`; }
    if (department_id) { params.push(department_id); where += ` AND u.department_id = $${params.length}`; }
    if (year)          { params.push(year);           where += ` AND EXTRACT(YEAR FROM lr.from_date) = $${params.length}`; }

    const result = await query(
      `SELECT lr.id, lr.uuid, lr.leave_type, lr.from_date, lr.to_date,
              lr.total_days, lr.reason, lr.status, lr.rejection_reason,
              lr.actioned_at, lr.created_at,
              e.id AS employee_id, e.first_name || ' ' || e.last_name AS employee_name,
              e.employee_code, d.name AS department,
              m.first_name || ' ' || m.last_name AS approver_name
       FROM leave_requests lr
       JOIN users e ON e.id = lr.user_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN users m ON m.id = lr.approver_id
       ${where}
       ORDER BY lr.created_at DESC`,
      params
    );

    return success(res, { count: result.rows.length, leave_requests: result.rows });

  } catch (err) {
    next(err);
  }
};

module.exports = {
  applyLeave, myLeaves, myBalance,
  pendingLeaves, approveLeave, rejectLeave, cancelLeave, allLeaves,
};
