# Employee Leave & Attendance Portal (ELAP)

A full-stack web application for managing employee leave and attendance.

## Project Structure

```
elap-project/
├── database/       ← Phase 2: PostgreSQL schema, migrations, seed data
└── backend/        ← Phase 3: Node.js + Express REST API
```

## Quick Start

### 1. Database Setup
```bash
cd database
# Set your DATABASE_URL and run:
./scripts/setup_db.sh
```
See `database/README.md` for full instructions.

### 2. Backend Setup
```bash
cd backend
cp .env.example .env     # fill in your values
npm install
npm run dev              # starts on http://localhost:5000
```

## Test Credentials (after seeding)
| Role     | Email                  | Password      |
|----------|------------------------|---------------|
| Admin    | admin@elap.dev         | Admin@1234    |
| Manager  | manager.eng@elap.dev   | Manager@1234  |
| Employee | sneha.patel@elap.dev   | Employee@1234 |

## Tech Stack
- **Backend:** Node.js 20 + Express 4
- **Database:** PostgreSQL 15
- **Auth:** JWT + bcrypt
- **Testing:** Jest + Supertest
