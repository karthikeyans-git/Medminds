// backend/src/scripts/testPDFRAG.js
// End-to-end test of the PDF RAG pipeline
// Run: node src/scripts/testPDFRAG.js

const fs = require('fs');
const path = require('path');

// We'll create a minimal test PDF using a text string, and a mock buffer
// Since we can't easily create a real PDF without an additional library, 
// we'll test the pdfService text processing functions with raw text input

const { cleanPDFText, chunkText } = require('../services/pdfService');
const { getSimilarityThreshold } = require('../services/reportRAGService');
const pool = require('../config/db');

async function runTests() {
  let passed = 0;
  let failed = 0;

  function assert(condition, testName, detail = '') {
    if (condition) {
      console.log(`✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${testName}${detail ? ' — ' + detail : ''}`);
      failed++;
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Test 1: cleanPDFText normalizes whitespace
  // ─────────────────────────────────────────────────────────────────
  const rawText = "Hello  World\r\n\r\n\r\nFoo\nBar\n\nBaz";
  const cleaned = cleanPDFText(rawText);
  assert(cleaned.includes('Hello World'), 'cleanPDFText - preserves content (normalizes spaces)');
  assert(!cleaned.includes('\r\n'), 'cleanPDFText - removes CRLF');
  assert((cleaned.match(/\n{3,}/g) || []).length === 0, 'cleanPDFText - collapses triple newlines');

  // ─────────────────────────────────────────────────────────────────
  // Test 2: chunkText splits text into chunks
  // ─────────────────────────────────────────────────────────────────
  const sampleText = Array.from({ length: 1500 }, (_, i) => `word${i}`).join(' ');
  const chunks = chunkText(sampleText, 2, { chunkSize: 400, overlap: 50 });
  assert(chunks.length >= 2, 'chunkText - produces multiple chunks', `got ${chunks.length}`);
  assert(chunks.every(c => c.chunkText && c.chunkText.length > 0), 'chunkText - all chunks have text');
  assert(chunks.every(c => c.chunkIndex >= 0), 'chunkText - all chunks have chunkIndex');

  // ─────────────────────────────────────────────────────────────────
  // Test 3: RAG_SIMILARITY_THRESHOLD from env
  // ─────────────────────────────────────────────────────────────────
  const threshold = getSimilarityThreshold();
  assert(typeof threshold === 'number' && threshold > 0 && threshold < 1, 'getSimilarityThreshold - valid number', `got ${threshold}`);

  // ─────────────────────────────────────────────────────────────────
  // Test 4: DB tables exist
  // ─────────────────────────────────────────────────────────────────
  const tablesRes = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('patients','patient_reports','report_chunks') ORDER BY table_name"
  );
  const tableNames = tablesRes.rows.map(r => r.table_name);
  assert(tableNames.includes('patients'), 'DB - patients table exists');
  assert(tableNames.includes('patient_reports'), 'DB - patient_reports table exists');
  assert(tableNames.includes('report_chunks'), 'DB - report_chunks table exists');

  // ─────────────────────────────────────────────────────────────────
  // Test 5: report_chunks has vector(768) embedding column
  // ─────────────────────────────────────────────────────────────────
  const colRes = await pool.query(
    "SELECT column_name, udt_name FROM information_schema.columns WHERE table_name='report_chunks' AND column_name='embedding'"
  );
  assert(colRes.rowCount > 0, 'report_chunks - embedding column exists');
  
  const vectorDimRes = await pool.query(
    "SELECT atttypmod FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relname = 'report_chunks' AND a.attname = 'embedding'"
  );
  if (vectorDimRes.rowCount > 0) {
    // atttypmod for vector(768) should be 768
    const dim = vectorDimRes.rows[0].atttypmod;
    assert(dim === 768, 'report_chunks - embedding is vector(768)', `dim=${dim}`);
  }

  // ─────────────────────────────────────────────────────────────────
  // Test 6: Cross-patient isolation SQL check (query structure)
  // ─────────────────────────────────────────────────────────────────
  // We can't do a real embedding search without Gemini, but we verify the query would work
  const crossPatientQuery = `
    SELECT rc.chunk_text FROM report_chunks rc
    WHERE rc.patient_id = $1
      AND rc.report_id != $2
      AND rc.embedding IS NOT NULL
    LIMIT 1
  `;
  try {
    await pool.query(crossPatientQuery, [99999, 99999]);
    assert(true, 'Cross-patient isolation - SQL query valid (returns empty for non-existent IDs)');
  } catch (e) {
    assert(false, 'Cross-patient isolation - SQL query failed', e.message);
  }

  // ─────────────────────────────────────────────────────────────────
  // Test 7: Backend API health
  // ─────────────────────────────────────────────────────────────────
  const http = require('http');
  await new Promise((resolve) => {
    http.get('http://localhost:5000/api/health', (res) => {
      assert(res.statusCode === 200, 'Backend /api/health - returns 200');
      resolve();
    }).on('error', (e) => {
      assert(false, 'Backend /api/health - connection failed', e.message);
      resolve();
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // Summary
  // ─────────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`PDF RAG Test Results: ${passed} PASS, ${failed} FAIL`);
  console.log(`${'─'.repeat(50)}`);

  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(e => {
  console.error('Test runner error:', e.message);
  process.exit(1);
});
