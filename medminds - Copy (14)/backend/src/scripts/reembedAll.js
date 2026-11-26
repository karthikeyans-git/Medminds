const pool = require('../config/db');
const { generateEmbedding } = require('../services/embeddingService');

async function reembedAll() {
  const chunks = await pool.query('SELECT id, chunk_text FROM report_chunks');
  for (const c of chunks.rows) {
    const emb = await generateEmbedding(c.chunk_text);
    await pool.query('UPDATE report_chunks SET embedding = $1::vector WHERE id = $2', [
      '[' + emb.join(',') + ']',
      c.id
    ]);
  }
  console.log('Successfully re-embedded all', chunks.rows.length, 'chunks in database.');
  process.exit(0);
}

reembedAll().catch(e => { console.error(e); process.exit(1); });
