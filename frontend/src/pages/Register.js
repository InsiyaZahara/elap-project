import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { listDepartments } from '../services/api';
import { Btn, Input, Select } from '../components/UI';
import api from '../services/api';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '',
    password: '', confirm_password: '',
    role: 'employee', department_id: '', phone: '',
    date_of_joining: new Date().toISOString().split('T')[0],
  });
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [pwStrength, setPwStrength]   = useState(0);

  useEffect(() => {
    // Fetch departments for dropdown (public endpoint needed — see note below)
    api.get('/admin/departments/public')
      .then(r => setDepartments(r.data.departments || []))
      .catch(() => {}); // silently fail if not logged in
  }, []);

  const set = (k, v) => {
    setForm(f => ({ ...f, [k]: v }));
    if (k === 'password') checkStrength(v);
  };

  const checkStrength = (pw) => {
    let score = 0;
    if (pw.length >= 8)            score++;
    if (/[A-Z]/.test(pw))          score++;
    if (/[0-9]/.test(pw))          score++;
    if (/[^A-Za-z0-9]/.test(pw))   score++;
    setPwStrength(score);
  };

  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColor = ['', 'var(--red)', 'var(--amber)', 'var(--accent)', 'var(--green)'];

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm_password)
      return toast.error('Passwords do not match.');
    if (form.password.length < 8)
      return toast.error('Password must be at least 8 characters.');

    setLoading(true);
    try {
      // Use public signup endpoint
      const res = await api.post('/auth/register', {
        first_name:      form.first_name.trim(),
        last_name:       form.last_name.trim(),
        email:           form.email.trim().toLowerCase(),
        password:        form.password,
        role:            form.role,
        department_id:   form.department_id || null,
        phone:           form.phone || null,
        date_of_joining: form.date_of_joining || null,
      });
      toast.success('Account created! Check your email for the OTP.');
      navigate('/verify-otp', {
        state: {
          user_id:    res.data.user.id,
          email:      form.email.trim().toLowerCase(),
          first_name: form.first_name.trim(),
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
      backgroundImage: 'radial-gradient(ellipse at 20% 50%, #38bdf808, transparent 60%), radial-gradient(ellipse at 80% 20%, #a78bfa08, transparent 60%)',
      padding: '2rem 1rem',
    }}>
      <div className="fade-up" style={{ width: '100%', maxWidth: 480 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            width: 48, height: 48, borderRadius: 13, margin: '0 auto 10px',
            background: 'linear-gradient(135deg, #38bdf8, #0ea5e9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 20, fontWeight: 800, color: '#0f172a',
            boxShadow: '0 0 28px #38bdf828',
          }}>E</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600 }}>Create your account</h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Employee Leave & Attendance Portal
          </p>
        </div>

        {/* Form */}
        <div style={{
          background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-soft)', padding: '2rem',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Name row */}
            <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 480 ? '1fr' : '1fr 1fr', gap: 12 }}>
              <Input label="First Name" placeholder="Sneha" value={form.first_name}
                onChange={e => set('first_name', e.target.value)} required />
              <Input label="Last Name" placeholder="Patel" value={form.last_name}
                onChange={e => set('last_name', e.target.value)} required />
            </div>

            <Input label="Work Email" type="email" placeholder="you@company.com"
              value={form.email} onChange={e => set('email', e.target.value)} required />

            <Input label="Phone (optional)" type="tel" placeholder="+91 98765 43210"
              value={form.phone} onChange={e => set('phone', e.target.value)} />

            {/* Role & Department */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Select label="Role" value={form.role} onChange={e => set('role', e.target.value)}>
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
              </Select>

              <Select label="Department" value={form.department_id}
                onChange={e => set('department_id', e.target.value)}>
                <option value="">Select department</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
            </div>

            <Input label="Date of Joining" type="date" value={form.date_of_joining}
              onChange={e => set('date_of_joining', e.target.value)} />

            {/* Password */}
            <div>
              <Input label="Password" type="password" placeholder="Min 8 characters"
                value={form.password} onChange={e => set('password', e.target.value)} required />
              {form.password.length > 0 && (
                <div style={{ marginTop: 6 }}>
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

            <Input label="Confirm Password" type="password" placeholder="Repeat password"
              value={form.confirm_password} onChange={e => set('confirm_password', e.target.value)} required />

            {form.confirm_password && form.password !== form.confirm_password && (
              <div style={{ fontSize: 12, color: 'var(--red)', marginTop: -8 }}>
                ✕ Passwords do not match
              </div>
            )}
            {form.confirm_password && form.password === form.confirm_password && (
              <div style={{ fontSize: 12, color: 'var(--green)', marginTop: -8 }}>
                ✓ Passwords match
              </div>
            )}

            <Btn type="submit" loading={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '10px', marginTop: 4 }}>
              Create Account
            </Btn>
          </form>

          <div style={{ textAlign: 'center', marginTop: '1.25rem',
            paddingTop: '1.25rem', borderTop: '1px solid var(--border-soft)',
            fontSize: 13, color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500 }}>Sign in</Link>
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', marginTop: '1rem' }}>
          After registering, an Admin will assign your reporting manager.
        </p>
      </div>
    </div>
  );
}
