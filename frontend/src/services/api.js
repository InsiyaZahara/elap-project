import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('elap_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally → redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('elap_token');
      localStorage.removeItem('elap_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────
export const login  = (data)        => api.post('/auth/login', data);
export const getMe  = ()            => api.get('/auth/me');
export const signup         = (data)             => api.post('/auth/signup', data);
export const forgotPassword = (email)            => api.post('/auth/forgot-password', { email });
export const resetPassword  = (data)             => api.post('/auth/reset-password', data);

// ── Attendance ────────────────────────────────────────────
export const markAttendance   = (action)  => api.post('/attendance/mark', { action });
export const myAttendance     = (params)  => api.get('/attendance/my', { params });
export const teamAttendance   = (params)  => api.get('/attendance/team', { params });
export const allAttendance    = (params)  => api.get('/attendance/all', { params });

// ── Leave ─────────────────────────────────────────────────
export const applyLeave    = (data)   => api.post('/leave', data);
export const myLeaves      = (params) => api.get('/leave/my', { params });
export const myBalance     = (params) => api.get('/leave/balance', { params });
export const pendingLeaves = ()       => api.get('/leave/pending');
export const approveLeave  = (id)     => api.put(`/leave/approve/${id}`);
export const rejectLeave   = (id, rejection_reason) => api.put(`/leave/reject/${id}`, { rejection_reason });
export const cancelLeave   = (id)     => api.put(`/leave/cancel/${id}`);
export const allLeaves     = (params) => api.get('/leave/all', { params });

// ── Admin ─────────────────────────────────────────────────
export const listEmployees      = (params) => api.get('/admin/employees', { params });
export const updateEmployee     = (id, data) => api.put(`/admin/employees/${id}`, data);
export const deactivateEmployee = (id)    => api.put(`/admin/employees/${id}/deactivate`);
export const listDepartments    = ()      => api.get('/admin/departments');

// ── Reports ───────────────────────────────────────────────
export const monthlyReport = (uid, params) => api.get(`/admin/reports/monthly/${uid}`, { params });
export const teamReport    = (mid, params) => api.get(`/admin/reports/team/${mid}`, { params });

// ── Export ───────────────────────────────────────────────
export const exportAttendanceExcel = (month) =>
  api.get('/export/attendance/excel', { params: { month }, responseType: 'blob' });

export const exportAttendancePDF = (month) =>
  api.get('/export/attendance/pdf', { params: { month }, responseType: 'blob' });

// ── OTP ───────────────────────────────────────────────────
export const sendOTP            = (user_id)            => api.post('/auth/send-otp', { user_id });
export const verifyOTP          = (user_id, otp_code)  => api.post('/auth/verify-otp', { user_id, otp_code });
export const verificationStatus = (user_id)            => api.get(`/auth/verification-status/${user_id}`);

export default api;
