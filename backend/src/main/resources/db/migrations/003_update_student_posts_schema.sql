-- Migration 003: Update student_posts schema with post_type, topic_tag, pdf_url, attachment_name, attachment_size

ALTER TABLE student_posts
ADD COLUMN IF NOT EXISTS post_type VARCHAR(50) DEFAULT 'STUDY_NOTES',
ADD COLUMN IF NOT EXISTS topic_tag VARCHAR(150) DEFAULT 'General',
ADD COLUMN IF NOT EXISTS pdf_url TEXT,
ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS attachment_size VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_student_posts_post_type ON student_posts(post_type);
CREATE INDEX IF NOT EXISTS idx_student_posts_category ON student_posts(category);
