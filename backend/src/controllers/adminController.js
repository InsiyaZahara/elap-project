const bcrypt             = require('bcryptjs');
const { query }          = require('../config/db');
const { success, error } = require('../utils/response');

/**
 * GET /api/admin/employees
 * List all employees with filters.
 */
const listEmployees = async (req, res, next) => {
  try {
    const { role, department_id, is_active = 'true' } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (role)          { params.push(role);          where += ` AND u.role = $${params.length}`; }
    if (department_id) { params.push(department_id); where += ` AND u.department_id = $${params.length}`; }
    params.push(is_active === 'true');
    where += ` AND u.is_active = $${params.length}`;

    const result = await query(
      `SELECT u.id, u.uuid, u.first_name, u.last_name, u.email, u.role,
              u.employee_code, u.phone, u.date_of_joining, u.is_active,
              u.last_login_at, u.created_at,
              d.name AS department_name,
              m.first_name || ' ' || m.last_name AS manager_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users m       ON m.id = u.manager_id
       ${where}
       ORDER BY u.first_name`,
      params
    );

    return success(res, { count: result.rows.length, employees: result.rows });
  } catch (err) { next(err); }
};

/**
 * PUT /api/admin/employees/:id
 * Update employee details.
 */
const updateEmployee = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { first_name, last_name, role, department_id, manager_id, phone, is_active } = req.body;

    const result = await query(
      `UPDATE users
       SET first_name     = COALESCE($1, first_name),
           last_name      = COALESCE($2, last_name),
           role           = COALESCE($3, role),
           department_id  = COALESCE($4, department_id),
           manager_id     = COALESCE($5, manager_id),
           phone          = COALESCE($6, phone),
           is_active      = COALESCE($7, is_active)
       WHERE id = $8
       RETURNING id, uuid, first_name, last_name, email, role, is_active`,
      [first_name, last_name, role, department_id, manager_id, phone, is_active, id]
    );

    if (!result.rows[0]) return error(res, 'Employee not found.', 404);
    return success(res, { message: 'Employee updated.', employee: result.rows[0] });
  } catch (err) { next(err); }
};

/**
 * PUT /api/admin/employees/:id/deactivate
 */
const deactivateEmployee = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (parseInt(id) === req.user.id) {
      return error(res, 'You cannot deactivate your own account.', 400);
    }
    const result = await query(
      `UPDATE users SET is_active = FALSE WHERE id = $1
       RETURNING id, email, first_name, last_name`,
      [id]
    );
    if (!result.rows[0]) return error(res, 'Employee not found.', 404);

    await query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, new_value)
       VALUES ($1,'USER_DEACTIVATED','users',$2,$3)`,
      [req.user.id, id, JSON.stringify({ deactivated_user: result.rows[0].email })]
    );

    return success(res, { message: `${result.rows[0].first_name} ${result.rows[0].last_name}'s account deactivated.` });
  } catch (err) { next(err); }
};

/**
 * GET /api/admin/departments
 */
const listDepartments = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT d.id, d.name, d.code, COUNT(u.id) AS employee_count
       FROM departments d
       LEFT JOIN users u ON u.department_id = d.id AND u.is_active = TRUE
       GROUP BY d.id ORDER BY d.name`
    );
    return success(res, { departments: result.rows });
  } catch (err) { next(err); }
};

module.exports = { listEmployees, updateEmployee, deactivateEmployee, listDepartments };
