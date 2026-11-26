const pool = require('../config/db');

async function checkTables() {
  const result = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('report_chunks','patient_reports','patients','case_reports','medical_reports')"
  );
  console.log('Existing tables:', result.rows);
  
  const allTables = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
  );
  console.log('All public tables:', allTables.rows.map(r => r.table_name));
  process.exit(0);
}

checkTables().catch(e => { console.error(e.message); process.exit(1); });
