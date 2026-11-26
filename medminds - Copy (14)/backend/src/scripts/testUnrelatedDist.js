const pool = require('../config/db');
const { generateEmbedding } = require('../services/embeddingService');

async function test() {
  const q = 'What does the patient like to eat for breakfast?';
  const qEmb = await generateEmbedding(q);
  const res = await pool.query(
    `SELECT rc.id, (rc.embedding <=> $1::vector) as dist
     FROM report_chunks rc
     WHERE rc.report_id = 2
     ORDER BY dist ASC LIMIT 1`,
    ['[' + qEmb.join(',') + ']']
  );
  console.log('Unrelated question minimum distance:', res.rows[0].dist);
  process.exit(0);
}

test().catch(console.error);
