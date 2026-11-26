-- Migration 005: Create doctor_registry table & update doctor_profiles schema

CREATE TABLE IF NOT EXISTS doctor_registry (
    id SERIAL PRIMARY KEY,
    registration_number VARCHAR(100) NOT NULL UNIQUE,
    doctor_name VARCHAR(255) NOT NULL,
    medical_council VARCHAR(255),
    qualification VARCHAR(255),
    specialty VARCHAR(100),
    status VARCHAR(50) DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_doctor_registry_reg_num ON doctor_registry(registration_number);

-- Add verification_source column to doctor_profiles if missing
ALTER TABLE doctor_profiles
ADD COLUMN IF NOT EXISTS verification_source VARCHAR(50) DEFAULT 'ADMIN_REVIEW';
