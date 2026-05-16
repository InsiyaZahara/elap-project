import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { forgotPassword } from '../services/api';
import { Btn, Input } from '../components/UI';

export default function ForgotPassword() {
  const navigate        = useNavigate();
  const [email, setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
  const [userId, setUserId] = useState(null);

  const handle = async (e) => {
    e.preventDefault();
    if (!email.trim()) return toast.error('Email is required.');
    setLoading(true);
    try {
      const res = await forgotPassword(email.trim().toLowerCase());
      setSent(true);
      setUserId(res.data.user_id);
      toast.success('OTP sent! Check your email.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const goToReset = () => {
    if (!userId) return toast.error('Please request OTP first.');
    navigate('/reset-password', { state: { user_id: userId, email } });
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
      backgroundImage: 'radial-gradient(ellipse at 30% 40%, #a78bfa08, transparent 60%)',
      padding: '1rem',
    }}>
      <div className="fade-up" style={{ width: '100%', maxWidth: 400 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px',
            background: 'linear-gradient(135deg, #7c3aed, #a78bfa)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 800, color: '#fff',
            boxShadow: '0 0 32px #a78bfa30',
          }}>🔐</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600 }}>
            Forgot password?
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            Enter your email and we'll send you a reset OTP
          </p>
        </div>

        <div style={{
          background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-soft)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}>
          {!sent ? (
            <form onSubmit={handle} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Input
                label="Registered email address"
                type="email" placeholder="you@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required autoFocus
              />
              <Btn type="submit" loading={loading}
                style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
                Send Reset OTP
              </Btn>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Success state */}
              <div style={{
                background: 'var(--green-dim)', border: '1px solid #4ade8030',
                borderRadius: 'var(--radius-md)', padding: '14px 16px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>📧</div>
                <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--green)', marginBottom: 4 }}>
                  OTP sent successfully!
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Check your email <strong>{email}</strong> for the 6-digit OTP.
                  It expires in 10 minutes.
                </div>
              </div>
              <Btn onClick={goToReset}
                style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
                Enter OTP & Reset Password →
              </Btn>
              <button onClick={() => { setSent(false); }} style={{
                background: 'none', border: 'none', color: 'var(--text-tertiary)',
                fontSize: 12, cursor: 'pointer', textAlign: 'center',
              }}>
                Wrong email? Try again
              </button>
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: '1.25rem',
            paddingTop: '1.25rem', borderTop: '1px solid var(--border-soft)',
            fontSize: 13, color: 'var(--text-secondary)' }}>
            Remember your password?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500 }}>Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
