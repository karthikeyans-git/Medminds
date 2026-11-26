// backend/testRAGStep5.js
const pool = require('./src/config/db');

async function loginAsStudent() {
  // Login with verified test student
  const email = 'student.test.1790331976875@kce.ac.in';
  const password = 'StudentSecret2026!';
  const res = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (res.ok) {
    const data = await res.json();
    return data.token;
  }
  // Fallback: register new student
  const newEmail = `student.rag.${Date.now()}@kce.ac.in`;
  const regRes = await fetch('http://localhost:5000/api/auth/register/student', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'RAG Test Student',
      email: newEmail,
      password: 'StudentSecret2026!',
      roll_number: `RAG-${Date.now()}`,
      college: 'AIIMS Test College'
    })
  });
  const regData = await regRes.json();
  return regData.token;
}

async function runStep5Tests() {
  console.log('==================================================');
  console.log('STEP 5 — RAG ANSWER GENERATION VERIFICATION');
  console.log('==================================================\n');

  const token = await loginAsStudent();
  console.log('Obtained JWT Bearer Token: PASS');

  // --- TEST 1: Question about an existing case ---
  console.log('\n--- TEST 1: Question about an existing clinical case ---');
  const t1Res = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 2,
      question: 'Which findings support right ventricular involvement?'
    })
  });
  console.log(`HTTP Status: ${t1Res.status}`);
  const t1Data = await t1Res.json();
  console.log('Case Title:', t1Data.caseTitle);
  console.log('Distance:', t1Data.distance);
  console.log('Sources:', t1Data.sources);
  console.log('Grounded:', t1Data.grounded);
  console.log('Escalation Required:', t1Data.escalation_required);
  console.log('Model Used:', t1Data.modelUsed);
  console.log('Answer excerpt:', t1Data.answer?.slice(0, 200) + '...');
  const ansLower = (t1Data.answer || '').toLowerCase();
  const t1Pass =
    t1Res.status === 200 &&
    t1Data.caseId === 2 &&
    t1Data.grounded === true &&
    (ansLower.includes('v4') || ansLower.includes('right ventricular') || ansLower.includes('rca'));
  console.log(`TEST 1 RESULT: ${t1Pass ? 'PASS' : 'FAIL'}`);

  // --- TEST 2: Question unrelated to the selected case ---
  console.log('\n--- TEST 2: Question unrelated to selected clinical case ---');
  const t2Res = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 2,
      question: 'How do you disassemble and repair a Toyota vehicle alternator?'
    })
  });
  console.log(`HTTP Status: ${t2Res.status}`);
  const t2Data = await t2Res.json();
  console.log('Answer excerpt:', t2Data.answer?.slice(0, 180) + '...');
  console.log('Escalation / Unavailable:', t2Data.canEscalate, 'Grounded:', t2Data.grounded);
  const t2Pass =
    t2Res.status === 200 &&
    (t2Data.escalation_required === true || t2Data.canEscalate === true || t2Data.answer?.toLowerCase().includes('not available in the case') || t2Data.answer?.toLowerCase().includes('does not provide enough evidence'));
  console.log(`TEST 2 RESULT: ${t2Pass ? 'PASS' : 'FAIL'}`);

  // --- TEST 3: Question requesting information not present in the case ---
  console.log('\n--- TEST 3: Question requesting missing clinical information ---');
  const t3Res = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 2,
      question: 'What was the patient brain MRI and CSF protein level?'
    })
  });
  console.log(`HTTP Status: ${t3Res.status}`);
  const t3Data = await t3Res.json();
  console.log('Answer excerpt:', t3Data.answer?.slice(0, 180) + '...');
  console.log('Escalation Required:', t3Data.escalation_required);
  console.log('Can Escalate:', t3Data.canEscalate);
  const t3Pass =
    t3Res.status === 200 &&
    t3Data.escalation_required === true &&
    (t3Data.answer?.toLowerCase().includes('not available in the case') || t3Data.answer?.toLowerCase().includes('contributing doctor'));
  console.log(`TEST 3 RESULT: ${t3Pass ? 'PASS' : 'FAIL'}`);

  // --- TEST 4: Invalid case ID ---
  console.log('\n--- TEST 4: Invalid case ID ---');
  const t4aRes = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 'invalid-id',
      question: 'What is the diagnosis?'
    })
  });
  console.log(`Non-numeric ID status: ${t4aRes.status} (expected 400)`);

  const t4bRes = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 999999,
      question: 'What is the diagnosis?'
    })
  });
  console.log(`Non-existent ID status: ${t4bRes.status} (expected 404)`);
  const t4Pass = t4aRes.status === 400 && t4bRes.status === 404;
  console.log(`TEST 4 RESULT: ${t4Pass ? 'PASS' : 'FAIL'}`);

  // --- TEST 5: Empty question ---
  console.log('\n--- TEST 5: Empty question ---');
  const t5Res = await fetch('http://localhost:5000/api/ai/rag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      caseId: 2,
      question: '   '
    })
  });
  console.log(`HTTP Status: ${t5Res.status} (expected 400)`);
  const t5Pass = t5Res.status === 400;
  console.log(`TEST 5 RESULT: ${t5Pass ? 'PASS' : 'FAIL'}`);

  // --- TEST 6: Error handling & Secret protection ---
  console.log('\n--- TEST 6: Error safety and secret masking ---');
  const allOutput = JSON.stringify([t1Data, t2Data, t3Data]);
  const hasKey = allOutput.includes(process.env.GEMINI_API_KEY || 'AIzaSy') || allOutput.includes(process.env.JWT_SECRET || '');
  console.log('No secrets exposed in responses:', !hasKey ? 'PASS' : 'FAIL');

  // --- DATABASE VERIFICATION (Requirement 15 & 16) ---
  console.log('\n==================================================');
  console.log('DATABASE VERIFICATION');
  console.log('==================================================');

  const casesDims = await pool.query(`
    SELECT id, title, vector_dims(embedding) AS dimensions
    FROM cases
    WHERE embedding IS NOT NULL;
  `);
  console.log('\nCase Embeddings in PostgreSQL:');
  console.table(casesDims.rows);

  const qDims = await pool.query(`
    SELECT id, question, status, vector_dims(embedding) AS dimensions
    FROM questions
    WHERE embedding IS NOT NULL
    ORDER BY id DESC
    LIMIT 5;
  `);
  console.log('Question Embeddings in PostgreSQL:');
  console.table(qDims.rows);

  const dbVerified =
    casesDims.rows.length > 0 &&
    casesDims.rows[0].dimensions === 768 &&
    qDims.rows.length > 0 &&
    qDims.rows[0].dimensions === 768;

  console.log(`\nPostgreSQL pgvector 768-d verification: ${dbVerified ? 'PASS' : 'FAIL'}`);

  console.log('\n==================================================');
  const allPass = t1Pass && t2Pass && t3Pass && t4Pass && t5Pass && !hasKey && dbVerified;
  console.log(`OVERALL STEP 5 RESULT: ${allPass ? 'PASS' : 'FAIL'}`);
  console.log('==================================================');

  await pool.end();
  process.exit(allPass ? 0 : 1);
}

runStep5Tests();
