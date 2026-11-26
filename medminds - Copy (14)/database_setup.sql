-- =============================================================================
-- MediCase (MedMinds) - Complete Database Setup Script
-- Compatible with pgAdmin 4 / PostgreSQL 14, 15, 16, 17, 18+
-- =============================================================================
-- INSTRUCTIONS FOR PGADMIN:
-- 1. In pgAdmin, right-click "Databases" -> "Create" -> "Database..."
-- 2. Name the database: medicase_db  (or match your backend .env DB_NAME)
-- 3. Click Save.
-- 4. Right-click the new "medicase_db" -> Select "Query Tool".
-- 5. Paste this entire script into the Query Tool and click "Execute" (F5).
-- =============================================================================

-- Step 1: Enable pgvector extension or create fallback domain
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
        CREATE EXTENSION IF NOT EXISTS vector;
        RAISE NOTICE 'pgvector extension detected and enabled.';
    ELSIF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vector') THEN
        CREATE DOMAIN vector AS text;
        RAISE NOTICE 'pgvector not installed; created safe fallback domain "vector".';
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- Step 2: Core User & Authentication Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('STUDENT', 'DOCTOR', 'ADMIN')),
    profile_photo TEXT,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    roll_number VARCHAR(50) NOT NULL,
    college VARCHAR(255) NOT NULL,
    course VARCHAR(255),
    academic_year VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (roll_number, college)
);

CREATE TABLE IF NOT EXISTS doctor_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    license_id VARCHAR(100) NOT NULL UNIQUE,
    registration_authority VARCHAR(255),
    specialty VARCHAR(50) CHECK (specialty IN ('Neurology', 'Orthopedics', 'Cardiology')),
    phone VARCHAR(30),
    bio TEXT,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    verification_source VARCHAR(50) DEFAULT 'ADMIN_REVIEW',
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS doctor_registry (
    id SERIAL PRIMARY KEY,
    registration_number VARCHAR(100) NOT NULL UNIQUE,
    doctor_name VARCHAR(255) NOT NULL,
    medical_council VARCHAR(255),
    qualification VARCHAR(255),
    specialty VARCHAR(100),
    status VARCHAR(50) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_doctor_registry_reg_num ON doctor_registry(registration_number);

-- -----------------------------------------------------------------------------
-- Step 3: Clinical Cases, Keywords & Interactivity Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS cases (
    id SERIAL PRIMARY KEY,
    doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    specialty VARCHAR(50) NOT NULL,
    patient_presentation TEXT,
    relevant_history TEXT,
    diagnosis TEXT,
    key_findings TEXT,
    decision_points TEXT,
    procedure_treatment TEXT,
    complications TEXT,
    outcome TEXT,
    learning_points TEXT,
    status VARCHAR(30) NOT NULL CHECK (status IN ('DRAFT','AI_STRUCTURED','PENDING_DOCTOR_REVIEW','PUBLISHED','REJECTED','HIDDEN')),
    embedding vector,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_cases_doctor_id ON cases(doctor_id);

CREATE TABLE IF NOT EXISTS case_keywords (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    keyword VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_comments_case_id ON comments(case_id);

CREATE TABLE IF NOT EXISTS comment_replies (
    id SERIAL PRIMARY KEY,
    comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS questions (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    case_id INTEGER REFERENCES cases(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','ANSWERED','CLOSED')),
    embedding vector,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS doctor_answers (
    id SERIAL PRIMARY KEY,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    answer TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS saved_cases (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, case_id)
);

CREATE TABLE IF NOT EXISTS case_views (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------------------------------
-- Step 4: Messaging, Notifications & Reports
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    related_id INTEGER,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);

CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    case_id INTEGER REFERENCES cases(id) ON DELETE SET NULL,
    comment_id INTEGER REFERENCES comments(id) ON DELETE SET NULL,
    reason VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','RESOLVED','DISMISSED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- -----------------------------------------------------------------------------
-- Step 5: PDF RAG & Case Chunking Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS patients (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    patient_label VARCHAR(100) NOT NULL DEFAULT 'Patient',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_patients_case_id ON patients(case_id);

CREATE TABLE IF NOT EXISTS patient_reports (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name VARCHAR(500) NOT NULL,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    page_count INTEGER NOT NULL DEFAULT 0,
    total_chunks INTEGER NOT NULL DEFAULT 0,
    embedding_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_patient_reports_patient_id ON patient_reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_reports_case_id ON patient_reports(case_id);
CREATE INDEX IF NOT EXISTS idx_patient_reports_doctor_id ON patient_reports(doctor_id);

CREATE TABLE IF NOT EXISTS report_chunks (
    id SERIAL PRIMARY KEY,
    report_id INTEGER NOT NULL REFERENCES patient_reports(id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    page_number INTEGER,
    section_name VARCHAR(200),
    embedding vector,
    embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
    embedding_version VARCHAR(50) DEFAULT 'v1',
    indexed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_report_chunks_report_id ON report_chunks(report_id);
CREATE INDEX IF NOT EXISTS idx_report_chunks_fts ON report_chunks USING gin(fts_tokens);

CREATE TABLE IF NOT EXISTS case_chunks (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    section_name VARCHAR(100) NOT NULL,
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    embedding vector,
    specialty VARCHAR(100),
    embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
    embedding_version VARCHAR(50) DEFAULT 'v1',
    fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_case_chunks_case_id ON case_chunks(case_id);
CREATE INDEX IF NOT EXISTS idx_case_chunks_fts ON case_chunks USING gin(fts_tokens);

-- -----------------------------------------------------------------------------
-- Step 6: Student Community Posts, Comments & Notes
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS student_posts (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT,
    category VARCHAR(100) DEFAULT 'General',
    post_type VARCHAR(50) DEFAULT 'STUDY_NOTES',
    topic_tag VARCHAR(150) DEFAULT 'General',
    pdf_url TEXT,
    attachment_name VARCHAR(255),
    attachment_size VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_posts_student_id ON student_posts(student_id);
CREATE INDEX IF NOT EXISTS idx_student_posts_post_type ON student_posts(post_type);
CREATE INDEX IF NOT EXISTS idx_student_posts_category ON student_posts(category);

CREATE TABLE IF NOT EXISTS student_post_comments (
    id SERIAL PRIMARY KEY,
    post_id INTEGER NOT NULL REFERENCES student_posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_post_comments_post_id ON student_post_comments(post_id);

CREATE TABLE IF NOT EXISTS student_post_replies (
    id SERIAL PRIMARY KEY,
    comment_id INTEGER NOT NULL REFERENCES student_post_comments(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_post_replies_comment_id ON student_post_replies(comment_id);

-- -----------------------------------------------------------------------------
-- Step 7: Seed Initial Users & Demo Accounts
-- Passwords:
--   admin@medicase.edu       => admin
--   arun.kumar@aiims.edu     => doctor123
--   vikram.seth@fortis.org   => doctor123
--   priya.p@student.aiims.edu => student123
-- -----------------------------------------------------------------------------

INSERT INTO users (id, name, email, password_hash, role, status, profile_photo)
VALUES
  (1, 'Dr. Medical Admin', 'admin@medicase.edu', '$2b$10$XEDxJwPu/FfQ/h4XGdhfCOy9P.yfNvq4lilOLPoD/S1JsmCCs2uou', 'ADMIN', 'ACTIVE', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'),
  (2, 'Dr. Arun Kumar', 'arun.kumar@aiims.edu', '$2b$10$ZhE2mP1ifJg4ISljDZn1QeRGuwRN3K/QDuIHgM2bBib52vdlbjYpe', 'DOCTOR', 'ACTIVE', 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'),
  (3, 'Dr. Vikram Seth', 'vikram.seth@fortis.org', '$2b$10$ZhE2mP1ifJg4ISljDZn1QeRGuwRN3K/QDuIHgM2bBib52vdlbjYpe', 'DOCTOR', 'ACTIVE', 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=250&q=80'),
  (4, 'Priya Patel', 'priya.p@student.aiims.edu', '$2b$10$RTKYHzmqQ.ZHQLWa/iULiuzt./d4FQ/hgsqLvHqZ919NmXULzPeey', 'STUDENT', 'ACTIVE', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80')
ON CONFLICT (email) DO UPDATE
SET name = EXCLUDED.name,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    status = EXCLUDED.status;

-- Sync serial sequence for users
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- Doctor Profiles
INSERT INTO doctor_profiles (user_id, license_id, registration_authority, specialty, phone, bio, verification_status, verified_at, verification_source)
VALUES
  (2, 'MCI-IND-2018-88492', 'Medical Council of India (MCI)', 'Cardiology', '+91 98765 43210', 'Senior Interventional Cardiologist at AIIMS New Delhi with 12+ years clinical experience in acute coronary syndromes.', 'VERIFIED', NOW(), 'REGISTRY_DATASET'),
  (3, 'DMC-2015-44910', 'Delhi Medical Council (DMC)', 'Orthopedics', '+91 98111 22334', 'Consultant Orthopedic Surgeon specializing in complex trauma reconstruction.', 'VERIFIED', NOW(), 'ADMIN_REVIEW')
ON CONFLICT (license_id) DO UPDATE
SET verification_status = 'VERIFIED',
    user_id = EXCLUDED.user_id;

-- Student Profile
INSERT INTO student_profiles (user_id, roll_number, college, course, academic_year)
VALUES
  (4, 'AIIMS-MBBS-2023-042', 'All India Institute of Medical Sciences (AIIMS), New Delhi', 'MBBS', '3rd Year')
ON CONFLICT (roll_number, college) DO UPDATE
SET user_id = EXCLUDED.user_id;

-- -----------------------------------------------------------------------------
-- Step 8: Seed Doctor Registry (Official Medical Council Dataset)
-- -----------------------------------------------------------------------------

INSERT INTO doctor_registry (registration_number, doctor_name, medical_council, qualification, specialty, status)
VALUES
  ('MCI-IND-2018-88492', 'Dr. Arun Kumar', 'Medical Council of India (MCI)', 'MBBS, MD (Cardiology)', 'Cardiology', 'ACTIVE'),
  ('MCI-102030', 'Dr. Rajesh Sharma', 'Medical Council of India (MCI)', 'MBBS, DM (Neurology)', 'Neurology', 'ACTIVE'),
  ('DMC-2020-4512', 'Dr. Priya Nair', 'Delhi Medical Council (DMC)', 'MBBS, MS (Orthopedics)', 'Orthopedics', 'ACTIVE'),
  ('KMC-2019-9988', 'Dr. Ananya Roy', 'Karnataka Medical Council', 'MBBS, MD (General Medicine)', 'General Medicine', 'ACTIVE'),
  ('NMC-2021-3344', 'Dr. Vikram Patel', 'National Medical Commission (NMC)', 'MBBS, MD (Cardiology)', 'Cardiology', 'ACTIVE'),
  ('MMC-2017-5566', 'Dr. Meena Swaminathan', 'Maharashtra Medical Council', 'MBBS, DM (Neurology)', 'Neurology', 'ACTIVE'),
  ('TNMC-2022-7788', 'Dr. Suresh Menon', 'Tamil Nadu Medical Council', 'MBBS, MS (Orthopedics)', 'Orthopedics', 'ACTIVE'),
  ('MCI-IND-2020-11223', 'Dr. Kavitha Sundaram', 'Medical Council of India (MCI)', 'MBBS, MD (Dermatology)', 'Dermatology', 'ACTIVE'),
  ('DMC-2018-00991', 'Dr. Sanjay Gupta', 'Delhi Medical Council (DMC)', 'MBBS, MD (Cardiology)', 'Cardiology', 'INACTIVE')
ON CONFLICT (registration_number) DO UPDATE
SET doctor_name = EXCLUDED.doctor_name,
    specialty = EXCLUDED.specialty,
    status = EXCLUDED.status;

-- -----------------------------------------------------------------------------
-- Step 9: Seed Clinical Cases
-- -----------------------------------------------------------------------------

INSERT INTO cases (
  id, doctor_id, title, specialty, patient_presentation, relevant_history, diagnosis,
  key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, status, published_at
)
VALUES
(
  1,
  2,
  'Acute Inferior Wall STEMI with Right Ventricular Infarction',
  'Cardiology',
  'A 58-year-old male presents to the Emergency Department with severe, crushing substernal chest pressure of 2.5 hours duration, radiating to the epigastrium and right arm. He is diaphoretic, nauseous, and lightheaded. Vital signs: BP 84/52 mmHg, HR 54 bpm (sinus bradycardia), RR 20/min, SpO2 96% on room air. JVP is elevated at 8 cm above the sternal angle with positive Kussmaul''s sign. Lung auscultation reveals completely clear breath sounds bilaterally with no crackles or wheezes. Heart sounds are distant with no murmurs.',
  'History of hypertension (10 years, on Amlodipine 5mg daily) and 25 pack-year smoking history. No prior CAD, diabetes, or known drug allergies. ECG reveals 3mm ST-segment elevation in leads II, III, and aVF with reciprocal ST depression in leads I and aVL. Right-sided ECG (V4R) demonstrates 2mm ST-segment elevation.',
  'Acute Inferior Wall STEMI complicated by Hemodynamically Significant Right Ventricular Infarction (RVI).',
  '["Inferior STEMI (ST elevation in II, III, aVF) with reciprocal changes in I, aVL","Right ventricular involvement confirmed by ST elevation >1mm in lead V4R","Hemodynamic triad: Hypotension, elevated JVP (clear lungs), and bradycardia","RV preload dependency — profound sensitivity to preload-reducing agents"]',
  '[{"question":"The patient is hypotensive (BP 84/52) and complaining of 8/10 chest pain. Which immediate pharmacologic intervention is CONTRAINDICATED?","explanation":"Nitrates, morphine, and diuretics are strictly contraindicated in Right Ventricular Infarction. The ischemic right ventricle is preload-dependent to maintain forward flow. Nitrates cause venodilation and reduce preload, which precipitates catastrophic, refractory hypotension and cardiogenic shock. Immediate management requires volume resuscitation with IV fluids to restore RV filling pressure."}]',
  'Emergency primary percutaneous coronary intervention (PPCI) performed via right radial approach. Coronary angiogram showed acute 100% thrombotic occlusion of the proximal Right Coronary Artery (RCA) prior to the right ventricular marginal branches. Thrombus aspiration performed followed by deployment of a 3.5 x 24 mm drug-eluting stent (DES) with TIMI 3 flow restored. Patient received 1000 mL IV normal saline bolus in the cath lab with rapid blood pressure recovery to 118/74 mmHg.',
  'Transient 2:1 second-degree AV block during catheter engagement of RCA, resolved spontaneously following reperfusion without requiring temporary pacing. No ventricular arrhythmias or mechanical complications.',
  'Patient stabilized rapidly following RCA revascularization and volume loading. In-hospital course was uneventful; discharged on Day 4 on dual antiplatelet therapy (DAPT), high-intensity statin, and ACE inhibitor. Follow-up echocardiogram at 6 weeks showed recovered RV systolic function (TAPSE 18 mm) and normal LV ejection fraction (54%).',
  '["Always obtain right-sided ECG leads (specifically V4R) in all patients presenting with inferior wall STEMI.","Recognize the classic clinical triad of RV infarction: Hypotension + Elevated JVP + Clear lung fields.","Preload is vital: Avoid nitrates, diuretics, and opiates in RV infarction; resuscitate with rapid IV crystalloid boluses.","Prompt primary PCI of proximal RCA restores RV perfusion and significantly reduces in-hospital mortality."]',
  'PUBLISHED',
  NOW()
),
(
  2,
  3,
  'Open Gustilo-Anderson Grade IIIB Tibia-Fibula Diaphyseal Fracture Managed with Staged Reconstruction',
  'Orthopedics',
  'A 29-year-old male motorcyclist presented following a road traffic accident with severe left leg pain, deformity, and a 7cm anterior tibial wound with bone exposure and soil contamination.',
  'Previously healthy, non-smoker.',
  'Open Left Tibial Shaft Fracture (Gustilo-Anderson Grade IIIB)',
  '["X-Ray: Comminuted mid-shaft tibia and fibula fracture with displacement.","Distal pulses intact (5/5). Peroneal nerve sensation preserved.","7cm open wound over anterior tibia with periosteal stripping."]',
  '[{"id":"dec_2","question":"What is the critical emergency room priority for an open Gustilo-Anderson IIIB fracture?","options":["Immediate broad-spectrum IV antibiotics, tetanus toxoid, sterile dressing, and splinting.","Apply definitive internal plate fixation in the ER immediately.","Apply tight compressive elastic bandage without wound irrigation.","Primary skin closure with tight sutures in the ER."],"correctOptionIndex":0,"explanation":"Immediate broad-spectrum IV antibiotics within 3 hours significantly decrease deep infection rates. Tetanus prophylaxis, superficial debridement, sterile dressing, and rigid splinting are mandatory initial steps."}]',
  'Emergency operative debridement within 6 hours. Delta-frame External Fixator. Stage 2 (Day 5): Gastrocnemius muscle flap + reamed intramedullary tibial nailing (IMN).',
  'No pin-tract infection or compartment syndrome.',
  'Full clinical and radiographic union achieved at 22 weeks. Patient ambulating full weight-bearing.',
  '["Open fracture antibiotic administration target is <1 hour from arrival.","Gustilo Grade IIIB fractures require staged orthoplastic co-management for early soft tissue coverage.","Never perform primary wound closure over contaminated high-energy open fractures."]',
  'PUBLISHED',
  NOW()
)
ON CONFLICT (id) DO UPDATE
SET title = EXCLUDED.title,
    specialty = EXCLUDED.specialty,
    doctor_id = EXCLUDED.doctor_id,
    patient_presentation = EXCLUDED.patient_presentation,
    relevant_history = EXCLUDED.relevant_history,
    diagnosis = EXCLUDED.diagnosis,
    key_findings = EXCLUDED.key_findings,
    decision_points = EXCLUDED.decision_points,
    procedure_treatment = EXCLUDED.procedure_treatment,
    complications = EXCLUDED.complications,
    outcome = EXCLUDED.outcome,
    learning_points = EXCLUDED.learning_points,
    status = 'PUBLISHED';

SELECT setval('cases_id_seq', (SELECT MAX(id) FROM cases));

-- Keywords
INSERT INTO case_keywords (case_id, keyword)
VALUES
  (1, 'STEMI'),
  (1, 'Cardiology'),
  (1, 'Right Ventricular Infarction'),
  (1, 'PCI'),
  (2, 'Orthopedics'),
  (2, 'Fracture'),
  (2, 'External Fixator');

-- -----------------------------------------------------------------------------
-- Step 10: Seed Interactivity (Saved Cases, Comments, Replies, Notifications, Messages)
-- -----------------------------------------------------------------------------

-- Priya saves Case 1
INSERT INTO saved_cases (user_id, case_id)
VALUES (4, 1)
ON CONFLICT (user_id, case_id) DO NOTHING;

-- Comments
INSERT INTO comments (id, case_id, user_id, content)
VALUES
  (1, 1, 4, 'Thank you Dr. Arun for this exceptional case! I was confused why nitrates were withheld despite severe chest pain, but the RV preload dependency explanation makes it so clear.')
ON CONFLICT (id) DO NOTHING;

-- Comment Replies
INSERT INTO comment_replies (id, comment_id, user_id, content)
VALUES
  (1, 1, 2, 'Glad it helped Priya! In clinical exams, remember: Hypotension + Inferior STEMI + Clear Lungs = Think RV Infarction & IV Saline!')
ON CONFLICT (id) DO NOTHING;

SELECT setval('comments_id_seq', (SELECT MAX(id) FROM comments));
SELECT setval('comment_replies_id_seq', (SELECT MAX(id) FROM comment_replies));

-- Notifications
INSERT INTO notifications (user_id, type, title, message, related_id)
VALUES
  (2, 'VERIFICATION_RESULT', 'Medical Council Verification', 'Congratulations! Your Medical Registration Credentials have been verified. You are authorized to publish clinical cases.', 2);

-- Direct Conversations & Messages
INSERT INTO conversations (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
SELECT setval('conversations_id_seq', (SELECT MAX(id) FROM conversations));

INSERT INTO conversation_participants (conversation_id, user_id)
VALUES (1, 4), (1, 2)
ON CONFLICT (conversation_id, user_id) DO NOTHING;

INSERT INTO messages (id, conversation_id, sender_id, content)
VALUES
  (1, 1, 4, 'Respected Dr. Arun, I read your inferior STEMI case report and found it extremely illuminating for our cardiology rotation.')
ON CONFLICT (id) DO NOTHING;

SELECT setval('messages_id_seq', (SELECT MAX(id) FROM messages));

-- -----------------------------------------------------------------------------
-- Step 11: Seed Student Posts & Community Notes
-- -----------------------------------------------------------------------------

INSERT INTO student_posts (id, student_id, title, content, category, post_type, topic_tag)
VALUES
  (1, 4, 'High-Yield Cardiology Review: STEMI vs NSTEMI Biomarkers', 'Key ECG differences and cardiac enzyme timeline (Troponin I vs CK-MB) for third-year medical board examinations.', 'Cardiology', 'STUDY_NOTES', 'High-Yield')
ON CONFLICT (id) DO NOTHING;

SELECT setval('student_posts_id_seq', (SELECT MAX(id) FROM student_posts));

-- =============================================================================
-- Verification Output
-- =============================================================================
SELECT 'Database setup complete!' AS message, count(*) AS total_tables
FROM information_schema.tables
WHERE table_schema = 'public';
