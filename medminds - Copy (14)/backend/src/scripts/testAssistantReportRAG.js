// backend/src/scripts/testAssistantReportRAG.js
// Verification suite for AI Assistant grounded on Case + Uploaded PDF Report
// Run: node src/scripts/testAssistantReportRAG.js

const http = require('http');
const pool = require('../config/db');

const BASE = 'http://localhost:5000';

function request(method, url, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const options = {
      hostname: u.hostname,
      port: u.port || 80,
      path: u.pathname + u.search,
      method,
      headers: { 'Content-Type': 'application/json', ...headers }
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

let passed = 0;
let failed = 0;

function assert(condition, name, detail = '') {
  if (condition) {
    console.log(`  ✓ PASS: ${name}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${name}${detail ? ' — ' + detail : ''}`);
    failed++;
  }
}

async function run() {
  console.log('\n' + '═'.repeat(65));
  console.log('MEDICASE AI ASSISTANT + PDF REPORT GROUNDING TEST SUITE');
  console.log('═'.repeat(65));

  // 1. Authenticate as student
  console.log('\n[1] Student Authentication');
  const loginRes = await request('POST', `${BASE}/api/auth/login`, {
    email: 'priya.p@student.aiims.edu',
    password: 'student123'
  });
  assert(loginRes.status === 200 && loginRes.body.token, 'Student login succeeds');
  const token = loginRes.body.token;

  // 2. Fetch reports for Case 2 from PostgreSQL
  console.log('\n[2] Fetch Uploaded Reports for Case 2 from PostgreSQL');
  const reportsRes = await request('GET', `${BASE}/api/patient-reports/case/2`, null, {
    Authorization: `Bearer ${token}`
  });
  assert(reportsRes.status === 200, 'GET /api/patient-reports/case/2 returns 200');
  assert(Array.isArray(reportsRes.body.reports) && reportsRes.body.reports.length > 0, 'Case 2 has uploaded reports in PostgreSQL');
  const firstReport = reportsRes.body.reports[0];
  console.log(`     Report found: "${firstReport.file_name}" | chunks: ${firstReport.total_chunks} | status: ${firstReport.embedding_status}`);

  assert(firstReport.embedding_status === 'COMPLETE', 'Report status in DB is COMPLETE (INDEXED)');
  assert(firstReport.total_chunks > 0, `Report has ${firstReport.total_chunks} chunks`);

  // 3. Test Question 1: "What findings are mentioned in the uploaded report?"
  console.log('\n[3] Test Question 1: "What findings are mentioned in the uploaded report?"');
  const q1Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: 'What findings are mentioned in the uploaded report?'
  }, { Authorization: `Bearer ${token}` });

  assert(q1Res.status === 200, 'RAG endpoint returns 200 for report findings question');
  assert(q1Res.body.status === 'ANSWERED', `Status is ANSWERED (got ${q1Res.body.status})`);
  assert(q1Res.body.analysisSource === 'CURRENT_REPORT', `analysisSource is CURRENT_REPORT (got ${q1Res.body.analysisSource})`);
  assert(typeof q1Res.body.answer === 'string' && q1Res.body.answer.includes('### Analysis Summary'), 'Answer includes "### Analysis Summary"');
  assert(q1Res.body.answer.includes('**Findings:**'), 'Answer includes "**Findings:**"');
  assert(q1Res.body.answer.includes('**Source Reference:**'), 'Answer includes "**Source Reference:**"');
  assert(Array.isArray(q1Res.body.sources) && q1Res.body.sources.length > 0, 'Sources array returned');
  assert(q1Res.body.sources[0].reportName === 'OMC Report Sample - Cardio.pdf', 'Source references uploaded report');
  console.log('     Answer snippet:\n' + q1Res.body.answer.slice(0, 180) + '...\n');

  // 4. Test Question 2: "What is the patient's blood pressure?"
  console.log('\n[4] Test Question 2: "What is the patient\'s blood pressure?"');
  const q2Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: "What is the patient's blood pressure?"
  }, { Authorization: `Bearer ${token}` });

  assert(q2Res.status === 200, 'RAG endpoint returns 200');
  assert(q2Res.body.status === 'ANSWERED', 'Status is ANSWERED');
  assert(q2Res.body.analysisSource === 'CURRENT_REPORT', `analysisSource is CURRENT_REPORT (got ${q2Res.body.analysisSource})`);
  assert(q2Res.body.answer.includes('### Analysis Summary'), 'Answer includes "### Analysis Summary"');
  console.log('     Answer snippet:\n' + q2Res.body.answer.slice(0, 180) + '...\n');

  // 5. Test Question 3: "Does the report mention right ventricular involvement?"
  console.log('\n[5] Test Question 3: "Does the report mention right ventricular involvement?"');
  const q3Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: 'Does the report mention right ventricular involvement?'
  }, { Authorization: `Bearer ${token}` });

  assert(q3Res.status === 200, 'RAG endpoint returns 200');
  assert(q3Res.body.status === 'ANSWERED', 'Status is ANSWERED');
  assert(q3Res.body.analysisSource === 'CURRENT_REPORT', 'analysisSource is CURRENT_REPORT');
  console.log('     Answer snippet:\n' + q3Res.body.answer.slice(0, 180) + '...\n');

  // 6. Test Question 4: Case procedure / treatment question
  console.log('\n[6] Test Case Question: "What was the procedure performed by the doctor?"');
  const q4Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: 'What was the procedure performed by the doctor?'
  }, { Authorization: `Bearer ${token}` });

  assert(q4Res.status === 200, 'RAG endpoint returns 200');
  assert(q4Res.body.status === 'ANSWERED', 'Status is ANSWERED');
  console.log('     Analysis source:', q4Res.body.analysisSource);
  console.log('     Answer snippet:\n' + q4Res.body.answer.slice(0, 180) + '...\n');

  // 7. Test Question 5: Non-existent info triggers "Clinical Query Notice" + Ask Doctor
  console.log('\n[7] Test Missing Info: "What does the patient like to eat for breakfast?"');
  const q5Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: 'What does the patient like to eat for breakfast?'
  }, { Authorization: `Bearer ${token}` });

  assert(q5Res.status === 200, 'RAG endpoint returns 200');
  assert(q5Res.body.status === 'ASK_DOCTOR', `Status is ASK_DOCTOR (got ${q5Res.body.status})`);
  assert(q5Res.body.canEscalate === true, 'canEscalate is true');
  assert(q5Res.body.isUncertain === true, 'isUncertain is true');
  assert(q5Res.body.answer.includes('### Clinical Query Notice'), 'Answer contains "### Clinical Query Notice"');
  console.log('     Notice returned:\n' + q5Res.body.answer + '\n');

  // 8. Test Question 6: Missing specific report info triggers Ask Doctor
  console.log('\n[8] Test Missing Report Detail: "What is the patient\'s genetic karyotype in the report?"');
  const q6Res = await request('POST', `${BASE}/api/ai/rag`, {
    caseId: 2,
    question: "What is the patient's genetic karyotype in the report?"
  }, { Authorization: `Bearer ${token}` });

  assert(q6Res.status === 200, 'RAG endpoint returns 200');
  assert(q6Res.body.status === 'ASK_DOCTOR', `Status is ASK_DOCTOR (got ${q6Res.body.status})`);
  assert(q6Res.body.answer.includes('### Clinical Query Notice'), 'Answer contains "### Clinical Query Notice"');

  // 9. Test pgvector dimensions in database
  console.log('\n[9] PostgreSQL and pgvector Database Verification');
  const dimsRes = await pool.query(
    'SELECT vector_dims(embedding) as dims FROM report_chunks WHERE report_id = $1 LIMIT 1',
    [firstReport.id]
  );
  assert(dimsRes.rowCount > 0 && dimsRes.rows[0].dims === 768, 'report_chunks embeddings are vector(768)');

  // 10. Test cross-patient isolation in PostgreSQL
  console.log('\n[10] Cross-Patient Isolation Check');
  const isolationCheck = await pool.query(
    `SELECT COUNT(*) as count FROM report_chunks rc
     JOIN patient_reports pr ON pr.id = rc.report_id
     WHERE pr.patient_id != rc.patient_id`
  );
  assert(parseInt(isolationCheck.rows[0].count, 10) === 0, 'No chunks with mismatched patient_id');

  // Summary
  console.log('\n' + '═'.repeat(65));
  console.log(`RESULTS: ${passed} PASS, ${failed} FAIL`);
  console.log('═'.repeat(65));

  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(e => {
  console.error('Test execution error:', e.message);
  process.exit(1);
});
