// fix-passwords.js
// Run this ONCE from inside your backend/ folder:
//   node fix-passwords.js
//
// It generates correct bcrypt hashes and updates all seed users in the DB.

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixPasswords() {
  console.log('🔐  Generating correct password hashes...');

  const adminHash    = await bcrypt.hash('Admin@1234',    12);
  const managerHash  = await bcrypt.hash('Manager@1234',  12);
  const employeeHash = await bcrypt.hash('Employee@1234', 12);

  console.log('✅  Hashes generated. Updating database...\n');

  // Update admin
  await pool.query(
    `UPDATE users SET password_hash = $1, must_change_pw = FALSE WHERE email = $2`,
    [adminHash, 'admin@elap.dev']
  );
  console.log('✅  admin@elap.dev         → Admin@1234');

  // Update managers
  const managers = ['manager.eng@elap.dev', 'manager.fin@elap.dev', 'manager.qa@elap.dev'];
  for (const email of managers) {
    await pool.query(
      `UPDATE users SET password_hash = $1, must_change_pw = FALSE WHERE email = $2`,
      [managerHash, email]
    );
    console.log(`✅  ${email} → Manager@1234`);
  }

  // Update employees
  const employees = [
    'sneha.patel@elap.dev',
    'amit.verma@elap.dev',
    'divya.iyer@elap.dev',
    'rohan.gupta@elap.dev',
    'kavita.singh@elap.dev',
    'arjun.das@elap.dev',
  ];
  for (const email of employees) {
    await pool.query(
      `UPDATE users SET password_hash = $1, must_change_pw = FALSE WHERE email = $2`,
      [employeeHash, email]
    );
    console.log(`✅  ${email} → Employee@1234`);
  }

  console.log('\n🎉  All passwords fixed!');
  console.log('\n📋  Test credentials:');
  console.log('    admin@elap.dev           / Admin@1234');
  console.log('    manager.eng@elap.dev     / Manager@1234');
  console.log('    sneha.patel@elap.dev     / Employee@1234');

  await pool.end();
}

fixPasswords().catch(err => {
  console.error('❌  Error:', err.message);
  pool.end();
  process.exit(1);
});
