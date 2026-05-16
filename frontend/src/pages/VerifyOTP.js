import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { verifyOTP, sendOTP } from '../services/api';
import { Btn } from '../components/UI';

export default function VerifyOTP() {
  const navigate  = useNavigate();
  const location  = useLocation();

  // Get user_id and email from navigation state (set by Register page)
  const { user_id, email, first_name } = location.state || {};

  const [digits, setDigits]       = useState(['', '', '', '', '', '']);
  const [loading, setLoading]     = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown]   = useState(0);
  const [timeLeft, setTimeLeft]   = useState(600); // 10 minutes
  const inputRefs = useRef([]);

  // Redirect if arrived without user_id
  useEffect(() => {
    if (!user_id) {
      toast.error('Session expired. Please register again.');
      navigate('/register');
    }
  }, [user_id, navigate]);

  // OTP expiry countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(c => { if (c <= 1) { clearInterval(timer); return 0; } return c - 1; });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const maskEmail  = (e) => e ? `${e.slice(0, 2)}***@${e.split('@')[1]}` : '';

  // Handle digit input
  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...digits];
    newDigits[index] = value.slice(-1);
    setDigits(newDigits);
    // Auto-focus next
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
    // Auto-submit when all filled
    if (newDigits.every(d => d) && newDigits.join('').length === 6) {
      handleSubmit(newDigits.join(''));
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0)  inputRefs.current[index - 1]?.focus();
    if (e.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
  };

  // Handle paste (user pastes 6-digit OTP)
  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(''));
      inputRefs.current[5]?.focus();
      handleSubmit(pasted);
    }
  };

  const handleSubmit = async (otpCode) => {
    const code = otpCode || digits.join('');
    if (code.length !== 6) return toast.error('Please enter all 6 digits.');
    setLoading(true);
    try {
      await verifyOTP(user_id, code);
      toast.success('✅ Email verified successfully!');
      navigate('/login', { state: { verified: true } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed.');
      // Clear digits on error
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    try {
      await sendOTP(user_id);
      setTimeLeft(600);
      setCooldown(60); // 60 second cooldown
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
      toast.success('New OTP sent to your email!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
      backgroundImage: 'radial-gradient(ellipse at 30% 40%, #38bdf808, transparent 60%)',
      padding: '1rem',
    }}>
      <div className="fade-up" style={{ width: '100%', maxWidth: 420 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px',
            background: 'linear-gradient(135deg, #38bdf8, #0ea5e9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 800, color: '#0f172a',
            boxShadow: '0 0 32px #38bdf830',
          }}>E</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600 }}>
            Verify your email
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.6 }}>
            We sent a 6-digit OTP to<br />
            <strong style={{ color: 'var(--accent)' }}>{maskEmail(email)}</strong>
          </p>
        </div>

        <div style={{
          background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-soft)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}>

          {/* Timer */}
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: timeLeft < 60 ? 'var(--red-dim)' : 'var(--accent-dim)',
              border: `1px solid ${timeLeft < 60 ? '#f8717130' : '#38bdf830'}`,
              borderRadius: 99, padding: '5px 14px',
              fontSize: 13, fontWeight: 600,
              color: timeLeft < 60 ? 'var(--red)' : 'var(--accent)',
              fontFamily: 'var(--font-mono)',
            }}>
              ⏱ {formatTime(timeLeft)}
              <span style={{ fontSize: 11, fontWeight: 400, opacity: .8 }}>remaining</span>
            </div>
          </div>

          {/* OTP input boxes */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: '1.75rem' }}
            onPaste={handlePaste}>
            {digits.map((d, i) => (
              <input
                key={i}
                ref={el => inputRefs.current[i] = el}
                type="text" inputMode="numeric" maxLength={1}
                value={d}
                onChange={e => handleChange(i, e.target.value)}
                onKeyDown={e => handleKeyDown(i, e)}
                autoFocus={i === 0}
                style={{
                  width: 48, height: 56,
                  textAlign: 'center', fontSize: 22, fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  background: d ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  border: `2px solid ${d ? 'var(--accent)' : 'var(--border-soft)'}`,
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)',
                  transition: 'border-color .15s, background .15s',
                  outline: 'none',
                }}
              />
            ))}
          </div>

          {/* Submit button */}
          <Btn
            loading={loading}
            onClick={() => handleSubmit()}
            style={{ width: '100%', justifyContent: 'center', padding: '11px', marginBottom: '1rem' }}
          >
            Verify Email
          </Btn>

          {/* Resend */}
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Didn't receive it?{' '}
            </span>
            {cooldown > 0 ? (
              <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
                Resend in {cooldown}s
              </span>
            ) : (
              <button onClick={handleResend} disabled={resending} style={{
                background: 'none', border: 'none', padding: 0,
                color: 'var(--accent)', fontSize: 13, fontWeight: 500,
                cursor: 'pointer', opacity: resending ? .6 : 1,
              }}>
                {resending ? 'Sending...' : 'Resend OTP'}
              </button>
            )}
          </div>

          {/* Expired state */}
          {timeLeft === 0 && (
            <div style={{
              marginTop: '1rem', background: 'var(--red-dim)',
              border: '1px solid #f8717130', borderRadius: 'var(--radius-md)',
              padding: '10px 14px', textAlign: 'center',
              fontSize: 13, color: 'var(--red)',
            }}>
              OTP expired.{' '}
              <button onClick={handleResend} style={{
                background: 'none', border: 'none', color: 'var(--red)',
                fontWeight: 600, cursor: 'pointer', textDecoration: 'underline',
              }}>
                Request a new one
              </button>
            </div>
          )}

          <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem',
            borderTop: '1px solid var(--border-soft)', textAlign: 'center',
            fontSize: 12, color: 'var(--text-tertiary)' }}>
            Wrong email?{' '}
            <Link to="/register" style={{ color: 'var(--accent)' }}>Register again</Link>
          </div>
        </div>

        {/* Help text */}
        <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.6 }}>
          Check your spam folder if you don't see the email.<br />
          OTP is valid for 10 minutes only.
        </div>
      </div>
    </div>
  );
}
