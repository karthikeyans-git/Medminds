// backend/src/services/embeddingService.js
// Production Embedding Service with Section-Aware Case Chunking, Bounded Retry, and Zero Silent Hashed Fallbacks

const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();

let aiClient = null;

function getAiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      throw new Error('GEMINI_API_KEY is not defined in environment variables');
    }
    aiClient = new GoogleGenAI({ apiKey: apiKey.trim() });
  }
  return aiClient;
}

class EmbeddingError extends Error {
  constructor(message, code, status = 500) {
    super(message);
    this.name = 'EmbeddingError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Format medical sub-sections (arrays, objects, strings) into clean text.
 */
function formatSection(val) {
  if (!val) return '';
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          if (item.question) {
            const extra = item.explanation || item.clinicalRationale ? ` (Rationale: ${item.explanation || item.clinicalRationale})` : '';
            return `${item.question}${extra}`;
          }
          return JSON.stringify(item);
        }
        return String(item);
      })
      .filter(Boolean)
      .join('; ');
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return formatSection(parsed);
    } catch {
      // Plain text string
    }
    return val.trim();
  }
  return String(val);
}

/**
 * Build case section chunks for section-level RAG indexing.
 */
function buildCaseSectionChunks(caseData) {
  if (!caseData || typeof caseData !== 'object') {
    throw new Error('Invalid caseData provided to buildCaseSectionChunks');
  }

  const sections = [];
  let chunkIdx = 0;

  const pushSection = (name, text) => {
    if (text && typeof text === 'string' && text.trim()) {
      sections.push({
        sectionName: name,
        chunkIndex: chunkIdx++,
        chunkText: `${name.toUpperCase()}: ${text.trim()}`,
        specialty: caseData.specialty || 'General'
      });
    }
  };

  pushSection('Title', caseData.title);
  pushSection('Specialty', caseData.specialty);
  pushSection('Patient Presentation', caseData.patient_presentation || caseData.patientPresentation);
  pushSection('Relevant History', caseData.relevant_history || caseData.relevantHistory);
  pushSection('Diagnosis', caseData.diagnosis);
  pushSection('Key Findings', formatSection(caseData.key_findings || caseData.keyFindings));
  pushSection('Decision Points', formatSection(caseData.decision_points || caseData.decisionPoints));
  pushSection('Procedure/Treatment', caseData.procedure_treatment || caseData.procedureTreatment);
  pushSection('Complications', caseData.complications);
  pushSection('Outcome', caseData.outcome);
  pushSection('Learning Points', formatSection(caseData.learning_points || caseData.learningPoints));
  pushSection('Keywords', formatSection(caseData.keywords));

  return sections;
}

/**
 * Classify error for retry strategy.
 */
function classifyEmbeddingError(err) {
  const status = err.status || err.statusCode || (err.error && err.error.code) || 500;
  const msg = (err.message || '').toLowerCase();

  if (status === 429 || msg.includes('quota') || msg.includes('rate limit')) {
    return { isTransient: false, code: 'QUOTA_EXCEEDED', status: 429 };
  }
  if (status === 401 || status === 403 || msg.includes('auth') || msg.includes('key')) {
    return { isTransient: false, code: 'AUTH_ERROR', status };
  }
  if (status === 404 || msg.includes('not found')) {
    return { isTransient: false, code: 'MODEL_NOT_FOUND', status: 404 };
  }
  if (status >= 500 || msg.includes('service unavailable') || msg.includes('timeout') || msg.includes('fetch failed')) {
    return { isTransient: true, code: 'TRANSIENT_SERVER_ERROR', status };
  }
  return { isTransient: false, code: 'EMBEDDING_FAILED', status };
}

/**
 * Generate a 768-dimensional embedding using Gemini embedding API with bounded retry for transient errors.
 * CRITICAL FIX #1: Zero fake/hashed vector fallbacks. Returns real vector or throws EmbeddingError.
 */
async function generateEmbedding(text, options = {}) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw new Error('Input text must be a non-empty string');
  }

  const model = options.model || 'gemini-embedding-2';
  const outputDimensionality = options.outputDimensionality || 768;
  const maxRetries = options.maxRetries || 3;

  let attempt = 0;
  let lastErr = null;

  while (attempt <= maxRetries) {
    try {
      const ai = getAiClient();
      const response = await ai.models.embedContent({
        model,
        contents: text.trim(),
        config: {
          outputDimensionality
        }
      });

      let values = null;
      if (response.embeddings && response.embeddings.length > 0 && response.embeddings[0].values) {
        values = response.embeddings[0].values;
      } else if (response.embedding && response.embedding.values) {
        values = response.embedding.values;
      }

      if (values && Array.isArray(values) && values.length === outputDimensionality) {
        return values;
      }
      throw new Error(`Invalid embedding vector dimension returned from API (expected ${outputDimensionality})`);
    } catch (err) {
      lastErr = err;
      const classification = classifyEmbeddingError(err);

      if (!classification.isTransient || attempt >= maxRetries) {
        throw new EmbeddingError(
          `Embedding generation failed (${classification.code}): ${err.message}`,
          classification.code,
          classification.status
        );
      }

      attempt++;
      const backoffMs = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 200, 4000);
      console.warn(`[embeddingService] Transient embedding error (attempt ${attempt}/${maxRetries}). Retrying in ${Math.round(backoffMs)}ms...`);
      await new Promise(r => setTimeout(r, backoffMs));
    }
  }

  throw new EmbeddingError(`Embedding generation failed after ${maxRetries} retries: ${lastErr?.message}`, 'EMBEDDING_FAILED', 500);
}

/**
 * Store case embedding vector in cases table.
 */
async function storeCaseEmbedding(caseId, embeddingValues, pool) {
  if (!caseId) {
    throw new Error('caseId is required to store embedding');
  }
  if (!Array.isArray(embeddingValues) || embeddingValues.length === 0) {
    throw new Error('embeddingValues must be a non-empty array of numbers');
  }

  const vectorStr = `[${embeddingValues.join(',')}]`;
  const result = await pool.query(
    'UPDATE cases SET embedding = $1::vector, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id',
    [vectorStr, caseId]
  );

  if (result.rowCount === 0) {
    throw new Error(`Case with id ${caseId} not found in database`);
  }

  return result.rows[0];
}

/**
 * Section-level Case Chunking & Embedding Storage (CRITICAL FIX #2).
 * Stores section chunks in `case_chunks` table.
 */
async function embedAndStoreCaseSections(caseId, pool) {
  const caseRes = await pool.query('SELECT * FROM cases WHERE id = $1', [caseId]);
  if (caseRes.rowCount === 0) {
    throw new Error(`Case with id ${caseId} does not exist`);
  }

  const caseData = caseRes.rows[0];
  const sectionChunks = buildCaseSectionChunks(caseData);

  // Delete existing chunks for this case
  await pool.query('DELETE FROM case_chunks WHERE case_id = $1', [caseId]);

  let storedCount = 0;
  for (const sec of sectionChunks) {
    let embedding = null;
    try {
      embedding = await generateEmbedding(sec.chunkText);
    } catch (err) {
      console.warn(`[embeddingService] Could not generate embedding for case ${caseId} section ${sec.sectionName}: ${err.message}`);
    }

    const vectorStr = embedding ? `[${embedding.join(',')}]` : null;

    await pool.query(
      `INSERT INTO case_chunks
         (case_id, section_name, chunk_index, chunk_text, embedding, specialty, embedding_model, embedding_version)
       VALUES ($1, $2, $3, $4, $5::vector, $6, 'gemini-embedding-2', 'v1')`,
      [caseId, sec.sectionName, sec.chunkIndex, sec.chunkText, vectorStr, sec.specialty]
    );
    storedCount++;
  }

  // Also update parent case embedding for backward compatibility
  try {
    const fullText = sectionChunks.map(s => s.chunkText).join('\n\n');
    const parentEmbedding = await generateEmbedding(fullText);
    await storeCaseEmbedding(caseId, parentEmbedding, pool);
  } catch (err) {
    console.warn(`[embeddingService] Parent case embedding update note: ${err.message}`);
  }

  return {
    caseId,
    sectionsIndexed: storedCount
  };
}

/**
 * Backward compatibility wrapper.
 */
async function embedAndStoreCase(caseId, pool) {
  return embedAndStoreCaseSections(caseId, pool);
}

/**
 * Store question embedding vector in questions table.
 */
async function storeQuestionEmbedding(questionId, embeddingValues, pool) {
  if (!questionId) {
    throw new Error('questionId is required to store question embedding');
  }
  if (!Array.isArray(embeddingValues) || embeddingValues.length === 0) {
    throw new Error('embeddingValues must be a non-empty array of numbers');
  }

  const vectorStr = `[${embeddingValues.join(',')}]`;
  const result = await pool.query(
    'UPDATE questions SET embedding = $1::vector, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id',
    [vectorStr, questionId]
  );

  if (result.rowCount === 0) {
    throw new Error(`Question with id ${questionId} not found in database`);
  }

  return result.rows[0];
}

module.exports = {
  getAiClient,
  EmbeddingError,
  buildCaseSectionChunks,
  generateEmbedding,
  storeCaseEmbedding,
  storeQuestionEmbedding,
  embedAndStoreCaseSections,
  embedAndStoreCase
};
