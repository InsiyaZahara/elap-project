import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { teamAttendance } from '../services/api';
import { PageHeader, Card, Badge, Table, TR, Empty, Spinner } from '../components/UI';

export default function TeamAttendance() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth]     = useState(format(new Date(), 'yyyy-MM'));

  useEffect(() => {
    setLoading(true);
    teamAttendance({ month })
      .then(r => setRecords(r.data.attendance || []))
      .catch(() => toast.error('Failed to load team attendance'))
      .finally(() => setLoading(false));
  }, [month]);

  return (
    <div>
      <PageHeader title="Team Attendance" subtitle="Monitor your team's daily attendance" />
      <Card className="fade-up">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Attendance Records</div>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} style={{
            background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-md)', padding: '6px 10px',
            color: 'var(--text-primary)', fontSize: 13,
          }} />
        </div>
        {loading
          ? <div style={{ textAlign: 'center', padding: '3rem' }}><Spinner /></div>
          : (
            <Table
              headers={['Employee', 'Code', 'Date', 'Check In', 'Check Out', 'Hours', 'Status']}
              empty={records.length === 0 ? <Empty icon="👥" message="No attendance records found" /> : null}
            >
              {records.map(r => (
                <TR key={r.id}>
                  <span style={{ fontWeight: 500 }}>{r.employee_name}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-tertiary)' }}>{r.employee_code}</span>
                  <span>{format(new Date(r.date), 'EEE, MMM d')}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    {r.check_in ? format(new Date(r.check_in), 'hh:mm a') : '—'}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    {r.check_out ? format(new Date(r.check_out), 'hh:mm a') : '—'}
                  </span>
                  <span style={{ color: 'var(--amber)' }}>{r.hours_worked ? `${r.hours_worked}h` : '—'}</span>
                  <Badge status={r.status} />
                </TR>
              ))}
            </Table>
          )
        }
      </Card>
    </div>
  );
}
