import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { login } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Btn, Input } from '../components/UI';

export default function Login() {
  const [form, setForm]       = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { loginUser }         = useAuth();
  const navigate              = useNavigate();
  const location              = useLocation();

  // Show success message if redirected from OTP verification
  React.useEffect(() => {
    if (location.state?.verified) {
      toast.success('Email verified! You can now log in.');
    }
    if (location.state?.reset) {
      toast.success('Password reset successful! Please log in.');
    }
  }, []); // eslint-disable-line

  const handle = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login(form);
      loginUser(res.data.token, res.data.user);
      toast.success(`Welcome back, ${res.data.user.first_name}!`);
      navigate('/dashboard');
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.details?.action === 'verify_email') {
        toast.error('Please verify your email first.');
        navigate('/verify-otp', {
          state: {
            user_id: errData.details.user_id,
            email:   form.email,
          },
        });
      } else {
        toast.error(errData?.message || 'Login failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fill = (email, password) => setForm({ email, password });

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
      backgroundImage: 'radial-gradient(ellipse at 20% 50%, #38bdf808 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, #a78bfa08 0%, transparent 60%)',
      padding: '1rem',
    }}>
      <div className="fade-up" style={{ width: '100%', maxWidth: 400 }}>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px',
            background: 'linear-gradient(135deg, #38bdf8, #0ea5e9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 800, color: '#0f172a',
            boxShadow: '0 0 32px #38bdf830',
          }}>E</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 600,
            color: 'var(--text-primary)', marginBottom: 4 }}>ELAP</h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Employee Leave & Attendance Portal
          </p>
        </div>

        <div style={{
          background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-soft)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <form onSubmit={handle} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Input
              label="Email address"
              type="email" placeholder="you@company.com"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required autoFocus
            />
            <Input
              label="Password"
              type="password" placeholder="placeholderplaceholder"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              required
            />
            <Btn type="submit" loading={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
              Sign in
            </Btn>
            <div style={{ textAlign: 'right' }}>
              <Link to="/forgot-password" style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                Forgot password?
              </Link>
            </div>
          </form>

          <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-soft)' }}>
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 8,
              textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 500 }}>
              Demo credentials
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { role: 'Admin',    email: 'admin@elap.dev',       pass: 'Admin@1234',    color: 'var(--amber)' },
                { role: 'Manager',  email: 'manager.eng@elap.dev', pass: 'Manager@1234',  color: 'var(--purple)' },
                { role: 'Employee', email: 'sneha.patel@elap.dev', pass: 'Employee@1234', color: 'var(--accent)' },
              ].map(c => (
                <button key={c.role} onClick={() => fill(c.email, c.pass)} style={{
                  background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
                  borderRadius: 'var(--radius-md)', padding: '7px 12px',
                  display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: c.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: c.color, minWidth: 58 }}>{c.role}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{c.email}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: '1.25rem',
            paddingTop: '1.25rem', borderTop: '1px solid var(--border-soft)',
            fontSize: 13, color: 'var(--text-secondary)' }}>
            New employee?{' '}
            <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 500 }}>
              Create your account
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
