import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { markAttendance, myAttendance } from '../services/api';
import { PageHeader, Card, Btn, Badge, Table, TR, Empty, Spinner } from '../components/UI';

export default function Attendance() {
  const [records, setRecords]   = useState([]);
  const [summary, setSummary]   = useState({});
  const [loading, setLoading]   = useState(true);
  const [marking, setMarking]   = useState(false);
  const [month, setMonth]       = useState(format(new Date(), 'yyyy-MM'));
  const today = format(new Date(), 'yyyy-MM-dd');
  const todayRecord = records.find(r => r.date?.startsWith(today));

  const load = () => {
    setLoading(true);
    myAttendance({ month }).then(r => {
      setRecords(r.data.attendance || []);
      setSummary(r.data.summary || {});
    }).catch(() => toast.error('Failed to load attendance'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [month]); // eslint-disable-line

  const mark = async (action) => {
    setMarking(true);
    try {
      await markAttendance(action);
      toast.success(action === 'checkin' ? '✅ Checked in!' : '👋 Checked out!');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Track your daily check-in and check-out" />

      {/* Check-in / Check-out card */}
      <Card className="fade-up" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Today — {format(new Date(), 'EEEE, MMMM d')}</div>
            {todayRecord?.check_in && (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                Check-in: <span style={{ color: 'var(--green)', fontWeight: 500 }}>{format(new Date(todayRecord.check_in), 'hh:mm a')}</span>
                {todayRecord.check_out && <>
                  {' '}· Check-out: <span style={{ color: 'var(--accent)', fontWeight: 500 }}>{format(new Date(todayRecord.check_out), 'hh:mm a')}</span>
                  {' '}· <span style={{ color: 'var(--amber)' }}>{todayRecord.hours_worked}h worked</span>
                </>}
              </div>
            )}
            {!todayRecord && <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>No record yet today</div>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {!todayRecord?.check_in && (
              <Btn variant="success" loading={marking} onClick={() => mark('checkin')}>
                ⏱ Check In
              </Btn>
            )}
            {todayRecord?.check_in && !todayRecord?.check_out && (
              <Btn variant="danger" loading={marking} onClick={() => mark('checkout')}>
                ⏹ Check Out
              </Btn>
            )}
            {todayRecord?.check_out && (
              <span style={{ fontSize: 13, color: 'var(--green)', fontWeight: 500 }}>✅ Done for today</span>
            )}
          </div>
        </div>
      </Card>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginBottom: '1.5rem' }}>
        {[
          { label: 'Present',  value: summary.present  || 0, color: 'var(--green)' },
          { label: 'Absent',   value: summary.absent   || 0, color: 'var(--red)' },
          { label: 'Half Day', value: summary.half_day || 0, color: 'var(--amber)' },
          { label: 'On Leave', value: summary.on_leave || 0, color: 'var(--purple)' },
        ].map((s, i) => (
          <div key={i} className="fade-up" style={{ animationDelay: `${i * 0.05}s`,
            background: 'var(--bg-surface)', border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-md)', padding: '10px 14px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Records table */}
      <Card className="fade-up delay-3">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Attendance History</div>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} style={{
            background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-md)', padding: '6px 10px',
            color: 'var(--text-primary)', fontSize: 13,
          }} />
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}><Spinner /></div>
        ) : (
          <Table
            headers={['Date', 'Check In', 'Check Out', 'Hours', 'Status']}
            empty={records.length === 0 ? <Empty icon="📅" message="No records for this month" /> : null}
          >
            {records.map(r => (
              <TR key={r.id}>
                <span style={{ fontWeight: 500 }}>{format(new Date(r.date), 'EEE, MMM d')}</span>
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
        )}
      </Card>
    </div>
  );
}
