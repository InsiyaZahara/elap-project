import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { listEmployees, deactivateEmployee } from '../services/api';
import { PageHeader, Card, Badge, Btn, Table, TR, Empty, Spinner, Select } from '../components/UI';
import { format } from 'date-fns';

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [deactivating, setDeactivating] = useState(null);

  const load = () => {
    setLoading(true);
    listEmployees(roleFilter ? { role: roleFilter } : {})
      .then(r => setEmployees(r.data.employees || []))
      .catch(() => toast.error('Failed to load employees'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [roleFilter]); // eslint-disable-line

  const deactivate = async (emp) => {
    if (!window.confirm(`Deactivate ${emp.first_name} ${emp.last_name}?`)) return;
    setDeactivating(emp.id);
    try {
      await deactivateEmployee(emp.id);
      toast.success('Account deactivated.');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed.');
    } finally { setDeactivating(null); }
  };

  const roleColor = { admin: 'var(--amber)', manager: 'var(--purple)', employee: 'var(--accent)' };

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Manage all employee accounts"
        action={
          <Select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={{ width: 140 }}>
            <option value="">All roles</option>
            <option value="employee">Employees</option>
            <option value="manager">Managers</option>
            <option value="admin">Admins</option>
          </Select>
        }
      />
      <Card className="fade-up">
        {loading
          ? <div style={{ textAlign: 'center', padding: '3rem' }}><Spinner /></div>
          : (
            <Table
              headers={['Employee', 'Code', 'Department', 'Role', 'Joined', 'Last Login', '']}
              empty={employees.length === 0 ? <Empty icon="👥" message="No employees found" /> : null}
            >
              {employees.map(emp => (
                <TR key={emp.id}>
                  <span>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {emp.first_name} {emp.last_name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{emp.email}</div>
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{emp.employee_code}</span>
                  <span>{emp.department_name || '—'}</span>
                  <span>
                    <span style={{
                      background: `${roleColor[emp.role]}15`,
                      color: roleColor[emp.role],
                      fontSize: 11, fontWeight: 600, padding: '3px 9px',
                      borderRadius: 99, textTransform: 'capitalize',
                    }}>{emp.role}</span>
                  </span>
                  <span style={{ fontSize: 12 }}>
                    {emp.date_of_joining ? format(new Date(emp.date_of_joining), 'MMM d, yyyy') : '—'}
                  </span>
                  <span style={{ fontSize: 12 }}>
                    {emp.last_login_at ? format(new Date(emp.last_login_at), 'MMM d, yyyy') : 'Never'}
                  </span>
                  <span>
                    {emp.is_active && (
                      <Btn variant="danger" loading={deactivating === emp.id}
                        onClick={() => deactivate(emp)}
                        style={{ fontSize: 11, padding: '4px 10px' }}>
                        Deactivate
                      </Btn>
                    )}
                  </span>
                </TR>
              ))}
            </Table>
          )
        }
      </Card>
    </div>
  );
}
