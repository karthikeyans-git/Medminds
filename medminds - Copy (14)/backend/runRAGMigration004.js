const pool = require('./src/config/db');
const fs = require('fs');
const path = require('path');

async function runMigration() {
  console.log('Running RAG Architecture Migration (004)...');
  const sqlPath = path.join(__dirname, 'src', 'migrations', '004_create_case_chunks_and_rag_tables.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log('✅ Migration 004 completed successfully: case_chunks, FTS tokens, and indexes created.');
  } catch (err) {
    console.error('❌ Migration 004 failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
