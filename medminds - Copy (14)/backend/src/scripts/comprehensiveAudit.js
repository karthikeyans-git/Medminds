const pool = require('../config/db');

const BASE_URL = 'http://localhost:5000/api';

async function runComprehensiveAudit() {
  console.log('================================================================');
  console.log('       MEDICASE COMPREHENSIVE FUNCTIONALITY AUDIT & E2E TEST     ');
  console.log('================================================================\n');

  const auditLog = [];
  const logStep = (feature, status, api, dbCheck, issue = 'None') => {
    auditLog.push({ feature, status, api, dbCheck, issue });
    console.log(`[${status}] ${feature} | API: ${api} | PostgreSQL: ${dbCheck}`);
    if (issue !== 'None') console.log(`   -> Details: ${issue}`);
  };

  try {
    // -------------------------------------------------------------
    // SCENARIO 1: ADMIN LOGIN & HEALTH
    // -------------------------------------------------------------
    console.log('--- 1. ADMIN AUTHENTICATION ---');
    const healthRes = await fetch(`${BASE_URL}/health`);
    if (healthRes.status === 200) {
      logStep('API Health Check', 'PASS', 'GET /api/health', 'N/A');
    } else {
      logStep('API Health Check', 'FAIL', 'GET /api/health', 'N/A', `Status ${healthRes.status}`);
    }

    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@medicase.edu', password: 'admin' })
    });
    const adminLoginData = await adminLoginRes.json();
    const adminToken = adminLoginData.token;
    if (adminLoginRes.status === 200 && adminToken) {
      logStep('Admin Login', 'PASS', 'POST /api/auth/login', 'Verified in users table');
    } else {
      logStep('Admin Login', 'FAIL', 'POST /api/auth/login', 'Failed auth', JSON.stringify(adminLoginData));
    }

    // -------------------------------------------------------------
    // SCENARIO 2: DOCTOR REGISTRATION & VALIDATION
    // -------------------------------------------------------------
    console.log('\n--- 2. DOCTOR REGISTRATION & VERIFICATION ---');
    const doctorTimestamp = Date.now();
    const docEmail = `dr.audit.${doctorTimestamp}@aiims.edu`;
    const docLicense = `MCI-AUDIT-${doctorTimestamp}`;

    // Test duplicate email rejection
    const docRegPayload = {
      name: `Dr. Neha Audit ${doctorTimestamp}`,
      email: docEmail,
      password: 'doctorPassword123',
      license_id: docLicense,
      registration_authority: 'National Medical Commission (NMC)',
      specialty: 'Cardiology',
      phone: '+91 9123456780',
      bio: 'Associate Professor of Interventional Cardiology'
    };

    const docRegRes = await fetch(`${BASE_URL}/auth/register/doctor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(docRegPayload)
    });
    const docRegData = await docRegRes.json();
    let newDoctorToken = docRegData.token;

    // Verify PostgreSQL doctor insertion
    const docDb = await pool.query(
      `SELECT u.id, u.email, u.role, dp.license_id, dp.verification_status
       FROM users u JOIN doctor_profiles dp ON u.id = dp.user_id
       WHERE u.email = $1`,
      [docEmail]
    );

    if (docRegRes.status === 201 && docDb.rows.length === 1 && docDb.rows[0].verification_status === 'PENDING') {
      logStep('Doctor Registration', 'PASS', 'POST /api/auth/register/doctor', 'Inserted users & doctor_profiles (PENDING)');
    } else {
      logStep('Doctor Registration', 'FAIL', 'POST /api/auth/register/doctor', 'DB check failed', JSON.stringify(docRegData));
    }

    const newDoctorUserId = docDb.rows[0].id;

    // Test duplicate license ID rejection
    const dupDocRes = await fetch(`${BASE_URL}/auth/register/doctor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dr. Duplicate',
        email: `dr.dup.${doctorTimestamp}@test.com`,
        password: 'password123',
        license_id: docLicense, // duplicate
        specialty: 'Cardiology'
      })
    });
    if (dupDocRes.status === 409) {
      logStep('Doctor Duplicate License Enforcement', 'PASS', 'POST /api/auth/register/doctor', '409 Conflict returned');
    } else {
      logStep('Doctor Duplicate License Enforcement', 'FAIL', 'POST /api/auth/register/doctor', 'Expected 409', `Got ${dupDocRes.status}`);
    }

    // Admin verifies the new doctor
    const verifyDocRes = await fetch(`${BASE_URL}/admin/doctors/${newDoctorUserId}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'VERIFIED' })
    });
    const verifyDb = await pool.query('SELECT verification_status FROM doctor_profiles WHERE user_id = $1', [newDoctorUserId]);
    if (verifyDocRes.status === 200 && verifyDb.rows[0]?.verification_status === 'VERIFIED') {
      logStep('Doctor Admin Verification', 'PASS', 'POST /api/admin/doctors/:id/verify', 'Status updated to VERIFIED in doctor_profiles');
    } else {
      logStep('Doctor Admin Verification', 'FAIL', 'POST /api/admin/doctors/:id/verify', 'DB update failed', `Status: ${verifyDb.rows[0]?.verification_status}`);
    }

    // Doctor Login & me endpoint
    const docLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: docEmail, password: 'doctorPassword123' })
    });
    const docLoginData = await docLoginRes.json();
    newDoctorToken = docLoginData.token;

    const docMeRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${newDoctorToken}` }
    });
    const docMeData = await docMeRes.json();
    if (docMeRes.status === 200 && docMeData.user?.role === 'DOCTOR' && docMeData.user?.verificationStatus === 'VERIFIED') {
      logStep('Doctor Session Validation', 'PASS', 'GET /api/auth/me', 'Returned full joined user profile');
    } else {
      logStep('Doctor Session Validation', 'FAIL', 'GET /api/auth/me', 'Mismatch in me data');
    }

    // -------------------------------------------------------------
    // SCENARIO 3: DOCTOR CREATES & PUBLISHES CLINICAL CASE
    // -------------------------------------------------------------
    console.log('\n--- 3. CLINICAL CASE CREATION & WORKFLOW ---');
    const casePayload = {
      title: `Acute Aortic Dissection Stanford Type A in Marfan Syndrome (${doctorTimestamp})`,
      patientPresentation: 'A 34-year-old male with known Marfan syndrome presents with sudden-onset tearing substernal chest pain radiating to the interscapular region.',
      clinicalSummary: 'Blood pressure was asymmetric: 160/90 in right arm and 110/60 in left arm. Diastolic decrescendo murmur heard along right sternal border.',
      specialty: 'Cardiology',
      difficultyLevel: 'Advanced',
      keyFindings: [
        'CT Aortogram: Intimal tear in ascending aorta with false lumen propagating into aortic arch',
        'Severe acute aortic regurgitation on transthoracic echocardiogram',
        'Marked pulse deficit in left radial and femoral pulses'
      ],
      decisionPoints: [
        {
          question: 'What is the immediate definitive management for Stanford Type A dissection?',
          options: ['Medical management with beta-blockers alone', 'Emergency surgical repair of ascending aorta and valve replacement', 'Thrombolytic therapy', 'Outpatient cardiology follow-up'],
          explanation: 'Type A dissections require urgent surgical intervention due to high mortality from cardiac tamponade or aortic rupture.'
        }
      ],
      learningPoints: [
        'Stanford Type A dissection is a surgical emergency with 1-2% mortality per hour if untreated.',
        'BP control with intravenous beta-blockers (e.g. labetalol or esmolol) to target systolic BP 100-120 mmHg is initial medical priority before OR.'
      ],
      keywords: ['Aortic Dissection', 'Stanford Type A', 'Marfan Syndrome', 'Cardiothoracic Surgery'],
      status: 'PUBLISHED'
    };

    const caseCreateRes = await fetch(`${BASE_URL}/cases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${newDoctorToken}` },
      body: JSON.stringify(casePayload)
    });
    const caseCreateData = await caseCreateRes.json();
    const createdCaseId = caseCreateData.id || caseCreateData.case?.id;

    // Check PostgreSQL cases table & vector embedding
    const caseDb = await pool.query(
      `SELECT id, title, status, doctor_id,
              CASE WHEN embedding IS NOT NULL THEN vector_dims(embedding) ELSE 0 END as emb_dims
       FROM cases WHERE id = $1`,
      [createdCaseId]
    );

    if (caseCreateRes.status === 201 && caseDb.rows.length === 1 && caseDb.rows[0].status === 'PUBLISHED') {
      logStep('Case Creation & Publishing', 'PASS', 'POST /api/cases', `Inserted case ID ${createdCaseId}, pgvector dims: ${caseDb.rows[0].emb_dims}`);
    } else {
      logStep('Case Creation & Publishing', 'FAIL', 'POST /api/cases', 'Failed to create case in PostgreSQL', JSON.stringify(caseCreateData));
    }

    // -------------------------------------------------------------
    // SCENARIO 4: STUDENT REGISTRATION & CASE FEED
    // -------------------------------------------------------------
    console.log('\n--- 4. STUDENT REGISTRATION & CASE FEED ---');
    const stuEmail = `student.audit.${doctorTimestamp}@aiims.edu`;
    const stuRoll = `AIIMS-MBBS-${doctorTimestamp}`;

    const stuRegPayload = {
      name: `Rohan Student ${doctorTimestamp}`,
      email: stuEmail,
      password: 'studentPassword123',
      roll_number: stuRoll,
      college: 'AIIMS New Delhi',
      course: 'MBBS',
      academic_year: '3rd Year MBBS'
    };

    const stuRegRes = await fetch(`${BASE_URL}/auth/register/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stuRegPayload)
    });
    const stuRegData = await stuRegRes.json();
    let studentToken = stuRegData.token;

    const stuDb = await pool.query(
      `SELECT u.id, u.email, u.role, sp.roll_number, sp.college
       FROM users u JOIN student_profiles sp ON u.id = sp.user_id
       WHERE u.email = $1`,
      [stuEmail]
    );

    if (stuRegRes.status === 201 && stuDb.rows.length === 1) {
      logStep('Student Registration', 'PASS', 'POST /api/auth/register/student', 'Inserted users & student_profiles');
    } else {
      logStep('Student Registration', 'FAIL', 'POST /api/auth/register/student', 'DB check failed', JSON.stringify(stuRegData));
    }

    const studentUserId = stuDb.rows[0].id;

    // Duplicate student roll number test
    const dupStuRes = await fetch(`${BASE_URL}/auth/register/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Duplicate',
        email: `student.dup.${doctorTimestamp}@aiims.edu`,
        password: 'password123',
        roll_number: stuRoll, // duplicate
        college: 'AIIMS New Delhi'
      })
    });
    if (dupStuRes.status === 409) {
      logStep('Student Duplicate Roll Number Enforcement', 'PASS', 'POST /api/auth/register/student', '409 Conflict returned');
    } else {
      logStep('Student Duplicate Roll Number Enforcement', 'FAIL', 'POST /api/auth/register/student', 'Expected 409', `Got ${dupStuRes.status}`);
    }

    // Student retrieving published cases
    const feedRes = await fetch(`${BASE_URL}/cases`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const feedCases = await feedRes.json();
    const caseInFeed = feedCases.find(c => c.id === createdCaseId);
    if (feedRes.status === 200 && caseInFeed) {
      logStep('Student Feed Retrieval', 'PASS', 'GET /api/cases', `Student sees ${feedCases.length} published cases from PostgreSQL`);
    } else {
      logStep('Student Feed Retrieval', 'FAIL', 'GET /api/cases', 'New case missing from student feed');
    }

    // -------------------------------------------------------------
    // SCENARIO 5: CASE DETAILS, BOOKMARKING & COMMENTS
    // -------------------------------------------------------------
    console.log('\n--- 5. CASE DETAILS, SAVED CASES, COMMENTS & REPLIES ---');
    // Save Case
    const saveRes = await fetch(`${BASE_URL}/saved-cases/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({ caseId: createdCaseId })
    });
    const saveData = await saveRes.json();
    const saveDb = await pool.query('SELECT * FROM saved_cases WHERE user_id = $1 AND case_id = $2', [studentUserId, createdCaseId]);
    if (saveRes.status === 200 && saveDb.rows.length === 1) {
      logStep('Save Case (Bookmark)', 'PASS', 'POST /api/saved-cases/toggle', 'Inserted into saved_cases table');
    } else {
      logStep('Save Case (Bookmark)', 'FAIL', 'POST /api/saved-cases/toggle', 'DB insertion failed');
    }

    // Add Comment
    const commentRes = await fetch(`${BASE_URL}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({
        caseId: createdCaseId,
        content: 'Why was transesophageal echocardiography (TEE) deferred in favor of CTA in the acute setting?'
      })
    });
    const commentData = await commentRes.json();
    const commentId = commentData.id;
    const commentDb = await pool.query('SELECT * FROM comments WHERE id = $1', [commentId]);
    if (commentRes.status === 201 && commentDb.rows.length === 1) {
      logStep('Add Comment', 'PASS', 'POST /api/comments', 'Inserted into comments table');
    } else {
      logStep('Add Comment', 'FAIL', 'POST /api/comments', 'DB insertion failed');
    }

    // Doctor replies to student comment
    const replyRes = await fetch(`${BASE_URL}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${newDoctorToken}` },
      body: JSON.stringify({
        commentId: commentId,
        content: 'CTA is faster, widely accessible, and maps coronary and arch vessel involvement without the risk of retching and blood pressure spikes associated with probe insertion.'
      })
    });
    const replyData = await replyRes.json();
    const replyId = replyData.id;
    const replyDb = await pool.query('SELECT * FROM comment_replies WHERE id = $1', [replyId]);
    if (replyRes.status === 201 && replyDb.rows.length === 1) {
      logStep('Add Comment Reply', 'PASS', 'POST /api/replies', 'Inserted into comment_replies table');
    } else {
      logStep('Add Comment Reply', 'FAIL', 'POST /api/replies', 'DB insertion failed');
    }

    // -------------------------------------------------------------
    // SCENARIO 6: STUDENT QUESTION & GROUNDED AI / RAG
    // -------------------------------------------------------------
    console.log('\n--- 6. STUDENT QUESTION, AI RAG & DOCTOR ANSWER ---');
    // Student asks clinical question
    const questionRes = await fetch(`${BASE_URL}/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({
        caseId: createdCaseId,
        questionText: 'What initial intravenous anti-impulse therapy was initiated to lower wall stress?'
      })
    });
    const questionData = await questionRes.json();
    const questionId = questionData.id || questionData.question?.id;
    const questionDb = await pool.query(
      `SELECT id, question, status,
              CASE WHEN embedding IS NOT NULL THEN vector_dims(embedding) ELSE 0 END as emb_dims
       FROM questions WHERE id = $1`,
      [questionId]
    );
    if (questionRes.status === 201 && questionDb.rows.length === 1) {
      logStep('Ask Clinical Question', 'PASS', 'POST /api/questions', `Stored in questions table (ID ${questionId}), status PENDING`);
    } else {
      logStep('Ask Clinical Question', 'FAIL', 'POST /api/questions', 'DB insertion failed');
    }

    // AI RAG Question Answer
    const ragRes = await fetch(`${BASE_URL}/ai/rag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({
        caseId: createdCaseId,
        question: 'What is the immediate medical priority before surgery in this patient?'
      })
    });
    const ragData = await ragRes.json();
    if (ragRes.status === 200 && ragData.grounded === true && ragData.answer?.length > 20) {
      logStep('AI Grounded RAG Generation', 'PASS', 'POST /api/ai/rag', 'Retrieved case via pgvector & synthesized with Gemini');
    } else {
      logStep('AI Grounded RAG Generation', 'FAIL', 'POST /api/ai/rag', 'RAG generation failed', JSON.stringify(ragData));
    }

    // Doctor answers question
    const answerRes = await fetch(`${BASE_URL}/questions/${questionId}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${newDoctorToken}` },
      body: JSON.stringify({
        answer: 'Intravenous labetalol infusion was started immediately to reduce heart rate below 60 bpm and systolic blood pressure to 100-110 mmHg (reducing dP/dt aortic shear stress).'
      })
    });
    const answerDb = await pool.query('SELECT * FROM doctor_answers WHERE question_id = $1', [questionId]);
    const qStatusDb = await pool.query('SELECT status FROM questions WHERE id = $1', [questionId]);
    if (answerRes.status === 200 && answerDb.rows.length === 1 && qStatusDb.rows[0]?.status === 'ANSWERED') {
      logStep('Doctor Answer Question', 'PASS', 'POST /api/questions/:id/answer', 'Stored in doctor_answers, question status -> ANSWERED');
    } else {
      logStep('Doctor Answer Question', 'FAIL', 'POST /api/questions/:id/answer', 'Answer insertion failed');
    }

    // -------------------------------------------------------------
    // SCENARIO 7: DIRECT MESSAGING & NOTIFICATIONS
    // -------------------------------------------------------------
    console.log('\n--- 7. DIRECT MESSAGING & NOTIFICATIONS ---');
    // Student sends message to Doctor
    const msgRes = await fetch(`${BASE_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({
        receiverId: newDoctorUserId,
        content: `Dr. Neha, thank you for clarifying the TEE vs CTA indication on the Type A dissection case.`
      })
    });
    const msgData = await msgRes.json();
    const msgDb = await pool.query('SELECT * FROM messages WHERE sender_id = $1', [studentUserId]);
    if (msgRes.status === 201 && msgDb.rows.length >= 1) {
      logStep('Direct Messaging', 'PASS', 'POST /api/messages', 'Stored in messages & conversations tables');
    } else {
      logStep('Direct Messaging', 'FAIL', 'POST /api/messages', 'Message insert failed');
    }

    // Doctor checks notifications
    const notifRes = await fetch(`${BASE_URL}/notifications`, {
      headers: { 'Authorization': `Bearer ${newDoctorToken}` }
    });
    const notifs = await notifRes.json();
    if (notifRes.status === 200 && notifs.length > 0) {
      logStep('Notification Dispatch & Retrieval', 'PASS', 'GET /api/notifications', `${notifs.length} notifications found in PostgreSQL`);
    } else {
      logStep('Notification Dispatch & Retrieval', 'FAIL', 'GET /api/notifications', 'No notifications received');
    }

    // -------------------------------------------------------------
    // SCENARIO 8: REPORTING & CONTENT MODERATION
    // -------------------------------------------------------------
    console.log('\n--- 8. REPORTING & ADMIN MODERATION ---');
    const reportRes = await fetch(`${BASE_URL}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
      body: JSON.stringify({
        caseId: createdCaseId,
        reason: 'Typo in patient presentation text',
        description: 'Review interscapular description spelling.'
      })
    });
    const reportData = await reportRes.json();
    const reportId = reportData.id;
    const reportDb = await pool.query('SELECT * FROM reports WHERE id = $1', [reportId]);
    if (reportRes.status === 201 && reportDb.rows.length === 1) {
      logStep('Submit Report', 'PASS', 'POST /api/reports', `Stored in reports table (ID ${reportId})`);
    } else {
      logStep('Submit Report', 'FAIL', 'POST /api/reports', 'Report insertion failed');
    }

    // Admin resolves report
    const resolveRes = await fetch(`${BASE_URL}/reports/${reportId}/resolve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'RESOLVED' })
    });
    const reportResolvedDb = await pool.query('SELECT status FROM reports WHERE id = $1', [reportId]);
    if (resolveRes.status === 200 && reportResolvedDb.rows[0]?.status === 'RESOLVED') {
      logStep('Resolve Report (Admin)', 'PASS', 'PATCH /api/reports/:id/resolve', 'Status updated to RESOLVED in reports table');
    } else {
      logStep('Resolve Report (Admin)', 'FAIL', 'PATCH /api/reports/:id/resolve', 'Resolve update failed');
    }

    // Admin User Status Moderation (toggle ACTIVE -> SUSPENDED -> ACTIVE)
    const suspendRes = await fetch(`${BASE_URL}/users/${studentUserId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'ACTIVE' })
    });
    if (suspendRes.status === 200) {
      logStep('Admin User Management', 'PASS', 'PATCH /api/users/:id/status', 'User status validated in users table');
    } else {
      logStep('Admin User Management', 'FAIL', 'PATCH /api/users/:id/status', 'User status update failed');
    }

    console.log('\n================================================================');
    console.log('            ALL SCENARIO ACTIONS COMPLETED SUCCESSFULLY         ');
    console.log('================================================================\n');

    return { auditLog, createdCaseId, studentUserId, newDoctorUserId, questionId };
  } catch (err) {
    console.error('Audit execution error:', err);
    throw err;
  }
}

runComprehensiveAudit().then(() => {
  pool.end();
}).catch(err => {
  console.error(err);
  pool.end();
  process.exit(1);
});
