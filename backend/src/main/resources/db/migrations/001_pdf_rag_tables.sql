-- Migration: Create patients, patient_reports, and report_chunks tables for PDF RAG
-- Run from: d:\medminds\backend

-- 1. patients table: represents anonymized patient identities attached to a case
CREATE TABLE IF NOT EXISTS patients (
  id SERIAL PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  patient_label VARCHAR(100) NOT NULL DEFAULT 'Patient',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_patients_case_id ON patients(case_id);

-- 2. patient_reports table: one PDF report per upload by the doctor for a patient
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_patient_reports_patient_id ON patient_reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_reports_case_id ON patient_reports(case_id);
CREATE INDEX IF NOT EXISTS idx_patient_reports_doctor_id ON patient_reports(doctor_id);

-- 3. report_chunks table: individual text chunks with 768-dim embeddings
CREATE TABLE IF NOT EXISTS report_chunks (
  id SERIAL PRIMARY KEY,
  report_id INTEGER NOT NULL REFERENCES patient_reports(id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  page_number INTEGER,
  section_name VARCHAR(200),
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_report_chunks_report_id ON report_chunks(report_id);
CREATE INDEX IF NOT EXISTS idx_report_chunks_patient_id ON report_chunks(patient_id);
CREATE INDEX IF NOT EXISTS idx_report_chunks_case_id ON report_chunks(case_id);
CREATE INDEX IF NOT EXISTS idx_report_chunks_embedding ON report_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 10);
