const nodemailer = require('nodemailer');

// ── Transporter ───────────────────────────────────────────
// Uses Gmail SMTP by default. Change to SendGrid/SES for production.
const createTransporter = () => {
  if (process.env.EMAIL_SERVICE === 'sendgrid') {
    return nodemailer.createTransport({
      host:   'smtp.sendgrid.net',
      port:    587,
      secure:  false,
      auth: {
        user: 'apikey',
        pass:  process.env.SENDGRID_API_KEY,
      },
    });
  }

  // Default: Gmail
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_FROM,
      pass: process.env.EMAIL_APP_PASSWORD, // Gmail App Password (not your Gmail password)
    },
  });
};

// ── OTP Email Template ─────────────────────────────────────
const otpTemplate = (name, otp, purpose) => {
  const titles = {
    email_verification: 'Verify your email address',
    phone_verification: 'Verify your phone number',
    password_reset:     'Reset your password',
  };
  const messages = {
    email_verification: 'Thank you for registering with ELAP. Use the OTP below to verify your email address.',
    phone_verification: 'Use the OTP below to verify your phone number.',
    password_reset:     'You requested a password reset. Use the OTP below to proceed.',
  };

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titles[purpose]}</title>
</head>
<body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0ea5e9,#38bdf8);padding:28px 32px;text-align:center;">
              <div style="width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:12px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
                <span style="font-size:22px;font-weight:800;color:#fff;">E</span>
              </div>
              <h1 style="margin:0;font-size:20px;font-weight:700;color:#fff;">ELAP</h1>
              <p style="margin:4px 0 0;font-size:13px;color:rgba(255,255,255,0.8);">Employee Leave & Attendance Portal</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#f1f5f9;">${titles[purpose]}</h2>
              <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.6;">
                Hi ${name}, ${messages[purpose]}
              </p>

              <!-- OTP Box -->
              <div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
                <p style="margin:0 0 8px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;font-weight:500;">Your verification code</p>
                <div style="font-size:40px;font-weight:800;color:#38bdf8;letter-spacing:12px;font-family:'Courier New',monospace;">
                  ${otp}
                </div>
                <p style="margin:12px 0 0;font-size:12px;color:#64748b;">
                  Expires in <strong style="color:#fbbf24;">10 minutes</strong>
                </p>
              </div>

              <p style="margin:0 0 16px;font-size:13px;color:#64748b;line-height:1.6;">
                Enter this code in the ELAP portal to complete verification. Do not share this code with anyone.
              </p>

              <div style="background:#1e3a52;border:1px solid #1e3a8a40;border-radius:8px;padding:12px 16px;">
                <p style="margin:0;font-size:12px;color:#7dd3fc;">
                  🔒 If you did not register for ELAP, please ignore this email.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:16px 32px 24px;border-top:1px solid #1e293b;text-align:center;">
              <p style="margin:0;font-size:12px;color:#475569;">
                ELAP — Employee Leave & Attendance Portal<br>
                This is an automated message, please do not reply.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

// ── Leave notification templates ───────────────────────────
const leaveAppliedTemplate = (managerName, employeeName, leaveType, fromDate, toDate, days, reason) => `
<!DOCTYPE html><html><body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">
<tr><td style="background:#334155;padding:20px 28px;">
  <h1 style="margin:0;font-size:16px;font-weight:700;color:#f1f5f9;">⚑ New Leave Request — Action Required</h1>
</td></tr>
<tr><td style="padding:28px;">
  <p style="margin:0 0 16px;font-size:14px;color:#94a3b8;">Hi ${managerName},</p>
  <p style="margin:0 0 20px;font-size:14px;color:#94a3b8;line-height:1.6;">
    <strong style="color:#f1f5f9;">${employeeName}</strong> has submitted a leave request that requires your approval.
  </p>
  <table width="100%" style="background:#0f172a;border-radius:10px;border:1px solid #334155;border-collapse:collapse;">
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">Leave Type</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;font-weight:500;text-transform:capitalize;border-bottom:1px solid #334155;">${leaveType}</td></tr>
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">From</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;border-bottom:1px solid #334155;">${fromDate}</td></tr>
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">To</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;border-bottom:1px solid #334155;">${toDate}</td></tr>
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">Days</td>
        <td style="padding:10px 16px;font-size:13px;color:#38bdf8;font-weight:700;border-bottom:1px solid #334155;">${days} day(s)</td></tr>
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;">Reason</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;">${reason}</td></tr>
  </table>
  <p style="margin:20px 0 0;font-size:13px;color:#64748b;">Please log in to ELAP to approve or reject this request.</p>
</td></tr>
</table></td></tr></table>
</body></html>`;

const leaveStatusTemplate = (employeeName, status, leaveType, fromDate, toDate, days, rejectionReason) => {
  const isApproved = status === 'approved';
  const color      = isApproved ? '#4ade80' : '#f87171';
  const icon       = isApproved ? '✅' : '❌';
  const title      = isApproved ? 'Leave Request Approved' : 'Leave Request Rejected';

  return `
<!DOCTYPE html><html><body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">
<tr><td style="background:#334155;padding:20px 28px;">
  <h1 style="margin:0;font-size:16px;font-weight:700;color:${color};">${icon} ${title}</h1>
</td></tr>
<tr><td style="padding:28px;">
  <p style="margin:0 0 16px;font-size:14px;color:#94a3b8;">Hi ${employeeName},</p>
  <p style="margin:0 0 20px;font-size:14px;color:#94a3b8;line-height:1.6;">
    Your leave request has been <strong style="color:${color};">${status}</strong>.
  </p>
  <table width="100%" style="background:#0f172a;border-radius:10px;border:1px solid #334155;border-collapse:collapse;">
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">Leave Type</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;text-transform:capitalize;border-bottom:1px solid #334155;">${leaveType}</td></tr>
    <tr><td style="padding:10px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #334155;">Period</td>
        <td style="padding:10px 16px;font-size:13px;color:#f1f5f9;border-bottom:1px solid #334155;">${fromDate} to ${toDate} (${days} day(s))</td></tr>
    ${rejectionReason ? `<tr><td style="padding:10px 16px;font-size:13px;color:#64748b;">Reason</td>
        <td style="padding:10px 16px;font-size:13px;color:#f87171;">${rejectionReason}</td></tr>` : ''}
  </table>
  ${isApproved
    ? '<p style="margin:20px 0 0;font-size:13px;color:#4ade80;">Your attendance will be marked as "On Leave" for this period.</p>'
    : '<p style="margin:20px 0 0;font-size:13px;color:#94a3b8;">You may apply for a different date range if needed.</p>'
  }
</td></tr>
</table></td></tr></table>
</body></html>`;
};

// ── Main send functions ────────────────────────────────────
const sendOTPEmail = async (toEmail, name, otp, purpose = 'email_verification') => {
  const transporter = createTransporter();
  const titles = {
    email_verification: 'Verify your ELAP email',
    phone_verification: 'ELAP phone verification',
    password_reset:     'ELAP password reset',
  };
  await transporter.sendMail({
    from:    `"ELAP Portal" <${process.env.EMAIL_FROM}>`,
    to:      toEmail,
    subject: titles[purpose],
    html:    otpTemplate(name, otp, purpose),
  });
};

const sendLeaveAppliedEmail = async (managerEmail, managerName, employeeName, leaveType, fromDate, toDate, days, reason) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from:    `"ELAP Portal" <${process.env.EMAIL_FROM}>`,
    to:      managerEmail,
    subject: `Leave request from ${employeeName} — Action required`,
    html:    leaveAppliedTemplate(managerName, employeeName, leaveType, fromDate, toDate, days, reason),
  });
};

const sendLeaveStatusEmail = async (employeeEmail, employeeName, status, leaveType, fromDate, toDate, days, rejectionReason = null) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from:    `"ELAP Portal" <${process.env.EMAIL_FROM}>`,
    to:      employeeEmail,
    subject: `Your leave request has been ${status}`,
    html:    leaveStatusTemplate(employeeName, status, leaveType, fromDate, toDate, days, rejectionReason),
  });
};


// ── Welcome Email Template ─────────────────────────────────
const welcomeTemplate = (name, employeeCode, role) => `
<!DOCTYPE html><html><body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">

<tr><td style="background:linear-gradient(135deg,#0ea5e9,#38bdf8);padding:28px 32px;text-align:center;">
  <div style="width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:12px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
    <span style="font-size:22px;font-weight:800;color:#fff;">E</span>
  </div>
  <h1 style="margin:0;font-size:20px;font-weight:700;color:#fff;">Welcome to ELAP!</h1>
  <p style="margin:4px 0 0;font-size:13px;color:rgba(255,255,255,0.8);">Employee Leave & Attendance Portal</p>
</td></tr>

<tr><td style="padding:32px;">
  <h2 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#f1f5f9;">Hi ${name}! 👋</h2>
  <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.6;">
    Your ELAP account has been created successfully. You can now manage your attendance, apply for leaves, and track your leave balance.
  </p>

  <div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:20px;margin-bottom:24px;">
    <p style="margin:0 0 12px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;font-weight:500;">Your account details</p>
    <table width="100%" style="border-collapse:collapse;">
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#64748b;width:140px;">Employee Code</td>
        <td style="padding:6px 0;font-size:13px;color:#38bdf8;font-weight:600;font-family:monospace;">${employeeCode}</td>
      </tr>
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#64748b;">Role</td>
        <td style="padding:6px 0;font-size:13px;color:#f1f5f9;text-transform:capitalize;">${role}</td>
      </tr>
    </table>
  </div>

  <div style="background:#0f3460;border:1px solid #1e3a8a40;border-radius:8px;padding:16px;margin-bottom:20px;">
    <p style="margin:0 0 8px;font-size:13px;color:#93c5fd;font-weight:500;">What you can do with ELAP:</p>
    <ul style="margin:0;padding-left:16px;color:#7dd3fc;font-size:13px;line-height:1.8;">
      <li>Mark daily attendance (check in / check out)</li>
      <li>Apply for casual, sick, or annual leave</li>
      <li>Track your leave balance and history</li>
      <li>View monthly attendance reports</li>
    </ul>
  </div>

  <div style="background:#1e3a52;border:1px solid #1e3a8a40;border-radius:8px;padding:12px 16px;">
    <p style="margin:0;font-size:12px;color:#7dd3fc;">
      🔒 Keep your credentials safe. Never share your password with anyone.
    </p>
  </div>
</td></tr>

<tr><td style="padding:16px 32px 24px;border-top:1px solid #1e293b;text-align:center;">
  <p style="margin:0;font-size:12px;color:#475569;">
    ELAP — Employee Leave & Attendance Portal<br>
    This is an automated message, please do not reply.
  </p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

// ── Password Reset Template ────────────────────────────────
const passwordResetTemplate = (name, otp) => `
<!DOCTYPE html><html><body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">

<tr><td style="background:linear-gradient(135deg,#7c3aed,#a78bfa);padding:28px 32px;text-align:center;">
  <div style="width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:12px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
    <span style="font-size:22px;font-weight:800;color:#fff;">🔐</span>
  </div>
  <h1 style="margin:0;font-size:20px;font-weight:700;color:#fff;">Password Reset</h1>
  <p style="margin:4px 0 0;font-size:13px;color:rgba(255,255,255,0.8);">Employee Leave & Attendance Portal</p>
</td></tr>

<tr><td style="padding:32px;">
  <h2 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#f1f5f9;">Hi ${name},</h2>
  <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.6;">
    We received a request to reset your ELAP account password. Use the OTP below to proceed.
  </p>

  <div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
    <p style="margin:0 0 8px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;font-weight:500;">Password reset OTP</p>
    <div style="font-size:40px;font-weight:800;color:#a78bfa;letter-spacing:12px;font-family:'Courier New',monospace;">
      ${otp}
    </div>
    <p style="margin:12px 0 0;font-size:12px;color:#64748b;">
      Expires in <strong style="color:#fbbf24;">10 minutes</strong>
    </p>
  </div>

  <div style="background:#2d1b69;border:1px solid #7c3aed40;border-radius:8px;padding:12px 16px;margin-bottom:16px;">
    <p style="margin:0;font-size:12px;color:#c4b5fd;">
      🛡️ If you did not request a password reset, please ignore this email. Your password will not be changed.
    </p>
  </div>

  <p style="margin:0;font-size:12px;color:#64748b;line-height:1.6;">
    For security, this OTP can only be used once and expires in 10 minutes.
  </p>
</td></tr>

<tr><td style="padding:16px 32px 24px;border-top:1px solid #1e293b;text-align:center;">
  <p style="margin:0;font-size:12px;color:#475569;">
    ELAP — Employee Leave & Attendance Portal<br>
    This is an automated message, please do not reply.
  </p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

// ── Send functions ─────────────────────────────────────────
const sendWelcomeEmail = async (toEmail, name, employeeCode, role) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from:    `"ELAP Portal" <${process.env.EMAIL_FROM}>`,
    to:      toEmail,
    subject: `Welcome to ELAP, ${name}! Your account is ready`,
    html:    welcomeTemplate(name, employeeCode, role),
  });
};

const sendPasswordResetEmail = async (toEmail, name, otp) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from:    `"ELAP Portal" <${process.env.EMAIL_FROM}>`,
    to:      toEmail,
    subject: 'ELAP — Password Reset OTP',
    html:    passwordResetTemplate(name, otp),
  });
};

module.exports = {
  sendOTPEmail,
  sendLeaveAppliedEmail,
  sendLeaveStatusEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
};
