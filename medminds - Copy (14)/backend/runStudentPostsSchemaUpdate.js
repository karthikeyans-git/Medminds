const pool = require('./src/config/db');
const fs = require('fs');
const path = require('path');

async function runSchemaUpdate() {
  console.log('Running Student Posts Schema Update (003)...');
  const sqlPath = path.join(__dirname, 'src', 'migrations', '003_update_student_posts_schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log('✅ Migration 003 completed successfully: student_posts schema updated.');
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runSchemaUpdate();
