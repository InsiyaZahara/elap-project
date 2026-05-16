import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { listEmployees, updateEmployee } from '../services/api';
import { PageHeader, Card, Btn, Select, Table, TR, Empty, Spinner } from '../components/UI';

export default function AssignManager() {
  const [employees, setEmployees] = useState([]);
  const [managers,  setManagers]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(null);
  const [assignments, setAssignments] = useState({}); // { emp_id: manager_id }

  const load = async () => {
    setLoading(true);
    try {
      const [empRes, mgrRes] = await Promise.all([
        listEmployees({ role: 'employee' }),
        listEmployees({ role: 'manager' }),
      ]);
      const emps = empRes.data.employees || [];
      const mgrs = mgrRes.data.employees || [];
      setEmployees(emps);
      setManagers(mgrs);

      // Pre-fill current manager assignments
      const pre = {};
      emps.forEach(e => { pre[e.id] = e.manager_id || ''; });
      setAssignments(pre);
    } catch {
      toast.error('Failed to load employees.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async (empId) => {
    setSaving(empId);
    try {
      await updateEmployee(empId, { manager_id: assignments[empId] || null });
      toast.success('Manager assigned successfully.');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign.');
    } finally {
      setSaving(null); }
  };

  const unassigned = employees.filter(e => !e.manager_id);
  const assigned   = employees.filter(e =>  e.manager_id);

  return (
    <div>
      <PageHeader
        title="Assign Managers"
        subtitle="Assign reporting managers to employees"
      />

      {/* Alert for unassigned */}
      {unassigned.length > 0 && (
        <div className="fade-up" style={{
          background: 'var(--amber-dim)', border: '1px solid #fbbf2440',
          borderRadius: 'var(--radius-lg)', padding: '12px 16px',
          marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ fontSize: 18 }}>⚠️</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--amber)' }}>
              {unassigned.length} employee{unassigned.length > 1 ? 's' : ''} without a manager
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Assign a manager so they can submit leave requests and get approvals.
            </div>
          </div>
        </div>
      )}

      <Card className="fade-up">
        {loading
          ? <div style={{ textAlign: 'center', padding: '3rem' }}><Spinner /></div>
          : (
            <Table
              headers={['Employee', 'Email', 'Dept', 'Current Manager', 'Assign Manager', '']}
              empty={employees.length === 0 ? <Empty icon="👥" message="No employees found" /> : null}
            >
              {/* Unassigned first */}
              {[...unassigned, ...assigned].map(emp => (
                <TR key={emp.id} style={{
                  background: !emp.manager_id ? 'var(--amber-dim)' : 'transparent',
                }}>
                  <span>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {emp.first_name} {emp.last_name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                      {emp.employee_code}
                    </div>
                  </span>
                  <span style={{ fontSize: 12 }}>{emp.email}</span>
                  <span>{emp.department_name || '—'}</span>
                  <span style={{ fontSize: 12, color: emp.manager_name ? 'var(--green)' : 'var(--amber)' }}>
                    {emp.manager_name || '⚠ Not assigned'}
                  </span>
                  <span>
                    <select
                      value={assignments[emp.id] || ''}
                      onChange={e => setAssignments(a => ({ ...a, [emp.id]: e.target.value }))}
                      style={{
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
                        borderRadius: 'var(--radius-md)', padding: '6px 10px',
                        color: 'var(--text-primary)', fontSize: 13, minWidth: 160,
                      }}
                    >
                      <option value="">No manager</option>
                      {managers.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.first_name} {m.last_name}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span>
                    <Btn
                      variant={!emp.manager_id ? 'primary' : 'ghost'}
                      loading={saving === emp.id}
                      onClick={() => save(emp.id)}
                      style={{ fontSize: 12, padding: '5px 12px' }}
                    >
                      Save
                    </Btn>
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
