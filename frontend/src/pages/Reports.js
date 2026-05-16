import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { teamReport, monthlyReport, exportAttendanceExcel, exportAttendancePDF } from '../services/api';
import { PageHeader, Card, Spinner, Empty, Btn } from '../components/UI';

export default function Reports() {
  const { user } = useAuth();
  const [teamData, setTeamData]       = useState([]);
  const [myData, setMyData]           = useState(null);
  const [loading, setLoading]         = useState(true);
  const [exporting, setExporting]     = useState('');
  const [month, setMonth]             = useState(format(new Date(), 'yyyy-MM'));

  useEffect(() => {
    setLoading(true);
    const calls = [monthlyReport(user.id, { month })];
    if (user.role === 'manager' || user.role === 'admin') {
      calls.push(teamReport(user.id, { month }));
    }
    Promise.all(calls).then(([myRes, teamRes]) => {
      setMyData(myRes.data);
      if (teamRes) setTeamData(teamRes.data.team_report || []);
    }).catch(() => toast.error('Failed to load reports'))
      .finally(() => setLoading(false));
  }, [month, user.id, user.role]);

  // ── Download helper ──────────────────────────────────────
  const downloadFile = (blob, filename) => {
    const url = window.URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href    = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const handleExcel = async () => {
    setExporting('excel');
    try {
      const res = await exportAttendanceExcel(month);
      downloadFile(res.data, `ELAP_Attendance_${month}.xlsx`);
      toast.success('Excel downloaded!');
    } catch {
      toast.error('Failed to export Excel.');
    } finally { setExporting(''); }
  };

  const handlePDF = async () => {
    setExporting('pdf');
    try {
      const res = await exportAttendancePDF(month);
      downloadFile(res.data, `ELAP_Attendance_${month}.pdf`);
      toast.success('PDF downloaded!');
    } catch {
      toast.error('Failed to export PDF.');
    } finally { setExporting(''); }
  };

  const chartData = teamData.map(e => ({
    name:    e.employee_name.split(' ')[0],
    present: parseInt(e.present),
    absent:  parseInt(e.absent),
    leave:   parseInt(e.on_leave),
    pct:     parseFloat(e.attendance_pct || 0),
  }));

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Attendance summaries and team insights"
        action={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {/* Month picker */}
            <input type="month" value={month} onChange={e => setMonth(e.target.value)} style={{
              background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
              borderRadius: 'var(--radius-md)', padding: '7px 12px',
              color: 'var(--text-primary)', fontSize: 13,
            }} />

            {/* Export buttons */}
            <Btn
              variant="ghost"
              loading={exporting === 'excel'}
              onClick={handleExcel}
              style={{ gap: 6, fontSize: 12 }}
            >
              <span>📊</span> Excel
            </Btn>
            <Btn
              variant="ghost"
              loading={exporting === 'pdf'}
              onClick={handlePDF}
              style={{ gap: 6, fontSize: 12 }}
            >
              <span>📄</span> PDF
            </Btn>
          </div>
        }
      />

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}><Spinner /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* My monthly summary */}
          {myData?.summary && (
            <Card className="fade-up">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  My Summary — {format(new Date(month + '-01'), 'MMMM yyyy')}
                </div>
                <span style={{
                  background: 'var(--accent-dim)', color: 'var(--accent)',
                  fontSize: 12, fontWeight: 600, padding: '3px 10px',
                  borderRadius: 99, border: '1px solid #38bdf830',
                }}>
                  {myData.summary.attendance_pct}% attendance
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 10 }}>
                {[
                  { label: 'Present',     value: myData.summary.present,     color: 'var(--green)'  },
                  { label: 'Absent',      value: myData.summary.absent,      color: 'var(--red)'    },
                  { label: 'Half Day',    value: myData.summary.half_day,    color: 'var(--amber)'  },
                  { label: 'On Leave',    value: myData.summary.on_leave,    color: 'var(--purple)' },
                  { label: 'Total Hours', value: `${myData.summary.total_hours}h`, color: 'var(--accent)' },
                ].map((s, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)',
                    padding: '12px', textAlign: 'center',
                  }}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Team chart */}
          {chartData.length > 0 && (
            <Card className="fade-up delay-2">
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: '1.25rem' }}>
                Team Attendance — {format(new Date(month + '-01'), 'MMMM yyyy')}
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={chartData} barGap={2}>
                  <XAxis dataKey="name" tick={{ fill: 'var(--text-tertiary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
                      borderRadius: 8, fontSize: 12,
                    }}
                    cursor={{ fill: '#ffffff08' }}
                  />
                  <Bar dataKey="present" name="Present"  radius={[4,4,0,0]} fill="#4ade80" />
                  <Bar dataKey="absent"  name="Absent"   radius={[4,4,0,0]} fill="#f87171" />
                  <Bar dataKey="leave"   name="On Leave" radius={[4,4,0,0]} fill="#a78bfa" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Team detail table */}
          {teamData.length > 0 && (
            <Card className="fade-up delay-3">
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: '1rem' }}>Team Details</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      {['Employee', 'Present', 'Absent', 'On Leave', 'Hours', 'Attendance %'].map(h => (
                        <th key={h} style={{
                          padding: '8px 12px', textAlign: 'left',
                          fontSize: 11, color: 'var(--text-tertiary)',
                          textTransform: 'uppercase', letterSpacing: '.05em',
                          borderBottom: '1px solid var(--border-soft)',
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {teamData.map(e => (
                      <tr key={e.id} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 500 }}>{e.employee_name}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--green)' }}>{e.present}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--red)' }}>{e.absent}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--purple)' }}>{e.on_leave}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--amber)' }}>
                          {parseFloat(e.total_hours || 0).toFixed(1)}h
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{
                              flex: 1, height: 5,
                              background: 'var(--bg-elevated)', borderRadius: 99, overflow: 'hidden',
                            }}>
                              <div style={{
                                width: `${e.attendance_pct || 0}%`, height: '100%',
                                background: parseFloat(e.attendance_pct) >= 75 ? 'var(--green)' : 'var(--red)',
                                borderRadius: 99,
                              }} />
                            </div>
                            <span style={{ fontSize: 12, color: 'var(--accent)', minWidth: 36 }}>
                              {e.attendance_pct || 0}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {teamData.length === 0 && !myData?.summary && (
            <Empty icon="📊" message="No report data available for this month" />
          )}

          {/* Export hint */}
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-lg)', padding: '12px 16px',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ fontSize: 18 }}>💡</span>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Use the <strong style={{ color: 'var(--text-primary)' }}>📊 Excel</strong> button for spreadsheet analysis,
              or <strong style={{ color: 'var(--text-primary)' }}>📄 PDF</strong> for a printable report.
              Select any month using the date picker above.
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
