const pool = require('../config/db');
const { generateEmbedding } = require('../services/embeddingService');

async function reembed() {
  const chunks = await pool.query('SELECT id, chunk_text FROM report_chunks WHERE report_id = 2');
  for (const c of chunks.rows) {
    const emb = await generateEmbedding(c.chunk_text);
    await pool.query('UPDATE report_chunks SET embedding = $1::vector WHERE id = $2', [
      '[' + emb.join(',') + ']',
      c.id
    ]);
  }
  console.log('Re-embedded', chunks.rows.length, 'chunks for report 2');

  const q = 'What findings are mentioned in the uploaded report?';
  const qEmb = await generateEmbedding(q);
  const res = await pool.query(
    `SELECT rc.id, rc.report_id, (rc.embedding <=> $1::vector) as dist, substring(rc.chunk_text, 1, 60) as snip
     FROM report_chunks rc
     WHERE rc.report_id = 2
     ORDER BY dist ASC`,
    ['[' + qEmb.join(',') + ']']
  );
  console.table(res.rows);
  process.exit(0);
}

reembed().catch(e => { console.error(e); process.exit(1); });
