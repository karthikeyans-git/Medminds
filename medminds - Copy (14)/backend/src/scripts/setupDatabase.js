// backend/src/scripts/setupDatabase.js
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function setup() {
  console.log('1. Testing pgvector extension...');
  let hasPgvector = false;
  try {
    await pool.query('CREATE EXTENSION IF NOT EXISTS vector;');
    console.log('✓ pgvector extension enabled successfully!');
    hasPgvector = true;
  } catch (e) {
    console.warn('Notice: pgvector extension not installed in PostgreSQL:', e.message);
  }

  console.log('\n2. Running schema.sql...');
  const schemaPath = path.join(__dirname, '../../schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);
  console.log('✓ schema.sql executed successfully!');

  // Check migrations
  const migrations = [
    '002_student_posts_tables.sql',
    '003_update_student_posts_schema.sql',
    '005_create_doctor_registry.sql'
  ];

  for (const m of migrations) {
    console.log(`\nRunning migration ${m}...`);
    const migPath = path.join(__dirname, '../migrations', m);
    const migSql = fs.readFileSync(migPath, 'utf8');
    await pool.query(migSql);
    console.log(`✓ ${m} applied!`);
  }

  if (hasPgvector) {
    console.log('\nRunning vector migrations (001 and 004)...');
    try {
      await pool.query(fs.readFileSync(path.join(__dirname, '../migrations/001_pdf_rag_tables.sql'), 'utf8'));
      console.log('✓ 001_pdf_rag_tables.sql applied!');
      await pool.query(fs.readFileSync(path.join(__dirname, '../migrations/004_create_case_chunks_and_rag_tables.sql'), 'utf8'));
      console.log('✓ 004_create_case_chunks_and_rag_tables.sql applied!');
    } catch (e) {
      console.error('Vector migration error:', e.message);
    }
  } else {
    console.log('\nCreating PDF RAG & chunk tables with standard array/fallback types...');
    // Create patient, patient_reports, report_chunks, case_chunks with TEXT or FLOAT8[] for embedding
    await pool.query(`
      CREATE TABLE IF NOT EXISTS patients (
        id SERIAL PRIMARY KEY,
        case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        patient_label VARCHAR(100) NOT NULL DEFAULT 'Patient',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_patients_case_id ON patients(case_id);

      CREATE TABLE IF NOT EXISTS patient_reports (
        id SERIAL PRIMARY KEY,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        file_name VARCHAR(500) NOT NULL,
        file_size_bytes INTEGER NOT NULL DEFAULT 0,
        page_count INTEGER NOT NULL DEFAULT 0,
        total_chunks INTEGER NOT NULL DEFAULT 0,
        embedding_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS report_chunks (
        id SERIAL PRIMARY KEY,
        report_id INTEGER NOT NULL REFERENCES patient_reports(id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        chunk_text TEXT NOT NULL,
        page_number INTEGER,
        section_name VARCHAR(200),
        embedding TEXT,
        embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
        embedding_version VARCHAR(50) DEFAULT 'v1',
        indexed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS case_chunks (
        id SERIAL PRIMARY KEY,
        case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        section_name VARCHAR(100) NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk_text TEXT NOT NULL,
        embedding TEXT,
        specialty VARCHAR(100),
        embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
        embedding_version VARCHAR(50) DEFAULT 'v1',
        fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      ALTER TABLE cases ADD COLUMN IF NOT EXISTS embedding TEXT;
      ALTER TABLE questions ADD COLUMN IF NOT EXISTS embedding TEXT;
    `);
    console.log('✓ Fallback tables and columns created!');
  }

  const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;");
  console.log('\nDatabase setup complete. Created tables:');
  console.log(res.rows.map(r => r.table_name).join(', '));
}

setup()
  .then(() => pool.end())
  .catch(err => {
    console.error('Setup failed:', err);
    pool.end();
    process.exit(1);
  });
