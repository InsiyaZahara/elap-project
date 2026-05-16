import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { applyLeave, myBalance } from '../services/api';
import { PageHeader, Card, Btn, Input, Select } from '../components/UI';

export default function ApplyLeave() {
  const navigate = useNavigate();
  const [form, setForm]     = useState({ leave_type: 'casual', from_date: '', to_date: '', reason: '' });
  const [balance, setBalance] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    myBalance().then(r => setBalance(r.data.balances || [])).catch(() => {});
  }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const calcDays = () => {
    if (!form.from_date || !form.to_date) return 0;
    let count = 0, cur = new Date(form.from_date), end = new Date(form.to_date);
    while (cur <= end) { if (cur.getDay() !== 0 && cur.getDay() !== 6) count++; cur.setDate(cur.getDate() + 1); }
    return count;
  };

  const remaining = balance.find(b => b.leave_type === form.leave_type)?.remaining_days ?? '—';
  const days = calcDays();

  const submit = async (e) => {
    e.preventDefault();
    if (days === 0) return toast.error('Select valid business day range.');
    setLoading(true);
    try {
      await applyLeave(form);
      toast.success('Leave request submitted!');
      navigate('/leave/my');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader title="Apply for Leave" subtitle="Submit a new leave request" />
      <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 768 ? '1fr' : '1fr 320px', gap: 20, alignItems: 'start' }}>

        {/* Form */}
        <Card className="fade-up">
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Select label="Leave Type" value={form.leave_type} onChange={e => set('leave_type', e.target.value)}>
              <option value="casual">Casual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="annual">Annual Leave</option>
            </Select>
            <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 640 ? '1fr' : '1fr 1fr', gap: 12 }}>
              <Input label="From Date" type="date" value={form.from_date}
                onChange={e => set('from_date', e.target.value)} required
                min={new Date().toISOString().split('T')[0]} />
              <Input label="To Date" type="date" value={form.to_date}
                onChange={e => set('to_date', e.target.value)} required
                min={form.from_date || new Date().toISOString().split('T')[0]} />
            </div>

            {days > 0 && (
              <div style={{ background: 'var(--accent-dim)', border: '1px solid #38bdf830',
                borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: 13 }}>
                📅 <strong>{days} business day{days !== 1 ? 's' : ''}</strong> selected
                {typeof remaining === 'number' && days > remaining && (
                  <span style={{ color: 'var(--red)', marginLeft: 8 }}>⚠ Exceeds balance ({remaining} left)</span>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Reason</label>
              <textarea value={form.reason} onChange={e => set('reason', e.target.value)}
                placeholder="Please provide a reason (minimum 10 characters)..."
                rows={4} required minLength={10} style={{
                  background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
                  borderRadius: 'var(--radius-md)', padding: '10px 12px',
                  color: 'var(--text-primary)', fontSize: 14, resize: 'vertical',
                }} />
              <div style={{ fontSize: 11, color: form.reason.length < 10 ? 'var(--red)' : 'var(--green)', textAlign: 'right' }}>
                {form.reason.length}/10 min characters
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <Btn type="submit" loading={loading}>Submit Request</Btn>
              <Btn type="button" variant="ghost" onClick={() => navigate('/leave/my')}>Cancel</Btn>
            </div>
          </form>
        </Card>

        {/* Balance sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Card className="fade-up delay-1">
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: '1rem' }}>Leave Balance</div>
            {balance.map(b => (
              <div key={b.leave_type} style={{
                display: 'flex', justifyContent: 'space-between', padding: '9px 0',
                borderBottom: '1px solid var(--border-soft)', alignItems: 'center',
              }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, textTransform: 'capitalize' }}>{b.leave_type}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                    {b.used_days} used · {b.pending_days} pending
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 18, fontWeight: 700,
                    color: b.remaining_days <= 2 ? 'var(--red)' : 'var(--green)' }}>
                    {b.remaining_days}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>of {b.total_days}</div>
                </div>
              </div>
            ))}
          </Card>
          <Card className="fade-up delay-2" style={{ background: 'var(--amber-dim)', border: '1px solid #fbbf2430' }}>
            <div style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600, marginBottom: 6 }}>💡 Note</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Weekends are excluded from leave day counts. Sick leave can be applied retroactively.
              Annual leave requires approval at least 3 days in advance.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
