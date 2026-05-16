import React from 'react';

/* ── Spinner ─────────────────────────────────────────── */
export const Spinner = ({ size = 20 }) => (
  <span style={{
    display: 'inline-block', width: size, height: size,
    border: `2px solid #ffffff30`,
    borderTopColor: 'var(--accent)',
    borderRadius: '50%',
    animation: 'spin .7s linear infinite',
  }} />
);

/* ── Button ──────────────────────────────────────────── */
export const Btn = ({ children, variant = 'primary', loading, style, ...props }) => {
  const styles = {
    primary: { background: 'var(--accent)', color: '#0f172a', fontWeight: 600 },
    ghost:   { background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-soft)' },
    danger:  { background: 'var(--red-dim)', color: 'var(--red)', border: '1px solid #f8717130' },
    success: { background: 'var(--green-dim)', color: 'var(--green)', border: '1px solid #4ade8030' },
  };
  return (
    <button disabled={loading} style={{
      display: 'inline-flex', alignItems: 'center', gap: 7,
      padding: '8px 16px', borderRadius: 'var(--radius-md)',
      fontSize: 13, fontWeight: 500, transition: 'opacity .15s, transform .1s',
      opacity: loading ? .6 : 1,
      ...styles[variant], ...style,
    }} {...props}>
      {loading ? <Spinner size={14} /> : null}
      {children}
    </button>
  );
};

/* ── Card ────────────────────────────────────────────── */
export const Card = ({ children, style, className }) => (
  <div className={className} style={{
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-soft)',
    borderRadius: 'var(--radius-lg)',
    padding: '1.25rem',
    ...style,
  }}>
    {children}
  </div>
);

/* ── Stat card ───────────────────────────────────────── */
export const StatCard = ({ label, value, icon, color = 'var(--accent)', delay = 0 }) => (
  <div className="fade-up" style={{ animationDelay: `${delay}s`,
    background: 'var(--bg-surface)', border: '1px solid var(--border-soft)',
    borderRadius: 'var(--radius-lg)', padding: '1.1rem 1.25rem',
    display: 'flex', alignItems: 'center', gap: 14,
  }}>
    <div style={{
      width: 42, height: 42, borderRadius: 'var(--radius-md)',
      background: `${color}18`, display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: 20, flexShrink: 0,
    }}>{icon}</div>
    <div>
      <div style={{ fontSize: 22, fontWeight: 700, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>{label}</div>
    </div>
  </div>
);

/* ── Status badge ────────────────────────────────────── */
export const Badge = ({ status }) => {
  const map = {
    pending:  { bg: 'var(--amber-dim)',  color: 'var(--amber)',  label: 'Pending' },
    approved: { bg: 'var(--green-dim)',  color: 'var(--green)',  label: 'Approved' },
    rejected: { bg: 'var(--red-dim)',    color: 'var(--red)',    label: 'Rejected' },
    cancelled:{ bg: '#47556920',         color: 'var(--text-secondary)', label: 'Cancelled' },
    present:  { bg: 'var(--green-dim)',  color: 'var(--green)',  label: 'Present' },
    absent:   { bg: 'var(--red-dim)',    color: 'var(--red)',    label: 'Absent' },
    half_day: { bg: 'var(--amber-dim)',  color: 'var(--amber)',  label: 'Half Day' },
    on_leave: { bg: 'var(--purple-dim)', color: 'var(--purple)', label: 'On Leave' },
  };
  const s = map[status] || { bg: '#33415520', color: 'var(--text-secondary)', label: status };
  return (
    <span style={{
      background: s.bg, color: s.color,
      fontSize: 11, fontWeight: 600, padding: '3px 9px',
      borderRadius: 99, textTransform: 'uppercase', letterSpacing: '.04em',
    }}>{s.label}</span>
  );
};

/* ── Input ───────────────────────────────────────────── */
export const Input = ({ label, style, ...props }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</label>}
    <input style={{
      background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
      borderRadius: 'var(--radius-md)', padding: '9px 12px',
      color: 'var(--text-primary)', fontSize: 14, width: '100%',
      transition: 'border-color .15s',
      ...style,
    }} {...props} />
  </div>
);

/* ── Select ──────────────────────────────────────────── */
export const Select = ({ label, children, style, ...props }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</label>}
    <select style={{
      background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
      borderRadius: 'var(--radius-md)', padding: '9px 12px',
      color: 'var(--text-primary)', fontSize: 14, width: '100%',
      ...style,
    }} {...props}>{children}</select>
  </div>
);

/* ── Empty state ─────────────────────────────────────── */
export const Empty = ({ icon = '📭', message }) => (
  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-tertiary)' }}>
    <div style={{ fontSize: 36, marginBottom: 10 }}>{icon}</div>
    <div style={{ fontSize: 14 }}>{message}</div>
  </div>
);

/* ── Page header ─────────────────────────────────────── */
export const PageHeader = ({ title, subtitle, action }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
    marginBottom: '1.25rem', flexWrap: 'wrap', gap: 10 }}>
    <div>
      <h1 style={{ fontSize: 'clamp(16px, 4vw, 22px)', fontWeight: 700,
        fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 3 }}>{title}</h1>
      {subtitle && <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{subtitle}</p>}
    </div>
    {action}
  </div>
);

/* ── Table wrapper ───────────────────────────────────── */
export const Table = ({ headers, children, empty }) => (
  <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
      <thead>
        <tr>{headers.map((h, i) => (
          <th key={i} style={{
            padding: '10px 14px', textAlign: 'left',
            fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)',
            textTransform: 'uppercase', letterSpacing: '.05em',
            borderBottom: '1px solid var(--border-soft)',
          }}>{h}</th>
        ))}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
    {empty}
  </div>
);

export const TR = ({ children, style }) => (
  <tr style={{ borderBottom: '1px solid var(--border-soft)', ...style }}>
    {React.Children.map(children, child => (
      <td style={{ padding: '11px 14px', color: 'var(--text-secondary)', verticalAlign: 'middle' }}>
        {child}
      </td>
    ))}
  </tr>
);

/* ── Modal ───────────────────────────────────────────── */
export const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: '#00000080',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1rem',
    }}>
      <div onClick={e => e.stopPropagation()} className="fade-up" style={{
        background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
        border: '1px solid var(--border-soft)', padding: '1.5rem',
        width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto',
        boxShadow: 'var(--shadow-lg)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: 17, fontWeight: 600 }}>{title}</h2>
          <button onClick={onClose} style={{
            background: 'var(--bg-elevated)', border: 'none', color: 'var(--text-secondary)',
            width: 28, height: 28, borderRadius: 'var(--radius-sm)', fontSize: 16,
          }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
};
