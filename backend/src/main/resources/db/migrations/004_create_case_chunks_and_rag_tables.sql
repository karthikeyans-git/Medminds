-- Migration 004: Create case_chunks table, full-text search indexes, embedding versioning

-- 1. Create case_chunks table for section-level RAG
CREATE TABLE IF NOT EXISTS case_chunks (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    section_name VARCHAR(100) NOT NULL,
    chunk_index INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    embedding vector(768),
    specialty VARCHAR(100),
    embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
    embedding_version VARCHAR(50) DEFAULT 'v1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Add embedding metadata columns to report_chunks if missing
ALTER TABLE report_chunks
ADD COLUMN IF NOT EXISTS embedding_model VARCHAR(100) DEFAULT 'gemini-embedding-2',
ADD COLUMN IF NOT EXISTS embedding_version VARCHAR(50) DEFAULT 'v1',
ADD COLUMN IF NOT EXISTS indexed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 3. Add full-text search tsvector columns / indexes for hybrid retrieval
ALTER TABLE report_chunks
ADD COLUMN IF NOT EXISTS fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED;

ALTER TABLE case_chunks
ADD COLUMN IF NOT EXISTS fts_tokens tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(chunk_text, ''))) STORED;

-- 4. Create Indexes
CREATE INDEX IF NOT EXISTS idx_case_chunks_case_id ON case_chunks(case_id);
CREATE INDEX IF NOT EXISTS idx_case_chunks_section ON case_chunks(section_name);
CREATE INDEX IF NOT EXISTS idx_case_chunks_specialty ON case_chunks(specialty);
CREATE INDEX IF NOT EXISTS idx_case_chunks_fts ON case_chunks USING gin(fts_tokens);
CREATE INDEX IF NOT EXISTS idx_report_chunks_fts ON report_chunks USING gin(fts_tokens);

-- 5. pgvector indexes (HNW/IVFFLAT fallback safety)
CREATE INDEX IF NOT EXISTS idx_case_chunks_embedding ON case_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 10);
CREATE INDEX IF NOT EXISTS idx_report_chunks_embedding ON report_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 10);
