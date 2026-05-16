const request = require('supertest');
const app     = require('../src/server');
const { pool } = require('../src/config/db');

// Test credentials matching seed data
const ADMIN    = { email: 'admin@elap.dev',           password: 'Admin@1234' };
const MANAGER  = { email: 'manager.eng@elap.dev',     password: 'Manager@1234' };
const EMPLOYEE = { email: 'sneha.patel@elap.dev',     password: 'Employee@1234' };

let adminToken, managerToken, employeeToken;

beforeAll(async () => {
  // Login once before all tests to get tokens
  const [a, m, e] = await Promise.all([
    request(app).post('/api/auth/login').send(ADMIN),
    request(app).post('/api/auth/login').send(MANAGER),
    request(app).post('/api/auth/login').send(EMPLOYEE),
  ]);
  adminToken    = a.body.token;
  managerToken  = m.body.token;
  employeeToken = e.body.token;
});

afterAll(async () => {
  await pool.end();
});

// ── Auth tests ────────────────────────────────────────────
describe('POST /api/auth/login', () => {
  it('returns 200 + token on valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send(EMPLOYEE);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('employee');
    expect(res.body.user.password_hash).toBeUndefined(); // never expose hash
  });

  it('returns 401 on wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: EMPLOYEE.email, password: 'wrongpass' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 when fields are missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: EMPLOYEE.email });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /api/auth/me', () => {
  it('returns current user profile', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.user.email).toBe(EMPLOYEE.email);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });
});

// ── Attendance tests ─────────────────────────────────────
describe('POST /api/attendance/mark', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/attendance/mark').send({ action: 'checkin' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 on invalid action', async () => {
    const res = await request(app)
      .post('/api/attendance/mark')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ action: 'invalid' });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /api/attendance/team', () => {
  it('allows manager access', async () => {
    const res = await request(app)
      .get('/api/attendance/team')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.statusCode).toBe(200);
  });

  it('blocks employee access (403)', async () => {
    const res = await request(app)
      .get('/api/attendance/team')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(403);
  });
});

// ── Leave tests ──────────────────────────────────────────
describe('POST /api/leave', () => {
  it('returns 400 when reason is too short', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const res = await request(app)
      .post('/api/leave')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ leave_type: 'casual', from_date: tomorrow, to_date: tomorrow, reason: 'short' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/10 characters/);
  });
});

describe('GET /api/leave/pending', () => {
  it('allows manager to view pending leaves', async () => {
    const res = await request(app)
      .get('/api/leave/pending')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.leave_requests)).toBe(true);
  });

  it('blocks employee (403)', async () => {
    const res = await request(app)
      .get('/api/leave/pending')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(403);
  });
});

describe('GET /api/admin/employees', () => {
  it('allows admin access', async () => {
    const res = await request(app)
      .get('/api/admin/employees')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.employees.length).toBeGreaterThan(0);
  });

  it('blocks employee (403)', async () => {
    const res = await request(app)
      .get('/api/admin/employees')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(403);
  });
});
