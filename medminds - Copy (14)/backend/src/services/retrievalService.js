const pool = require('../config/db');

/**
 * Extract numbers and medical measurement units from query text for precision matching.
 */
function extractNumbersAndUnits(text) {
  if (!text) return [];
  const regex = /(\d+(?:\.\d+)?(?:\/\d+)?)\s*([a-zA-Z%]+)?/g;
  const matches = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.push({
      full: match[0].trim().toLowerCase(),
      value: match[1],
      unit: match[2] ? match[2].toLowerCase() : null
    });
  }
  return matches;
}

/**
 * Rerank candidate chunks using multi-signal hybrid scoring.
 * Signals:
 * - Vector cosine similarity (0.0 to 1.0)
 * - FTS lexical rank score
 * - Exact numerical value / unit presence boost (+0.15)
 * - Intent-aligned section match boost (+0.10)
 */
function rerankChunks(chunks, queryText, intent = 'general') {
  if (!Array.isArray(chunks) || chunks.length === 0) return [];

  const queryNums = extractNumbersAndUnits(queryText);

  const scored = chunks.map(chunk => {
    const textLower = (chunk.chunk_text || '').toLowerCase();
    const secLower = (chunk.section_name || '').toLowerCase();

    // Vector Similarity (1.0 - distance)
    const distance = parseFloat(chunk.vector_distance || chunk.distance || 0.5);
    const vectorSim = Math.max(0, Math.min(1, 1 - distance));

    // Lexical Rank (FTS)
    const ftsRank = parseFloat(chunk.fts_rank || 0);

    // Baseline hybrid score (65% Vector, 35% Lexical)
    let score = (0.65 * vectorSim) + (0.35 * Math.min(1, ftsRank * 2));

    // Numerical precision boost
    let numMatched = false;
    for (const qn of queryNums) {
      if (textLower.includes(qn.value)) {
        numMatched = true;
        break;
      }
    }
    if (numMatched) {
      score += 0.15;
    }

    // Intent section alignment boost
    if (intent === 'diagnosis' && (secLower.includes('diagnosis') || secLower.includes('impression'))) {
      score += 0.10;
    } else if (intent === 'laboratory' && (secLower.includes('lab') || secLower.includes('investigation') || secLower.includes('blood'))) {
      score += 0.10;
    } else if (intent === 'imaging' && (secLower.includes('ct') || secLower.includes('x-ray') || secLower.includes('ultrasound') || secLower.includes('imaging'))) {
      score += 0.10;
    } else if (intent === 'medication' && (secLower.includes('treatment') || secLower.includes('medication') || secLower.includes('rx'))) {
      score += 0.10;
    }

    return {
      ...chunk,
      distance: distance,
      vectorSim: parseFloat(vectorSim.toFixed(4)),
      ftsRank: parseFloat(ftsRank.toFixed(4)),
      rerankScore: parseFloat(score.toFixed(4))
    };
  });

  // Sort by rerank score descending
  return scored.sort((a, b) => b.rerankScore - a.rerankScore);
}

/**
 * Hybrid search across report_chunks using vector similarity + PostgreSQL FTS lexical search.
 * Enforces patient/report isolation strictly.
 */
async function searchReportChunksHybrid({
  queryEmbedding,
  queryText = '',
  reportId = null,
  patientId,
  isHistorical = false,
  intent = 'general',
  limit = 10
}) {
  if (!patientId) {
    throw new Error('patientId is required for patient-isolated report chunk retrieval');
  }

  const vectorStr = Array.isArray(queryEmbedding) && queryEmbedding.length > 0
    ? `[${queryEmbedding.join(',')}]`
    : null;

  // Build SQL params & WHERE clauses
  const params = [patientId];
  const whereClauses = ['rc.patient_id = $1'];

  if (isHistorical) {
    if (reportId) {
      params.push(parseInt(reportId, 10));
      whereClauses.push(`rc.report_id != $${params.length}`);
    }
  } else if (reportId) {
    params.push(parseInt(reportId, 10));
    whereClauses.push(`rc.report_id = $${params.length}`);
  }

  let vectorSelect = '0.5 AS vector_distance';
  let vectorOrderBy = '';
  if (vectorStr) {
    params.push(vectorStr);
    const vecIdx = params.length;
    vectorSelect = `(rc.embedding <=> $${vecIdx}::vector) AS vector_distance`;
    vectorOrderBy = `rc.embedding <=> $${vecIdx}::vector ASC,`;
  }

  let ftsSelect = '0.0 AS fts_rank';
  const cleanQuery = queryText.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();

  if (cleanQuery) {
    params.push(cleanQuery);
    const ftsIdx = params.length;
    ftsSelect = `ts_rank_cd(rc.fts_tokens, websearch_to_tsquery('english', $${ftsIdx})) AS fts_rank`;
  }

  params.push(limit * 2); // Fetch 2x limit for Stage 2 reranking
  const limitIdx = params.length;

  const query = `
    SELECT
      rc.id,
      rc.chunk_text,
      rc.page_number,
      rc.section_name,
      rc.chunk_index,
      rc.report_id,
      pr.file_name AS report_file_name,
      pr.created_at AS report_date,
      ${vectorSelect},
      ${ftsSelect}
    FROM report_chunks rc
    JOIN patient_reports pr ON pr.id = rc.report_id
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY ${vectorOrderBy} rc.page_number ASC, rc.chunk_index ASC
    LIMIT $${limitIdx};
  `;

  const result = await pool.query(query, params);
  const reranked = rerankChunks(result.rows, queryText, intent);

  // Return top N results after reranking
  return reranked.slice(0, limit);
}

/**
 * Hybrid search across case_chunks table using vector similarity + FTS lexical search.
 */
async function searchCaseChunksHybrid({
  queryEmbedding,
  queryText = '',
  caseId = null,
  intent = 'general',
  limit = 10
}) {
  const vectorStr = Array.isArray(queryEmbedding) && queryEmbedding.length > 0
    ? `[${queryEmbedding.join(',')}]`
    : null;

  const params = [];
  const whereClauses = ['c.status = \'PUBLISHED\''];

  if (caseId) {
    params.push(parseInt(caseId, 10));
    whereClauses.push(`cc.case_id = $${params.length}`);
  }

  let vectorSelect = '0.5 AS vector_distance';
  let vectorOrderBy = '';
  if (vectorStr) {
    params.push(vectorStr);
    const vecIdx = params.length;
    vectorSelect = `(cc.embedding <=> $${vecIdx}::vector) AS vector_distance`;
    vectorOrderBy = `cc.embedding <=> $${vecIdx}::vector ASC,`;
  }

  let ftsSelect = '0.0 AS fts_rank';
  const cleanQuery = queryText.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();

  if (cleanQuery) {
    params.push(cleanQuery);
    const ftsIdx = params.length;
    ftsSelect = `ts_rank_cd(cc.fts_tokens, websearch_to_tsquery('english', $${ftsIdx})) AS fts_rank`;
  }

  params.push(limit * 2);
  const limitIdx = params.length;

  const query = `
    SELECT
      cc.id,
      cc.case_id,
      cc.section_name,
      cc.chunk_index,
      cc.chunk_text,
      cc.specialty,
      c.title AS case_title,
      ${vectorSelect},
      ${ftsSelect}
    FROM case_chunks cc
    JOIN cases c ON c.id = cc.case_id
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY ${vectorOrderBy} cc.chunk_index ASC
    LIMIT $${limitIdx};
  `;

  const result = await pool.query(query, params);
  const reranked = rerankChunks(result.rows, queryText, intent);

  return reranked.slice(0, limit);
}

/**
 * Backward compatibility: Perform pgvector similarity search over published cases table directly.
 */
async function searchSimilarCases(queryEmbedding, options = {}) {
  if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
    throw new Error('queryEmbedding must be a non-empty array of numbers');
  }

  const {
    caseId = null,
    specialty = null,
    limit = 5,
    strictCaseOnly = false
  } = options;

  const vectorStr = `[${queryEmbedding.join(',')}]`;
  const params = [vectorStr];

  const whereClauses = ["status = 'PUBLISHED'", "embedding IS NOT NULL"];

  if (caseId && strictCaseOnly) {
    params.push(parseInt(caseId, 10));
    whereClauses.push(`id = $${params.length}`);
  }

  if (specialty && specialty !== 'All') {
    params.push(specialty);
    whereClauses.push(`specialty = $${params.length}`);
  }

  params.push(limit);
  const limitPlaceholder = `$${params.length}`;

  let orderBy = 'embedding <=> $1::vector ASC';

  if (caseId && !strictCaseOnly) {
    params.push(parseInt(caseId, 10));
    const caseIdPlaceholder = `$${params.length}`;
    orderBy = `(CASE WHEN id = ${caseIdPlaceholder} THEN 0 ELSE 1 END), embedding <=> $1::vector ASC`;
  }

  const query = `
    SELECT
      id,
      title,
      specialty,
      patient_presentation,
      relevant_history,
      diagnosis,
      key_findings,
      decision_points,
      procedure_treatment,
      complications,
      outcome,
      learning_points,
      ROUND((embedding <=> $1::vector)::numeric, 6) AS distance
    FROM cases
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT ${limitPlaceholder};
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

/**
 * Backward compatibility: Retrieve a specific case by ID with vector distance.
 */
async function getCaseWithDistance(caseId, queryEmbedding) {
  if (!caseId) {
    throw new Error('caseId is required');
  }
  if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
    throw new Error('queryEmbedding must be a non-empty array of numbers');
  }

  const vectorStr = `[${queryEmbedding.join(',')}]`;
  const query = `
    SELECT
      id,
      title,
      specialty,
      patient_presentation,
      relevant_history,
      diagnosis,
      key_findings,
      decision_points,
      procedure_treatment,
      complications,
      outcome,
      learning_points,
      ROUND((embedding <=> $1::vector)::numeric, 6) AS distance
    FROM cases
    WHERE id = $2 AND status = 'PUBLISHED'
  `;

  const result = await pool.query(query, [vectorStr, parseInt(caseId, 10)]);
  return result.rows[0] || null;
}

module.exports = {
  searchReportChunksHybrid,
  searchCaseChunksHybrid,
  rerankChunks,
  searchSimilarCases,
  getCaseWithDistance
};
