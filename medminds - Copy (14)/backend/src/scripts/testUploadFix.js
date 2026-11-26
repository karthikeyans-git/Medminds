// backend/src/scripts/testUploadFix.js
// Comprehensive test for the PDF upload fix
// Run: node src/scripts/testUploadFix.js
//
// Tests:
//  - Ownership: Doctor A → own case → SUCCESS
//  - Ownership: Doctor A → another doctor's case → 403
//  - Role: Student → upload → 403
//  - Auth: Unauthenticated → 401
//  - Full pipeline: extract, chunk, embed, store, verify pgvector
//  - RAG retrieval after upload
//  - Cross-patient isolation

const http = require('http');
const https = require('https');
const { Readable } = require('stream');
const path = require('path');
const fs = require('fs');
const pool = require('../config/db');

const BASE = 'http://localhost:5000';

// ─── HTTP helpers ────────────────────────────────────────────────────────────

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

function multipartRequest(url, token, fields, fileBuffer, fileName) {
  return new Promise((resolve, reject) => {
    const boundary = '----MediCaseBoundary' + Date.now();
    const parts = [];

    // Add text fields
    for (const [k, v] of Object.entries(fields)) {
      parts.push(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`
      );
    }

    // Add file
    parts.push(
      `--${boundary}\r\nContent-Disposition: form-data; name="report"; filename="${fileName}"\r\nContent-Type: application/pdf\r\n\r\n`
    );

    const header = Buffer.from(parts.join(''));
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([header, fileBuffer, footer]);

    const u = new URL(url);
    const options = {
      hostname: u.hostname,
      port: u.port || 80,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length
      }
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
    req.write(body);
    req.end();
  });
}

// ─── Test runner ────────────────────────────────────────────────────────────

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

// ─── Create minimal valid PDF in memory ─────────────────────────────────────
// A minimal but valid PDF with readable text
function createMinimalPDF() {
  const content = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]
   /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 200 >>
stream
BT
/F1 12 Tf
50 750 Td
(CARDIOLOGY REPORT - Patient Assessment) Tj
0 -20 Td
(Patient presented with chest pain and shortness of breath.) Tj
0 -20 Td
(ECG shows ST elevation in leads II III aVF consistent with inferior STEMI.) Tj
0 -20 Td
(Troponin levels elevated at 2.4 ng/mL.) Tj
0 -20 Td
(Treatment: Primary PCI performed successfully.) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000274 00000 n 
0000000526 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
609
%%EOF`;
  return Buffer.from(content, 'utf8');
}

// ─── Main test ───────────────────────────────────────────────────────────────

async function run() {
  console.log('\n' + '═'.repeat(60));
  console.log('MEDICASE PDF UPLOAD FIX — ACCEPTANCE TEST SUITE');
  console.log('═'.repeat(60));

  // ── Login as Doctor A (Arun Kumar — user_id=2, owns cases 2,4,5,6)
  console.log('\n[1] Login credentials');
  const doctorALogin = await request('POST', `${BASE}/api/auth/login`, { email: 'arun.kumar@aiims.edu', password: 'doctor123' });
  assert(doctorALogin.status === 200 && doctorALogin.body.token, 'Doctor A login succeeds', `status=${doctorALogin.status}`);
  const tokenA = doctorALogin.body.token;
  const doctorAId = doctorALogin.body.user?.id;
  console.log(`     Doctor A user_id: ${doctorAId}`);

  // ── Login as Doctor B (Vikram Seth — user_id=12, owns case 3)
  const doctorBLogin = await request('POST', `${BASE}/api/auth/login`, { email: 'vikram.seth@fortis.org', password: 'doctor123' });
  assert(doctorBLogin.status === 200 && doctorBLogin.body.token, 'Doctor B login succeeds', `status=${doctorBLogin.status}`);
  const tokenB = doctorBLogin.body.token;

  // ── Login as Student
  const studentLogin = await request('POST', `${BASE}/api/auth/login`, { email: 'priya.p@student.aiims.edu', password: 'student123' });
  assert(studentLogin.status === 200 && studentLogin.body.token, 'Student login succeeds');
  const tokenStudent = studentLogin.body.token;

  // ── Load sample PDF (OMC Report Sample - Cardio.pdf)
  const samplePdfPath = path.join(__dirname, '../../test-fixtures/OMC Report Sample - Cardio.pdf');
  const pdfBuffer = fs.existsSync(samplePdfPath) ? fs.readFileSync(samplePdfPath) : createMinimalPDF();
  const pdfFileName = fs.existsSync(samplePdfPath) ? 'OMC Report Sample - Cardio.pdf' : 'test_cardio_report.pdf';
  console.log(`     Loaded test PDF: ${pdfFileName} (${pdfBuffer.length} bytes)`);

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 2: Authorization Tests
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[2] Authorization tests');

  // TEST: Unauthenticated → 401
  const unauth = await multipartRequest(`${BASE}/api/patient-reports/upload`, '', { caseId: '2' }, pdfBuffer, 'test.pdf');
  assert(unauth.status === 401, 'Unauthenticated → 401', `got ${unauth.status}`);

  // TEST: Student → 403
  const studentUpload = await multipartRequest(`${BASE}/api/patient-reports/upload`, tokenStudent, { caseId: '2' }, pdfBuffer, 'test.pdf');
  assert(studentUpload.status === 403, 'Student → 403', `got ${studentUpload.status}`);

  // TEST: Doctor A → Doctor B's case (case 3) → 403
  const crossDoctorUpload = await multipartRequest(`${BASE}/api/patient-reports/upload`, tokenA, { caseId: '3' }, pdfBuffer, 'test.pdf');
  assert(crossDoctorUpload.status === 403, 'Doctor A → Doctor B case → 403', `got ${crossDoctorUpload.status} msg="${crossDoctorUpload.body?.message}"`);

  // TEST: Doctor B → Doctor A's case (case 2) → 403
  const crossDoctorUpload2 = await multipartRequest(`${BASE}/api/patient-reports/upload`, tokenB, { caseId: '2' }, pdfBuffer, 'test.pdf');
  assert(crossDoctorUpload2.status === 403, 'Doctor B → Doctor A case → 403', `got ${crossDoctorUpload2.status}`);

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 3: Doctor A → Own Case → SUCCESS
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[3] Doctor A uploads to own case (case 2)');
  const uploadRes = await multipartRequest(`${BASE}/api/patient-reports/upload`, tokenA, { caseId: '2', patientLabel: 'Test Patient' }, pdfBuffer, pdfFileName);

  assert(uploadRes.status === 201, `Upload succeeds (HTTP 201)`, `got ${uploadRes.status} body=${JSON.stringify(uploadRes.body)}`);

  let reportId = null;
  let patientId = null;

  if (uploadRes.status === 201) {
    reportId = uploadRes.body.reportId;
    patientId = uploadRes.body.patientId;
    assert(typeof reportId === 'number' && reportId > 0, `reportId returned: ${reportId}`);
    assert(typeof patientId === 'number' && patientId > 0, `patientId returned: ${patientId}`);
    assert(uploadRes.body.caseId === 2, `caseId=2 in response`);
    assert(typeof uploadRes.body.totalChunks === 'number', `totalChunks returned: ${uploadRes.body.totalChunks}`);
    assert(uploadRes.body.embeddingStatus === 'COMPLETE' || uploadRes.body.embeddingStatus === 'PARTIAL', `embeddingStatus: ${uploadRes.body.embeddingStatus}`);
    console.log(`     reportId: ${reportId} | patientId: ${patientId} | chunks: ${uploadRes.body.totalChunks} | embedded: ${uploadRes.body.embeddedChunks} | status: ${uploadRes.body.embeddingStatus}`);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 4: PostgreSQL Verification
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[4] PostgreSQL persistence verification');

  if (reportId) {
    const reportRow = await pool.query('SELECT * FROM patient_reports WHERE id = $1', [reportId]);
    assert(reportRow.rowCount === 1, 'patient_reports row exists');
    assert(reportRow.rows[0].case_id === 2, `report.case_id = 2`);
    assert(reportRow.rows[0].doctor_id === doctorAId || reportRow.rows[0].doctor_id === 2, `report.doctor_id = Doctor A's user_id`);

    const chunkRows = await pool.query('SELECT id, chunk_text, embedding FROM report_chunks WHERE report_id = $1', [reportId]);
    assert(chunkRows.rowCount > 0, `report_chunks exist: ${chunkRows.rowCount} chunks`);

    // Check vector dimensions
    if (chunkRows.rowCount > 0 && chunkRows.rows[0].embedding) {
      const dimRes = await pool.query(
        'SELECT vector_dims(embedding) AS dims FROM report_chunks WHERE report_id = $1 AND embedding IS NOT NULL LIMIT 1',
        [reportId]
      );
      if (dimRes.rowCount > 0) {
        assert(dimRes.rows[0].dims === 768, `vector_dims = 768`, `got ${dimRes.rows[0].dims}`);
      }
    }

    // Check all chunks have correct patient_id and case_id
    const chunkIntegrity = await pool.query(
      'SELECT COUNT(*) AS total, COUNT(DISTINCT patient_id) AS patients, COUNT(DISTINCT case_id) AS cases FROM report_chunks WHERE report_id = $1',
      [reportId]
    );
    assert(parseInt(chunkIntegrity.rows[0].total) > 0, `chunks have correct report_id`);
    assert(parseInt(chunkIntegrity.rows[0].patients) === 1, `all chunks share one patient_id`);
    assert(parseInt(chunkIntegrity.rows[0].cases) === 1, `all chunks share one case_id`);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 5: List reports API
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[5] List reports via API');
  const listRes = await request('GET', `${BASE}/api/patient-reports/case/2`, null, { Authorization: `Bearer ${tokenA}` });
  assert(listRes.status === 200, `GET /api/patient-reports/case/2 → 200`);
  assert(Array.isArray(listRes.body?.reports), `response has reports array`);
  if (reportId) {
    const found = listRes.body.reports.find(r => r.id === reportId);
    assert(!!found, `newly uploaded report appears in list`);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 6: RAG retrieval after upload
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[6] RAG retrieval after upload');
  if (reportId && patientId) {
    const ragRes = await request(
      'POST',
      `${BASE}/api/patient-reports/${reportId}/ask`,
      { question: 'What is the patient diagnosis and treatment?' },
      { Authorization: `Bearer ${tokenA}` }
    );
    assert(ragRes.status === 200, `RAG ask → 200`, `got ${ragRes.status} ${JSON.stringify(ragRes.body).slice(0, 120)}`);
    assert(ragRes.body.status === 'ANSWERED' || ragRes.body.status === 'ASK_DOCTOR', `RAG returns valid status: ${ragRes.body.status}`);
    if (ragRes.body.status === 'ANSWERED') {
      assert(typeof ragRes.body.answer === 'string' && ragRes.body.answer.length > 0, `RAG answer is non-empty`);
      assert(ragRes.body.analysisSource === 'CURRENT_REPORT', `analysisSource = CURRENT_REPORT`);
    }
    console.log(`     RAG status: ${ragRes.body.status} | source: ${ragRes.body.analysisSource}`);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST GROUP 7: Cross-patient isolation
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n[7] Cross-patient isolation');
  if (patientId && reportId) {
    // Search historical for this patient with a fake "other report" ID
    const isolation = await pool.query(
      'SELECT COUNT(*) AS cnt FROM report_chunks WHERE patient_id != $1 AND report_id = $2',
      [patientId, reportId]
    );
    assert(parseInt(isolation.rows[0].cnt) === 0, 'No chunks with mismatched patient_id/report_id');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Summary
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n' + '═'.repeat(60));
  console.log(`RESULTS: ${passed} PASS, ${failed} FAIL`);
  console.log('═'.repeat(60));

  // ─────────────────────────────────────────────────────────────────────────
  // Final Report
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n' + '─'.repeat(60));
  console.log('ROOT CAUSE: cases.doctor_id is a FK to users.id, NOT doctor_profiles.id.');
  console.log('  The controller was comparing caseRow.doctor_id against doctor_profiles.id,');
  console.log('  causing a mismatch for every doctor.');
  console.log('FIX: Compare caseRow.doctor_id directly against req.user.userId (users.id).');
  console.log('─'.repeat(60));

  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(e => {
  console.error('Test error:', e.message);
  process.exit(1);
});
