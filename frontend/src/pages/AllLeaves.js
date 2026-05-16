import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { allLeaves } from '../services/api';
import { PageHeader, Card, Badge, Table, TR, Empty, Spinner, Select } from '../components/UI';

export default function AllLeaves() {
  const [leaves, setLeaves]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus]   = useState('');

  useEffect(() => {
    setLoading(true);
    allLeaves(status ? { status } : {})
      .then(r => setLeaves(r.data.leave_requests || []))
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div>
      <PageHeader
        title="All Leave Requests"
        subtitle="Organization-wide leave management"
        action={
          <Select value={status} onChange={e => setStatus(e.target.value)} style={{ width: 150 }}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        }
      />
      <Card className="fade-up">
        {loading
          ? <div style={{ textAlign: 'center', padding: '3rem' }}><Spinner /></div>
          : (
            <Table
              headers={['Employee', 'Dept', 'Type', 'From', 'To', 'Days', 'Status', 'Approver', 'Submitted']}
              empty={leaves.length === 0 ? <Empty icon="📋" message="No leave requests found" /> : null}
            >
              {leaves.map(lr => (
                <TR key={lr.id}>
                  <span>
                    <div style={{ fontWeight: 600 }}>{lr.employee_name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{lr.employee_code}</div>
                  </span>
                  <span>{lr.department || '—'}</span>
                  <span style={{ textTransform: 'capitalize' }}>{lr.leave_type}</span>
                  <span>{format(new Date(lr.from_date), 'MMM d')}</span>
                  <span>{format(new Date(lr.to_date), 'MMM d, yyyy')}</span>
                  <span style={{ fontWeight: 700, color: 'var(--accent)' }}>{lr.total_days}d</span>
                  <Badge status={lr.status} />
                  <span style={{ fontSize: 12 }}>{lr.approver_name || '—'}</span>
                  <span style={{ fontSize: 12 }}>{format(new Date(lr.created_at), 'MMM d, yyyy')}</span>
                </TR>
              ))}
            </Table>
          )
        }
      </Card>
    </div>
  );
}
