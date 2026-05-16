import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { pendingLeaves, approveLeave, rejectLeave } from '../services/api';
import { PageHeader, Card, Badge, Btn, Table, TR, Empty, Spinner, Modal } from '../components/UI';

export default function PendingApprovals() {
  const [leaves, setLeaves]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [acting, setActing]     = useState(null);
  const [rejectModal, setRejectModal] = useState(null); // leave object
  const [reason, setReason]     = useState('');

  const load = () => {
    setLoading(true);
    pendingLeaves()
      .then(r => setLeaves(r.data.leave_requests || []))
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const approve = async (id) => {
    setActing(id + '-approve');
    try {
      await approveLeave(id);
      toast.success('Leave approved ✅');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed.');
    } finally { setActing(null); }
  };

  const reject = async () => {
    // reason is optional; if provided must be at least 2 chars
    setActing(rejectModal.id + '-reject');
    try {
      await rejectLeave(rejectModal.id, reason);
      toast.success('Leave rejected.');
      setRejectModal(null); setReason('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed.');
    } finally { setActing(null); }
  };

  return (
    <div>
      <PageHeader
        title="Pending Approvals"
        subtitle="Review and action leave requests from your team"
      />
      <Card className="fade-up">
        {loading
          ? <div style={{ textAlign: 'center', padding: '3rem' }}><Spinner /></div>
          : (
            <Table
              headers={['Employee', 'Dept', 'Leave Type', 'From', 'To', 'Days', 'Reason', 'Actions']}
              empty={leaves.length === 0
                ? <Empty icon="🎉" message="All caught up! No pending approvals." />
                : null}
            >
              {leaves.map(lr => (
                <TR key={lr.id}>
                  <span>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{lr.employee_name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{lr.employee_code}</div>
                  </span>
                  <span>{lr.department || '—'}</span>
                  <span style={{ textTransform: 'capitalize' }}>{lr.leave_type}</span>
                  <span>{format(new Date(lr.from_date), 'MMM d')}</span>
                  <span>{format(new Date(lr.to_date), 'MMM d, yyyy')}</span>
                  <span style={{ fontWeight: 700, color: 'var(--accent)' }}>{lr.total_days}d</span>
                  <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap', display: 'block' }} title={lr.reason}>{lr.reason}</span>
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Btn variant="success"
                      loading={acting === lr.id + '-approve'}
                      onClick={() => approve(lr.id)}
                      style={{ fontSize: 11, padding: '5px 10px' }}>
                      ✓ Approve
                    </Btn>
                    <Btn variant="danger"
                      loading={acting === lr.id + '-reject'}
                      onClick={() => { setRejectModal(lr); setReason(''); }}
                      style={{ fontSize: 11, padding: '5px 10px' }}>
                      ✕ Reject
                    </Btn>
                  </span>
                </TR>
              ))}
            </Table>
          )
        }
      </Card>

      {/* Reject modal */}
      <Modal open={!!rejectModal} onClose={() => setRejectModal(null)} title="Reject Leave Request">
        {rejectModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: 13 }}>
              <strong>{rejectModal.employee_name}</strong> — {rejectModal.leave_type} leave,{' '}
              {format(new Date(rejectModal.from_date), 'MMM d')} to {format(new Date(rejectModal.to_date), 'MMM d, yyyy')} ({rejectModal.total_days}d)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                Rejection Reason <span style={{ color: 'var(--text-tertiary)' }}>(optional)</span>
              </label>
              <textarea value={reason} onChange={e => setReason(e.target.value)}
                placeholder="Reason for rejection (optional)..."
                rows={4} style={{
                  background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
                  borderRadius: 'var(--radius-md)', padding: '10px 12px',
                  color: 'var(--text-primary)', fontSize: 14, resize: 'vertical',
                }} />
              <div style={{ fontSize: 11, color: reason.length > 0 && reason.length < 2 ? 'var(--red)' : 'var(--text-tertiary)', textAlign: 'right' }}>
                {reason.length} chars {reason.length > 0 && reason.length < 2 ? '(min 2)' : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="danger" loading={!!acting} onClick={reject}>Confirm Rejection</Btn>
              <Btn variant="ghost" onClick={() => setRejectModal(null)}>Cancel</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
