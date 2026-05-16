import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';

// Pages
import Login           from './pages/Login';
import Register        from './pages/Register';
import VerifyOTP       from './pages/VerifyOTP';
import ForgotPassword  from './pages/ForgotPassword';
import ResetPassword   from './pages/ResetPassword';
import Dashboard       from './pages/Dashboard';
import Attendance      from './pages/Attendance';
import ApplyLeave      from './pages/ApplyLeave';
import MyLeaves        from './pages/MyLeaves';
import PendingApprovals from './pages/PendingApprovals';
import TeamAttendance  from './pages/TeamAttendance';
import Employees       from './pages/Employees';
import AllLeaves       from './pages/AllLeaves';
import Reports         from './pages/Reports';
import AssignManager   from './pages/AssignManager';

// ── Route guards ───────────────────────────────────────────
const PrivateRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 32, height: 32, border: '2px solid #38bdf830', borderTopColor: '#38bdf8',
        borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Layout>{children}</Layout>;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
};

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register"    element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/verify-otp"       element={<PublicRoute><VerifyOTP /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
      <Route path="/reset-password"  element={<PublicRoute><ResetPassword /></PublicRoute>} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* All logged-in users */}
      <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
      <Route path="/attendance" element={<PrivateRoute><Attendance /></PrivateRoute>} />
      <Route path="/leave/apply" element={<PrivateRoute><ApplyLeave /></PrivateRoute>} />
      <Route path="/leave/my"    element={<PrivateRoute><MyLeaves /></PrivateRoute>} />

      {/* Manager + Admin */}
      <Route path="/manager/pending" element={
        <PrivateRoute roles={['manager', 'admin']}><PendingApprovals /></PrivateRoute>
      } />
      <Route path="/manager/team" element={
        <PrivateRoute roles={['manager', 'admin']}><TeamAttendance /></PrivateRoute>
      } />

      {/* Admin only */}
      <Route path="/admin/employees" element={
        <PrivateRoute roles={['admin']}><Employees /></PrivateRoute>
      } />
      <Route path="/admin/leaves" element={
        <PrivateRoute roles={['admin']}><AllLeaves /></PrivateRoute>
      } />
      <Route path="/admin/reports" element={
        <PrivateRoute roles={['manager', 'admin']}><Reports /></PrivateRoute>
      } />
      <Route path="/admin/assign-managers" element={
        <PrivateRoute roles={['admin']}><AssignManager /></PrivateRoute>
      } />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#f1f5f9',
              border: '1px solid #334155',
              fontSize: 13,
              borderRadius: 10,
            },
            success: { iconTheme: { primary: '#4ade80', secondary: '#1e293b' } },
            error:   { iconTheme: { primary: '#f87171', secondary: '#1e293b' } },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}
