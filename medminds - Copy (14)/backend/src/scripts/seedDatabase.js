// backend/src/scripts/seedDatabase.js
require('dotenv').config();
const pool = require('../config/db');
const bcrypt = require('bcrypt');

async function seedDatabase() {
  console.log('Seeding PostgreSQL database with persistent demo data...');

  const hashAdmin = await bcrypt.hash('admin', 10);
  const hashDoc = await bcrypt.hash('doctor123', 10);
  const hashStud = await bcrypt.hash('student123', 10);

  // 1. Admin user
  let adminRes = await pool.query('SELECT id FROM users WHERE email = $1', ['admin@medicase.edu']);
  let adminId;
  if (!adminRes.rows.length) {
    const res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, profile_photo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        'Dr. Medical Admin',
        'admin@medicase.edu',
        hashAdmin,
        'ADMIN',
        'ACTIVE',
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'
      ]
    );
    adminId = res.rows[0].id;
  } else {
    adminId = adminRes.rows[0].id;
    await pool.query('UPDATE users SET password_hash = $1, status = $2, role = $3 WHERE id = $4', [
      hashAdmin,
      'ACTIVE',
      'ADMIN',
      adminId
    ]);
  }

  // 2. Doctor Arun Kumar (Cardiology)
  let docRes = await pool.query('SELECT id FROM users WHERE email = $1', ['arun.kumar@aiims.edu']);
  let arunId;
  if (!docRes.rows.length) {
    const res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, profile_photo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        'Dr. Arun Kumar',
        'arun.kumar@aiims.edu',
        hashDoc,
        'DOCTOR',
        'ACTIVE',
        'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'
      ]
    );
    arunId = res.rows[0].id;
  } else {
    arunId = docRes.rows[0].id;
    await pool.query('UPDATE users SET password_hash = $1, status = $2, role = $3 WHERE id = $4', [
      hashDoc,
      'ACTIVE',
      'DOCTOR',
      arunId
    ]);
  }

  // 3. Doctor Vikram Seth (Orthopedics)
  let vikramRes = await pool.query('SELECT id FROM users WHERE email = $1', ['vikram.seth@fortis.org']);
  let vikramId;
  if (!vikramRes.rows.length) {
    const res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, profile_photo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        'Dr. Vikram Seth',
        'vikram.seth@fortis.org',
        hashDoc,
        'DOCTOR',
        'ACTIVE',
        'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=250&q=80'
      ]
    );
    vikramId = res.rows[0].id;
  } else {
    vikramId = vikramRes.rows[0].id;
    await pool.query('UPDATE users SET password_hash = $1, status = $2, role = $3 WHERE id = $4', [
      hashDoc,
      'ACTIVE',
      'DOCTOR',
      vikramId
    ]);
  }

  // 4. Student Priya Patel
  let priyaRes = await pool.query('SELECT id FROM users WHERE email = $1', ['priya.p@student.aiims.edu']);
  let priyaId;
  if (!priyaRes.rows.length) {
    const res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status, profile_photo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        'Priya Patel',
        'priya.p@student.aiims.edu',
        hashStud,
        'STUDENT',
        'ACTIVE',
        'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80'
      ]
    );
    priyaId = res.rows[0].id;
  } else {
    priyaId = priyaRes.rows[0].id;
    await pool.query('UPDATE users SET password_hash = $1, status = $2, role = $3 WHERE id = $4', [
      hashStud,
      'ACTIVE',
      'STUDENT',
      priyaId
    ]);
  }

  // 5. Doctor Profiles
  await pool.query(
    `INSERT INTO doctor_profiles (user_id, license_id, registration_authority, specialty, phone, bio, verification_status, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'VERIFIED', NOW())
     ON CONFLICT (license_id) DO UPDATE SET verification_status = 'VERIFIED', user_id = $1`,
    [
      arunId,
      'MCI-IND-2018-88492',
      'Medical Council of India (MCI)',
      'Cardiology',
      '+91 98765 43210',
      'Senior Interventional Cardiologist at AIIMS New Delhi with 12+ years clinical experience in acute coronary syndromes.'
    ]
  );

  await pool.query(
    `INSERT INTO doctor_profiles (user_id, license_id, registration_authority, specialty, phone, bio, verification_status, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'VERIFIED', NOW())
     ON CONFLICT (license_id) DO UPDATE SET verification_status = 'VERIFIED', user_id = $1`,
    [
      vikramId,
      'DMC-2015-44910',
      'Delhi Medical Council (DMC)',
      'Orthopedics',
      '+91 98111 22334',
      'Consultant Orthopedic Surgeon specializing in complex trauma reconstruction.'
    ]
  );

  // 6. Student Profile
  await pool.query(
    `INSERT INTO student_profiles (user_id, roll_number, college, course, academic_year)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (roll_number, college) DO UPDATE SET user_id = $1`,
    [
      priyaId,
      'AIIMS-MBBS-2023-042',
      'All India Institute of Medical Sciences (AIIMS), New Delhi',
      'MBBS',
      '3rd Year'
    ]
  );

  // 7. Ensure Cardiology Case is owned by Dr. Arun Kumar
  const cardioCaseCheck = await pool.query('SELECT id FROM cases WHERE specialty = $1', ['Cardiology']);
  let arunCaseId;
  if (!cardioCaseCheck.rows.length) {
    const cardioRes = await pool.query(
      `INSERT INTO cases (doctor_id, title, specialty, patient_presentation, relevant_history, diagnosis, key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PUBLISHED', NOW()) RETURNING id`,
      [
        arunId,
        'Acute Inferior Wall STEMI with Right Ventricular Infarction',
        'Cardiology',
        'A 58-year-old male presents to the Emergency Department with severe, crushing substernal chest pressure of 2.5 hours duration, radiating to the epigastrium and right arm. He is diaphoretic, nauseous, and lightheaded. Vital signs: BP 84/52 mmHg, HR 54 bpm (sinus bradycardia), RR 20/min, SpO2 96% on room air. JVP is elevated at 8 cm above the sternal angle with positive Kussmaul\'s sign. Lung auscultation reveals completely clear breath sounds bilaterally with no crackles or wheezes. Heart sounds are distant with no murmurs.',
        'History of hypertension (10 years, on Amlodipine 5mg daily) and 25 pack-year smoking history. No prior CAD, diabetes, or known drug allergies. ECG reveals 3mm ST-segment elevation in leads II, III, and aVF with reciprocal ST depression in leads I and aVL. Right-sided ECG (V4R) demonstrates 2mm ST-segment elevation.',
        'Acute Inferior Wall STEMI complicated by Hemodynamically Significant Right Ventricular Infarction (RVI).',
        JSON.stringify([
          'Inferior STEMI (ST elevation in II, III, aVF) with reciprocal changes in I, aVL',
          'Right ventricular involvement confirmed by ST elevation >1mm in lead V4R',
          'Hemodynamic triad: Hypotension, elevated JVP (clear lungs), and bradycardia',
          'RV preload dependency — profound sensitivity to preload-reducing agents'
        ]),
        JSON.stringify([
          {
            question: 'The patient is hypotensive (BP 84/52) and complaining of 8/10 chest pain. Which immediate pharmacologic intervention is CONTRAINDICATED?',
            explanation: 'Nitrates, morphine, and diuretics are strictly contraindicated in Right Ventricular Infarction. The ischemic right ventricle is preload-dependent to maintain forward flow. Nitrates cause venodilation and reduce preload, which precipitates catastrophic, refractory hypotension and cardiogenic shock. Immediate management requires volume resuscitation with IV fluids to restore RV filling pressure.'
          }
        ]),
        'Emergency primary percutaneous coronary intervention (PPCI) performed via right radial approach. Coronary angiogram showed acute 100% thrombotic occlusion of the proximal Right Coronary Artery (RCA) prior to the right ventricular marginal branches. Thrombus aspiration performed followed by deployment of a 3.5 x 24 mm drug-eluting stent (DES) with TIMI 3 flow restored. Patient received 1000 mL IV normal saline bolus in the cath lab with rapid blood pressure recovery to 118/74 mmHg.',
        'Transient 2:1 second-degree AV block during catheter engagement of RCA, resolved spontaneously following reperfusion without requiring temporary pacing. No ventricular arrhythmias or mechanical complications.',
        'Patient stabilized rapidly following RCA revascularization and volume loading. In-hospital course was uneventful; discharged on Day 4 on dual antiplatelet therapy (DAPT), high-intensity statin, and ACE inhibitor. Follow-up echocardiogram at 6 weeks showed recovered RV systolic function (TAPSE 18 mm) and normal LV ejection fraction (54%).',
        JSON.stringify([
          'Always obtain right-sided ECG leads (specifically V4R) in all patients presenting with inferior wall STEMI.',
          'Recognize the classic clinical triad of RV infarction: Hypotension + Elevated JVP + Clear lung fields.',
          'Preload is vital: Avoid nitrates, diuretics, and opiates in RV infarction; resuscitate with rapid IV crystalloid boluses.',
          'Prompt primary PCI of proximal RCA restores RV perfusion and significantly reduces in-hospital mortality.'
        ])
      ]
    );
    arunCaseId = cardioRes.rows[0].id;
  } else {
    arunCaseId = cardioCaseCheck.rows[0].id;
    await pool.query(`UPDATE cases SET doctor_id = $1, status = 'PUBLISHED' WHERE id = $2`, [arunId, arunCaseId]);
  }

  // 8. Add Ortho Case for Dr. Vikram if not present
  const orthoCaseCheck = await pool.query('SELECT id FROM cases WHERE specialty = $1', ['Orthopedics']);
  let orthoCaseId;
  if (!orthoCaseCheck.rows.length) {
    const orthoRes = await pool.query(
      `INSERT INTO cases (doctor_id, title, specialty, patient_presentation, relevant_history, diagnosis, key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PUBLISHED', NOW()) RETURNING id`,
      [
        vikramId,
        'Open Gustilo-Anderson Grade IIIB Tibia-Fibula Diaphyseal Fracture Managed with Staged Reconstruction',
        'Orthopedics',
        'A 29-year-old male motorcyclist presented following a road traffic accident with severe left leg pain, deformity, and a 7cm anterior tibial wound with bone exposure and soil contamination.',
        'Previously healthy, non-smoker.',
        'Open Left Tibial Shaft Fracture (Gustilo-Anderson Grade IIIB)',
        JSON.stringify([
          'X-Ray: Comminuted mid-shaft tibia and fibula fracture with displacement.',
          'Distal pulses intact (5/5). Peroneal nerve sensation preserved.',
          '7cm open wound over anterior tibia with periosteal stripping.'
        ]),
        JSON.stringify([
          {
            id: 'dec_2',
            question: 'What is the critical emergency room priority for an open Gustilo-Anderson IIIB fracture?',
            options: [
              'Immediate broad-spectrum IV antibiotics, tetanus toxoid, sterile dressing, and splinting.',
              'Apply definitive internal plate fixation in the ER immediately.',
              'Apply tight compressive elastic bandage without wound irrigation.',
              'Primary skin closure with tight sutures in the ER.'
            ],
            correctOptionIndex: 0,
            explanation: 'Immediate broad-spectrum IV antibiotics within 3 hours significantly decrease deep infection rates. Tetanus prophylaxis, superficial debridement, sterile dressing, and rigid splinting are mandatory initial steps.'
          }
        ]),
        'Emergency operative debridement within 6 hours. Delta-frame External Fixator. Stage 2 (Day 5): Gastrocnemius muscle flap + reamed intramedullary tibial nailing (IMN).',
        'No pin-tract infection or compartment syndrome.',
        'Full clinical and radiographic union achieved at 22 weeks. Patient ambulating full weight-bearing.',
        JSON.stringify([
          'Open fracture antibiotic administration target is <1 hour from arrival.',
          'Gustilo Grade IIIB fractures require staged orthoplastic co-management for early soft tissue coverage.',
          'Never perform primary wound closure over contaminated high-energy open fractures.'
        ])
      ]
    );
    orthoCaseId = orthoRes.rows[0].id;
  } else {
    orthoCaseId = orthoCaseCheck.rows[0].id;
  }

  // 9. Saved cases: Priya saves Dr. Arun's Case
  await pool.query(
    `INSERT INTO saved_cases (user_id, case_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, case_id) DO NOTHING`,
    [priyaId, arunCaseId]
  );

  // 10. Comments & Replies
  const commentCheck = await pool.query('SELECT id FROM comments WHERE case_id = $1 AND user_id = $2', [arunCaseId, priyaId]);
  let commentId;
  if (!commentCheck.rows.length) {
    const cRes = await pool.query(
      `INSERT INTO comments (case_id, user_id, content)
       VALUES ($1, $2, $3) RETURNING id`,
      [
        arunCaseId,
        priyaId,
        'Thank you Dr. Arun for this exceptional case! I was confused why nitrates were withheld despite severe chest pain, but the RV preload dependency explanation makes it so clear.'
      ]
    );
    commentId = cRes.rows[0].id;

    // Doctor Arun replies
    await pool.query(
      `INSERT INTO comment_replies (comment_id, user_id, content)
       VALUES ($1, $2, $3)`,
      [
        commentId,
        arunId,
        'Glad it helped Priya! In clinical exams, remember: Hypotension + Inferior STEMI + Clear Lungs = Think RV Infarction & IV Saline!'
      ]
    );
  }

  // 11. Notifications
  const notifCheck = await pool.query('SELECT id FROM notifications WHERE user_id = $1', [arunId]);
  if (!notifCheck.rows.length) {
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, message, related_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        arunId,
        'VERIFICATION_RESULT',
        'Admin Verification Result',
        'Congratulations! Your Medical Registration Credentials have been verified by Admin. You are now authorized to publish clinical cases.',
        arunId
      ]
    );
  }

  // 12. Conversation & Message between Priya & Arun
  const convCheck = await pool.query(
    `SELECT c.id FROM conversations c
     JOIN conversation_participants p1 ON c.id = p1.conversation_id AND p1.user_id = $1
     JOIN conversation_participants p2 ON c.id = p2.conversation_id AND p2.user_id = $2`,
    [priyaId, arunId]
  );
  let convId;
  if (!convCheck.rows.length) {
    const cRes = await pool.query('INSERT INTO conversations DEFAULT VALUES RETURNING id');
    convId = cRes.rows[0].id;
    await pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [
      convId,
      priyaId,
      arunId
    ]);
    await pool.query(
      `INSERT INTO messages (conversation_id, sender_id, content)
       VALUES ($1, $2, $3)`,
      [
        convId,
        priyaId,
        'Respected Dr. Arun, I read your inferior STEMI case report and found it extremely illuminating for our cardiology rotation.'
      ]
    );
  }

  console.log('Database seeding successfully finished!');
  console.log({
    adminId,
    arunId,
    vikramId,
    priyaId,
    orthoCaseId
  });
}

seedDatabase()
  .then(() => pool.end())
  .catch((err) => {
    console.error('Seed database error:', err);
    pool.end();
    process.exit(1);
  });
