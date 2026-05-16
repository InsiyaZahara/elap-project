import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { myLeaves, cancelLeave } from '../services/api';
import { PageHeader, Card, Badge, Btn, Table, TR, Empty, Spinner, Select } from '../components/UI';

export default function MyLeaves() {
  const [leaves, setLeaves]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('');
  const [cancelling, setCancelling] = useState(null);

  const load = () => {
    setLoading(true);
    myLeaves(filter ? { status: filter } : {})
      .then(r => setLeaves(r.data.leave_requests || []))
      .catch(() => toast.error('Failed to load leaves'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filter]); // eslint-disable-line

  const cancel = async (id) => {
    if (!window.confirm('Cancel this leave request?')) return;
    setCancelling(id);
    try {
      await cancelLeave(id);
      toast.success('Leave request cancelled.');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel.');
    } finally {
      setCancelling(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Leave Requests"
        subtitle="View and manage your leave history"
        action={
          <Select value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 140 }}>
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
              headers={['Type', 'From', 'To', 'Days', 'Reason', 'Status', 'Actioned By', '']}
              empty={leaves.length === 0 ? <Empty icon="📋" message="No leave requests found" /> : null}
            >
              {leaves.map(lr => (
                <TR key={lr.id}>
                  <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{lr.leave_type}</span>
                  <span>{format(new Date(lr.from_date), 'MMM d, yyyy')}</span>
                  <span>{format(new Date(lr.to_date), 'MMM d, yyyy')}</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{lr.total_days}d</span>
                  <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}
                    title={lr.reason}>{lr.reason}</span>
                  <span>
                    <Badge status={lr.status} />
                    {lr.rejection_reason && (
                      <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 3, maxWidth: 160 }}
                        title={lr.rejection_reason}>
                        ↳ {lr.rejection_reason.slice(0, 40)}…
                      </div>
                    )}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    {lr.approver_name || '—'}
                    {lr.actioned_at && <div style={{ fontSize: 10, marginTop: 1 }}>{format(new Date(lr.actioned_at), 'MMM d')}</div>}
                  </span>
                  <span>
                    {lr.status === 'pending' && (
                      <Btn variant="danger" loading={cancelling === lr.id}
                        onClick={() => cancel(lr.id)} style={{ fontSize: 11, padding: '4px 10px' }}>
                        Cancel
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
