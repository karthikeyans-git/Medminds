const pool = require('../config/db');

async function inspect() {
  // 1. cases table columns
  const cols = await pool.query(
    "SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name = 'cases' ORDER BY ordinal_position"
  );
  console.log('\n=== cases columns ===');
  console.table(cols.rows);

  // 2. cases FK constraints
  const fks = await pool.query(`
    SELECT tc.constraint_name, kcu.column_name, ccu.table_name AS ref_table, ccu.column_name AS ref_col
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = 'cases'
  `);
  console.log('\n=== cases foreign keys ===');
  console.table(fks.rows);

  // 3. Actual case rows with doctor_id
  const cases = await pool.query('SELECT id, doctor_id, title FROM cases LIMIT 5');
  console.log('\n=== cases data ===');
  console.table(cases.rows);

  // 4. users with role DOCTOR
  const users = await pool.query("SELECT id, name, email, role FROM users WHERE role = 'DOCTOR'");
  console.log('\n=== doctor users ===');
  console.table(users.rows);

  // 5. doctor_profiles
  const dp = await pool.query('SELECT id, user_id, specialty FROM doctor_profiles');
  console.log('\n=== doctor_profiles ===');
  console.table(dp.rows);

  // 6. Cross-reference: which user_id/doctor_profile_id owns case 2?
  const cross = await pool.query(`
    SELECT c.id AS case_id, c.doctor_id, dp.id AS profile_id, dp.user_id, u.email
    FROM cases c
    LEFT JOIN doctor_profiles dp ON dp.id = c.doctor_id
    LEFT JOIN users u ON u.id = dp.user_id
    WHERE c.id = 2
  `);
  console.log('\n=== case 2 ownership cross-reference ===');
  console.table(cross.rows);

  process.exit(0);
}

inspect().catch(e => { console.error(e.message); process.exit(1); });
