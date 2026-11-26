// backend/src/scripts/runMigration.js
// Run: node src/scripts/runMigration.js
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function runMigration() {
  const sqlPath = path.join(__dirname, '../migrations/001_pdf_rag_tables.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  console.log('Running PDF RAG migration...');
  await pool.query(sql);
  console.log('Migration completed successfully.');

  // Verify tables
  const result = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('patients','patient_reports','report_chunks') ORDER BY table_name"
  );
  console.log('Created tables:', result.rows.map(r => r.table_name));
  process.exit(0);
}

runMigration().catch(e => {
  console.error('Migration failed:', e.message);
  process.exit(1);
});
