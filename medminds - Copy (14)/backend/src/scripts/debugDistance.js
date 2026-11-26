const pool = require('../config/db');
const { generateEmbedding } = require('../services/embeddingService');
const { getSimilarityThreshold } = require('../services/reportRAGService');

async function test() {
  const q = 'What findings are mentioned in the uploaded report?';
  const emb = await generateEmbedding(q);
  const threshold = getSimilarityThreshold();
  console.log('Similarity threshold from env/default:', threshold);

  // Check chunks in report 2
  const res = await pool.query(
    `SELECT rc.id, rc.report_id, rc.patient_id, (rc.embedding <=> $1::vector) as dist
     FROM report_chunks rc
     WHERE rc.report_id = 2`,
    ['[' + emb.join(',') + ']']
  );
  console.log('\nDistances for report 2:');
  console.table(res.rows);

  // Check chunks in report 1
  const res1 = await pool.query(
    `SELECT rc.id, rc.report_id, rc.patient_id, (rc.embedding <=> $1::vector) as dist
     FROM report_chunks rc
     WHERE rc.report_id = 1`,
    ['[' + emb.join(',') + ']']
  );
  console.log('\nDistances for report 1:');
  console.table(res1.rows);

  // What is patient_reports patient_id?
  const pr = await pool.query('SELECT id, patient_id, case_id FROM patient_reports');
  console.log('\npatient_reports:');
  console.table(pr.rows);

  // What is report_chunks patient_id?
  const rc = await pool.query('SELECT DISTINCT report_id, patient_id, case_id FROM report_chunks');
  console.log('\nreport_chunks:');
  console.table(rc.rows);

  process.exit(0);
}

test().catch(e => { console.error(e); process.exit(1); });
