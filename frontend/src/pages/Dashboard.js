import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { myAttendance, myBalance, pendingLeaves, myLeaves } from '../services/api';
import { StatCard, Card, Badge, PageHeader, Empty } from '../components/UI';
import { format } from 'date-fns';

export default function Dashboard() {
  const { user } = useAuth();
  const [balance, setBalance]   = useState([]);
  const [todayAtt, setTodayAtt] = useState(null);
  const [pending, setPending]   = useState([]);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const isManager = user?.role === 'manager' || user?.role === 'admin';

  useEffect(() => {
    const today = format(new Date(), 'yyyy-MM');
    myBalance().then(r => setBalance(r.data.balances)).catch(() => {});
    myAttendance({ month: today }).then(r => {
      const t = r.data.attendance?.find(a => a.date === format(new Date(), 'yyyy-MM-dd'));
      setTodayAtt(t || null);
    }).catch(() => {});
    myLeaves({ year: new Date().getFullYear() }).then(r =>
      setRecentLeaves(r.data.leave_requests?.slice(0, 5) || [])
    ).catch(() => {});
    if (isManager) {
      pendingLeaves().then(r => setPending(r.data.leave_requests || [])).catch(() => {});
    }
  }, [isManager]);

  const annualBal  = balance.find(b => b.leave_type === 'annual');
  const casualBal  = balance.find(b => b.leave_type === 'casual');
  const sickBal    = balance.find(b => b.leave_type === 'sick');

  return (
    <div>
      <PageHeader
        title={`Good ${getGreeting()}, ${user?.first_name} ✦`}
        subtitle={format(new Date(), 'EEEE, MMMM d yyyy')}
      />

      {/* Today's attendance banner */}
      <div className="fade-up" style={{
        background: todayAtt?.check_in
          ? 'linear-gradient(135deg, #4ade8012, #4ade8005)'
          : 'linear-gradient(135deg, #38bdf812, #38bdf805)',
        border: `1px solid ${todayAtt?.check_in ? '#4ade8030' : '#38bdf830'}`,
        borderRadius: 'var(--radius-lg)', padding: '1rem 1.25rem',
        marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <span style={{ fontSize: 24 }}>{todayAtt?.check_in ? '✅' : '🕐'}</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
            {todayAtt?.check_in
              ? `Checked in at ${format(new Date(todayAtt.check_in), 'hh:mm a')}${todayAtt.check_out ? ` · Checked out at ${format(new Date(todayAtt.check_out), 'hh:mm a')}` : ''}`
              : "You haven't checked in today yet"}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            {todayAtt?.hours_worked ? `${todayAtt.hours_worked} hours worked today` : 'Go to Attendance to mark your presence'}
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: '1.5rem' }}>
        <StatCard label="Annual Leave Left"  value={annualBal?.remaining_days ?? '—'} icon="🏖️" color="var(--accent)"  delay={0} />
        <StatCard label="Casual Leave Left"  value={casualBal?.remaining_days ?? '—'} icon="☀️" color="var(--green)"  delay={0.05} />
        <StatCard label="Sick Leave Left"    value={sickBal?.remaining_days   ?? '—'} icon="🏥" color="var(--amber)"  delay={0.10} />
        {isManager && <StatCard label="Pending Approvals" value={pending.length} icon="⚑" color="var(--red)" delay={0.15} />}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 768 ? '1fr' : (isManager ? '1fr 1fr' : '1fr'), gap: 16 }}>
        {/* Recent leave requests */}
        <Card className="fade-up delay-3">
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: '1rem' }}>Recent Leave Requests</div>
          {recentLeaves.length === 0
            ? <Empty icon="📋" message="No leave requests yet" />
            : recentLeaves.map(lr => (
              <div key={lr.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '9px 0', borderBottom: '1px solid var(--border-soft)',
              }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, textTransform: 'capitalize' }}>
                    {lr.leave_type} Leave
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {format(new Date(lr.from_date), 'MMM d')} – {format(new Date(lr.to_date), 'MMM d, yyyy')} · {lr.total_days}d
                  </div>
                </div>
                <Badge status={lr.status} />
              </div>
            ))
          }
        </Card>

        {/* Manager: pending approvals */}
        {isManager && (
          <Card className="fade-up delay-4">
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: '1rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Pending Approvals</span>
              {pending.length > 0 && (
                <span style={{ background: 'var(--red-dim)', color: 'var(--red)',
                  fontSize: 11, padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>
                  {pending.length}
                </span>
              )}
            </div>
            {pending.length === 0
              ? <Empty icon="🎉" message="No pending approvals" />
              : pending.slice(0, 4).map(lr => (
                <div key={lr.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '9px 0', borderBottom: '1px solid var(--border-soft)',
                }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{lr.employee_name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                      {lr.leave_type} · {format(new Date(lr.from_date), 'MMM d')} – {format(new Date(lr.to_date), 'MMM d')}
                    </div>
                  </div>
                  <Badge status="pending" />
                </div>
              ))
            }
          </Card>
        )}
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
