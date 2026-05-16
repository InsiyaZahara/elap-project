import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = {
  employee: [
    { to: '/dashboard',    icon: '⊞', label: 'Dashboard'  },
    { to: '/attendance',   icon: '◷', label: 'Attendance'  },
    { to: '/leave/apply',  icon: '✦', label: 'Apply'       },
    { to: '/leave/my',     icon: '☰', label: 'My Leaves'   },
  ],
  manager: [
    { to: '/dashboard',       icon: '⊞', label: 'Dashboard' },
    { to: '/attendance',      icon: '◷', label: 'Attendance' },
    { to: '/leave/apply',     icon: '✦', label: 'Apply'      },
    { to: '/leave/my',        icon: '☰', label: 'Leaves'     },
    { to: '/manager/pending', icon: '⚑', label: 'Approvals'  },
    { to: '/manager/team',    icon: '⊹', label: 'Team'       },
  ],
  admin: [
    { to: '/dashboard',           icon: '⊞', label: 'Dashboard' },
    { to: '/attendance',          icon: '◷', label: 'Attendance' },
    { to: '/leave/apply',         icon: '✦', label: 'Apply'      },
    { to: '/leave/my',            icon: '☰', label: 'Leaves'     },
    { to: '/admin/employees',     icon: '⊹', label: 'Employees'  },
    { to: '/admin/leaves',        icon: '⚑', label: 'All Leaves' },
    { to: '/admin/reports',       icon: '▤', label: 'Reports'    },
    { to: '/admin/assign-managers',icon: '⇋', label: 'Managers'  },
  ],
};

// Mobile bottom nav shows only first 4 links
const MOBILE_NAV = {
  employee: ['dashboard', 'attendance', 'apply', 'leaves'],
  manager:  ['dashboard', 'attendance', 'approvals', 'team'],
  admin:    ['dashboard', 'attendance', 'employees', 'reports'],
};

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isMobile;
};

export default function Layout({ children }) {
  const { user, logoutUser } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const isMobile  = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen,  setMenuOpen]  = useState(false);

  const links    = NAV[user?.role] || NAV.employee;
  const roleColor = { admin: 'var(--amber)', manager: 'var(--purple)', employee: 'var(--accent)' };
  const rColor   = roleColor[user?.role] || 'var(--accent)';

  // Mobile bottom nav — first 4 links of this role
  const mobileLinks = links.slice(0, 4);

  // ── MOBILE LAYOUT ───────────────────────────────────────
  if (isMobile) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>

        {/* Mobile top bar */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 100,
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-soft)',
          padding: '0 16px',
          height: 52,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: `linear-gradient(135deg, ${rColor}, ${rColor}80)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 800, color: '#0f172a',
            }}>E</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1 }}>ELAP</div>
              <div style={{ fontSize: 10, color: rColor, textTransform: 'uppercase',
                letterSpacing: '.05em', lineHeight: 1, marginTop: 1 }}>{user?.role}</div>
            </div>
          </div>

          {/* Hamburger — for extra links */}
          <button onClick={() => setMenuOpen(m => !m)} style={{
            background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
            borderRadius: 8, padding: '6px 10px', color: 'var(--text-secondary)',
            fontSize: 16, display: 'flex', alignItems: 'center', gap: 4,
          }}>
            {menuOpen ? '✕' : '☰'}
          </button>
        </header>

        {/* Slide-down full menu */}
        {menuOpen && (
          <div style={{
            position: 'fixed', top: 52, left: 0, right: 0, bottom: 0,
            background: 'var(--bg-base)', zIndex: 99, overflowY: 'auto',
            padding: '1rem',
          }} onClick={() => setMenuOpen(false)}>
            <div style={{ marginBottom: '0.5rem', fontSize: 11,
              color: 'var(--text-tertiary)', textTransform: 'uppercase',
              letterSpacing: '.06em', fontWeight: 500 }}>Navigation</div>
            {links.map(link => (
              <NavLink key={link.to} to={link.to} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '14px 16px', borderRadius: 'var(--radius-md)',
                marginBottom: 4,
                background: isActive ? `${rColor}15` : 'var(--bg-surface)',
                color: isActive ? rColor : 'var(--text-secondary)',
                fontWeight: isActive ? 600 : 400, fontSize: 15,
                border: `1px solid ${isActive ? `${rColor}30` : 'var(--border-soft)'}`,
              })}>
                <span style={{ fontSize: 20, width: 28, textAlign: 'center' }}>{link.icon}</span>
                <span>{link.label}</span>
              </NavLink>
            ))}

            {/* User info */}
            <div style={{ marginTop: '1.5rem', padding: '12px 16px',
              background: 'var(--bg-surface)', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-soft)', marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {user?.first_name} {user?.last_name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {user?.email}
              </div>
            </div>

            <button onClick={() => { logoutUser(); navigate('/login'); }} style={{
              width: '100%', padding: '13px', borderRadius: 'var(--radius-md)',
              background: 'var(--red-dim)', color: 'var(--red)',
              fontSize: 14, fontWeight: 500, border: '1px solid #f8717130',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              ⏻ Logout
            </button>
          </div>
        )}

        {/* Page content */}
        <main style={{
          flex: 1, padding: '1rem',
          paddingBottom: '80px', // Space for bottom nav
          overflowY: 'auto',
        }}>
          {children}
        </main>

        {/* Bottom navigation */}
        <nav style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          background: 'var(--bg-surface)',
          borderTop: '1px solid var(--border-soft)',
          display: 'flex', height: 62, zIndex: 100,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}>
          {mobileLinks.map(link => {
            const isActive = location.pathname === link.to ||
              (link.to !== '/dashboard' && location.pathname.startsWith(link.to));
            return (
              <NavLink key={link.to} to={link.to}
                onClick={() => setMenuOpen(false)}
                style={{
                  flex: 1, display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center', gap: 3,
                  color: isActive ? rColor : 'var(--text-tertiary)',
                  transition: 'color .15s',
                  position: 'relative',
                }}>
                {/* Active indicator */}
                {isActive && (
                  <div style={{
                    position: 'absolute', top: 0, left: '25%', right: '25%',
                    height: 2, background: rColor, borderRadius: '0 0 2px 2px',
                  }} />
                )}
                <span style={{ fontSize: 20 }}>{link.icon}</span>
                <span style={{ fontSize: 10, fontWeight: isActive ? 600 : 400 }}>
                  {link.label}
                </span>
              </NavLink>
            );
          })}
          {/* More button */}
          <button onClick={() => setMenuOpen(m => !m)} style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 3,
            color: menuOpen ? rColor : 'var(--text-tertiary)',
            background: 'none', border: 'none',
          }}>
            <span style={{ fontSize: 20 }}>⋯</span>
            <span style={{ fontSize: 10 }}>More</span>
          </button>
        </nav>
      </div>
    );
  }

  // ── DESKTOP LAYOUT ──────────────────────────────────────
  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Sidebar */}
      <aside style={{
        width: collapsed ? 60 : 'var(--sidebar-w)',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-soft)',
        display: 'flex', flexDirection: 'column',
        transition: 'width .2s ease',
        flexShrink: 0, position: 'sticky', top: 0, height: '100vh',
        overflow: 'hidden',
      }}>
        {/* Logo */}
        <div style={{ padding: '1.25rem 1rem', borderBottom: '1px solid var(--border-soft)',
          display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: `linear-gradient(135deg, ${rColor}, ${rColor}80)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: '#0f172a',
          }}>E</div>
          {!collapsed && (
            <div>
              <div style={{ fontSize: 14, fontWeight: 700,
                fontFamily: 'var(--font-display)', color: 'var(--text-primary)', lineHeight: 1 }}>
                ELAP
              </div>
              <div style={{ fontSize: 10, color: rColor, fontWeight: 500, marginTop: 2,
                textTransform: 'uppercase', letterSpacing: '.06em' }}>{user?.role}</div>
            </div>
          )}
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: '.75rem .5rem', display: 'flex',
          flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
          {links.map(link => (
            <NavLink key={link.to} to={link.to} style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 10,
              padding: collapsed ? '9px 14px' : '9px 12px',
              borderRadius: 'var(--radius-md)',
              color: isActive ? rColor : 'var(--text-secondary)',
              background: isActive ? `${rColor}15` : 'transparent',
              fontSize: 13, fontWeight: isActive ? 600 : 400,
              transition: 'all .15s',
              justifyContent: collapsed ? 'center' : 'flex-start',
            })}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>{link.icon}</span>
              {!collapsed && <span>{link.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User + logout */}
        <div style={{ padding: '.75rem .5rem', borderTop: '1px solid var(--border-soft)' }}>
          {!collapsed && (
            <div style={{ padding: '8px 12px', marginBottom: 4 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.first_name} {user?.last_name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                {user?.email}
              </div>
            </div>
          )}
          <button onClick={() => setCollapsed(c => !c)} style={{
            width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)',
            background: 'transparent', color: 'var(--text-tertiary)',
            fontSize: 12, display: 'flex', alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start', gap: 8,
          }}>
            <span>{collapsed ? '→' : '←'}</span>
            {!collapsed && 'Collapse'}
          </button>
          <button onClick={() => { logoutUser(); navigate('/login'); }} style={{
            width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)',
            background: 'var(--red-dim)', color: 'var(--red)',
            fontSize: 12, display: 'flex', alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start', gap: 8, marginTop: 2,
          }}>
            <span>⏻</span>
            {!collapsed && 'Logout'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, padding: '2rem', overflowY: 'auto', minWidth: 0 }}>
        {children}
      </main>
    </div>
  );
}
