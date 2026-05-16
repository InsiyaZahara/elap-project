import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { resetPassword, forgotPassword } from '../services/api';
import { Btn, Input } from '../components/UI';

export default function ResetPassword() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { user_id, email } = location.state || {};

  const [digits, setDigits]       = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPw]   = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [loading, setLoading]     = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown]   = useState(0);
  const [timeLeft, setTimeLeft]   = useState(600);
  const [pwStrength, setPwStrength] = useState(0);
  const [showPw, setShowPw]       = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (!user_id) { navigate('/forgot-password'); return; }
    const t = setInterval(() => setTimeLeft(s => s > 0 ? s - 1 : 0), 1000);
    return () => clearInterval(t);
  }, [user_id, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown(c => c > 0 ? c - 1 : 0), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const checkStrength = (pw) => {
    let s = 0;
    if (pw.length >= 8)           s++;
    if (/[A-Z]/.test(pw))         s++;
    if (/[0-9]/.test(pw))         s++;
    if (/[^A-Za-z0-9]/.test(pw))  s++;
    setPwStrength(s);
  };

  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColor = ['', 'var(--red)', 'var(--amber)', 'var(--accent)', 'var(--green)'];
  const formatTime    = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  const maskEmail     = (e) => e ? `${e.slice(0,2)}***@${e.split('@')[1]}` : '';
  const otp           = digits.join('');

  const handleChange = (i, val) => {
    if (!/^\d*$/.test(val)) return;
    const d = [...digits]; d[i] = val.slice(-1); setDigits(d);
    if (val && i < 5) inputRefs.current[i+1]?.focus();
  };
  const handleKey = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputRefs.current[i-1]?.focus();
  };
  const handlePaste = (e) => {
    e.preventDefault();
    const p = e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);
    if (p.length === 6) { setDigits(p.split('')); inputRefs.current[5]?.focus(); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (otp.length !== 6)          return toast.error('Enter all 6 OTP digits.');
    if (newPassword.length < 8)    return toast.error('Password must be at least 8 characters.');
    if (newPassword !== confirmPw) return toast.error('Passwords do not match.');

    setLoading(true);
    try {
      await resetPassword({ user_id, otp_code: otp, new_password: newPassword });
      toast.success('Password reset successfully!');
      navigate('/login', { state: { reset: true } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reset failed.');
      setDigits(['','','','','','']);
      inputRefs.current[0]?.focus();
    } finally { setLoading(false); }
  };

  const handleResend = async () => {
    if (cooldown > 0 || !email) return;
    setResending(true);
    try {
      await forgotPassword(email);
      setTimeLeft(600); setCooldown(60);
      setDigits(['','','','','','']);
      inputRefs.current[0]?.focus();
      toast.success('New OTP sent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend.');
    } finally { setResending(false); }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
      backgroundImage: 'radial-gradient(ellipse at 30% 40%, #a78bfa08, transparent 60%)',
      padding: '1rem',
    }}>
      <div className="fade-up" style={{ width: '100%', maxWidth: 420 }}>

        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px',
            background: 'linear-gradient(135deg, #7c3aed, #a78bfa)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, color: '#fff', boxShadow: '0 0 32px #a78bfa30',
          }}>🔐</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600 }}>
            Reset your password
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            OTP sent to <strong style={{ color: 'var(--purple)' }}>{maskEmail(email)}</strong>
          </p>
        </div>

        <div style={{
          background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-soft)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Timer */}
            <div style={{ textAlign: 'center' }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: timeLeft < 60 ? 'var(--red-dim)' : '#a78bfa15',
                border: `1px solid ${timeLeft < 60 ? '#f8717130' : '#a78bfa30'}`,
                borderRadius: 99, padding: '5px 14px',
                fontSize: 13, fontWeight: 600,
                color: timeLeft < 60 ? 'var(--red)' : 'var(--purple)',
                fontFamily: 'var(--font-mono)',
              }}>
                ⏱ {formatTime(timeLeft)}
                <span style={{ fontSize: 11, fontWeight: 400, opacity: .8 }}>remaining</span>
              </div>
            </div>

            {/* OTP inputs */}
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500, display: 'block', marginBottom: 8 }}>
                Enter 6-digit OTP
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }} onPaste={handlePaste}>
                {digits.map((d, i) => (
                  <input key={i} ref={el => inputRefs.current[i] = el}
                    type="text" inputMode="numeric" maxLength={1} value={d}
                    onChange={e => handleChange(i, e.target.value)}
                    onKeyDown={e => handleKey(i, e)}
                    autoFocus={i === 0}
                    style={{
                      width: 44, height: 52, textAlign: 'center',
                      fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)',
                      background: d ? '#a78bfa15' : 'var(--bg-elevated)',
                      border: `2px solid ${d ? 'var(--purple)' : 'var(--border-soft)'}`,
                      borderRadius: 'var(--radius-md)', color: 'var(--text-primary)',
                      transition: 'border-color .15s', outline: 'none',
                    }}
                  />
                ))}
              </div>
              {/* Resend */}
              <div style={{ textAlign: 'center', marginTop: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                Didn't receive it?{' '}
                {cooldown > 0
                  ? <span style={{ color: 'var(--text-tertiary)' }}>Resend in {cooldown}s</span>
                  : <button type="button" onClick={handleResend} disabled={resending} style={{
                      background: 'none', border: 'none', color: 'var(--purple)',
                      fontSize: 12, fontWeight: 500, cursor: 'pointer',
                    }}>{resending ? 'Sending...' : 'Resend OTP'}</button>
                }
              </div>
            </div>

            {/* New password */}
            <div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>New Password</label>
                <div style={{ position: 'relative' }}>
                  <input type={showPw ? 'text' : 'password'} value={newPassword}
                    onChange={e => { setNewPw(e.target.value); checkStrength(e.target.value); }}
                    placeholder="Min 8 characters" required
                    style={{
                      width: '100%', background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)',
                      padding: '9px 40px 9px 12px', color: 'var(--text-primary)', fontSize: 14,
                    }}
                  />
                  <button type="button" onClick={() => setShowPw(s => !s)} style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: 'var(--text-tertiary)',
                    cursor: 'pointer', fontSize: 14,
                  }}>{showPw ? '🙈' : '👁'}</button>
                </div>
                {newPassword.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                      {[1,2,3,4].map(i => (
                        <div key={i} style={{
                          flex: 1, height: 3, borderRadius: 99,
                          background: i <= pwStrength ? strengthColor[pwStrength] : 'var(--border-soft)',
                          transition: 'background .2s',
                        }} />
                      ))}
                    </div>
                    <div style={{ fontSize: 11, color: strengthColor[pwStrength] }}>
                      {strengthLabel[pwStrength]} password
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Confirm password */}
            <div>
              <Input label="Confirm New Password" type="password" value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Repeat new password" required />
              {confirmPw && newPassword !== confirmPw && (
                <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 4 }}>✕ Passwords do not match</div>
              )}
              {confirmPw && newPassword === confirmPw && (
                <div style={{ fontSize: 11, color: 'var(--green)', marginTop: 4 }}>✓ Passwords match</div>
              )}
            </div>

            <Btn type="submit" loading={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
              Reset Password
            </Btn>
          </form>

          <div style={{ textAlign: 'center', marginTop: '1.25rem',
            paddingTop: '1.25rem', borderTop: '1px solid var(--border-soft)',
            fontSize: 13, color: 'var(--text-secondary)' }}>
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500 }}>
              ← Back to login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
