const pool = require('../config/db');
const { getAiClient, generateEmbedding } = require('./embeddingService');
const { searchSimilarCases, getCaseWithDistance, searchCaseChunksHybrid } = require('./retrievalService');
const { answerReportQuestion } = require('./reportRAGService');
const { normalizeMedicalQuery } = require('./medicalQueryNormalizer');
const { validateGrounding } = require('./groundingValidator');

/**
 * Format medical sub-sections (arrays, json strings, objects) into clean text.
 */
function formatClinicalField(val) {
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
      .join('\n- ');
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return formatClinicalField(parsed);
    } catch {
      // Plain text string
    }
    return val.trim();
  }
  return String(val);
}

/**
 * Format retrieved case record into a structured context block for grounding.
 */
function buildRetrievedCaseContext(caseData, chunks = []) {
  if (!caseData || typeof caseData !== 'object') {
    throw new Error('caseData is required to build case context');
  }

  const sections = [];

  if (caseData.title) sections.push(`CASE TITLE: ${caseData.title}`);
  if (caseData.specialty) sections.push(`SPECIALTY: ${caseData.specialty}`);

  if (chunks.length > 0) {
    sections.push('RETRIEVED CASE SECTIONS:');
    chunks.forEach((chunk, i) => {
      sections.push(`--- SECTION ${i + 1}: ${chunk.section_name} ---\n${chunk.chunk_text}`);
    });
  } else {
    if (caseData.patient_presentation) sections.push(`PATIENT PRESENTATION:\n${caseData.patient_presentation}`);
    if (caseData.relevant_history) sections.push(`RELEVANT HISTORY & INVESTIGATIONS:\n${caseData.relevant_history}`);
    if (caseData.diagnosis) sections.push(`CONFIRMED DIAGNOSIS:\n${caseData.diagnosis}`);

    const keyFindings = formatClinicalField(caseData.key_findings);
    if (keyFindings) sections.push(`KEY CLINICAL FINDINGS:\n- ${keyFindings}`);

    const decisionPoints = formatClinicalField(caseData.decision_points);
    if (decisionPoints) sections.push(`KEY DECISION POINTS & CLINICAL RATIONALE:\n- ${decisionPoints}`);

    if (caseData.procedure_treatment) sections.push(`PROCEDURE / TREATMENT:\n${caseData.procedure_treatment}`);
    if (caseData.complications) sections.push(`COMPLICATIONS:\n${caseData.complications}`);
    if (caseData.outcome) sections.push(`OUTCOME:\n${caseData.outcome}`);

    const learningPoints = formatClinicalField(caseData.learning_points);
    if (learningPoints) sections.push(`LEARNING POINTS FOR MEDICAL STUDENTS:\n- ${learningPoints}`);
  }

  return sections.join('\n\n');
}

/**
 * Construct strict grounded medical education prompt for cases.
 */
function buildGroundedPrompt(caseData, studentQuestion, chunks = []) {
  const caseContext = buildRetrievedCaseContext(caseData, chunks);

  return `SYSTEM ROLE:
You are the MediCase AI Assistant, an educational clinical companion.

RULES:
1. Answer using ONLY the provided case context below.
2. ABSOLUTELY NO FAKE DOCTOR PERSONA: NEVER claim personal medical credentials, doctor status, or personal clinical experience (e.g. NEVER write "I am a doctor", "In my 23 years of experience", "As a cardiovascular surgeon...").
3. Do NOT invent or fabricate patient-specific information (such as lab values, imaging findings, symptoms, medications, procedures, diagnoses, or clinical details) that is not present in the retrieved case context.
4. Distinguish information explicitly present in the case from general medical knowledge.
5. If the question is case-specific and the case context does not contain enough information to answer, or if the question is unrelated to this clinical case, you MUST clearly state:
   "The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification."
6. Do NOT provide personalized medical diagnosis, prescription, or individual treatment advice. Keep the response educational and clinically understandable.

RETRIEVED CASE CONTEXT:
==================================================
${caseContext}
==================================================

STUDENT QUESTION:
"${studentQuestion}"

ANSWER FORMAT:
Provide a concise, structured educational explanation based strictly on the retrieved case.`;
}

/**
 * Fallback synthesizer from case context when external AI is unavailable.
 */
function synthesizeCaseAnswer(caseData, question) {
  const qLower = question.toLowerCase();
  const caseText = `${caseData.title} ${caseData.specialty} ${caseData.patient_presentation} ${caseData.relevant_history} ${caseData.diagnosis} ${caseData.procedure_treatment} ${caseData.complications} ${caseData.outcome}`.toLowerCase();

  const stopWords = new Set([
    'what', 'does', 'the', 'is', 'are', 'in', 'on', 'of', 'and', 'to', 'a', 'an',
    'show', 'say', 'mention', 'patient', 'report', 'uploaded', 'about', 'this',
    'there', 'any', 'tell', 'me', 'for', 'like', 'with', 'from', 'have', 'had',
    'her', 'his', 'was', 'were', 'been', 'being', 'they', 'them', 'their', 'which',
    'that', 'could', 'should', 'would', 'can', 'will', 'doctor'
  ]);
  const keywords = qLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w));

  const matchingKeywords = keywords.filter(kw => {
    try {
      return new RegExp('\\b' + kw + '\\b', 'i').test(caseText);
    } catch {
      return false;
    }
  });

  if (keywords.length > 0 && matchingKeywords.length === 0) {
    return 'The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification.';
  }

  if (qLower.includes('diagnosis') || qLower.includes('diagnose')) {
    return `The confirmed diagnosis recorded in this case is: ${caseData.diagnosis}. Clinical presentation: ${caseData.patient_presentation}`;
  }
  if (qLower.includes('procedure') || qLower.includes('treatment') || qLower.includes('surgery') || qLower.includes('manage') || qLower.includes('stent') || qLower.includes('pci')) {
    return `The procedure/treatment performed in this case is: ${caseData.procedure_treatment || caseData.diagnosis}. Relevant clinical history: ${caseData.relevant_history || 'Standard clinical management'}.`;
  }
  if (qLower.includes('outcome') || qLower.includes('complication') || qLower.includes('result')) {
    return `Patient outcome: ${caseData.outcome || 'Favorable recovery'}. Complications: ${caseData.complications || 'None reported'}.`;
  }
  if (qLower.includes('history') || qLower.includes('presentation') || qLower.includes('symptom')) {
    return `Patient Presentation: ${caseData.patient_presentation}. Relevant History: ${caseData.relevant_history || 'Not specified'}.`;
  }
  if (matchingKeywords.length > 0) {
    return `Based on this published clinical case (${caseData.title}, ${caseData.specialty}): ${caseData.patient_presentation} Treatment: ${caseData.procedure_treatment}.`;
  }

  return 'The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification.';
}

async function callGeminiGeneration(prompt, caseData = null, studentQuestion = '') {
  try {
    const ai = getAiClient();
    const modelsToTry = [
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.5-flash-lite',
      'gemini-3.7-flash',
      'gemini-3.8-flash'
    ];
    const uniqueModels = [...new Set(modelsToTry)];

    for (const model of uniqueModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt
        });
        if (response && response.text) {
          return { text: response.text.trim(), modelUsed: model };
        }
      } catch (err) {
        if (err.status === 503 || err.statusCode === 503 || (err.error && err.error.code === 503)) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    }
  } catch (clientErr) {
    console.warn(`[ragService] Gemini generation API unavailable (${clientErr.message}), using grounded case synthesis.`);
  }

  if (caseData && studentQuestion) {
    const answer = synthesizeCaseAnswer(caseData, studentQuestion);
    return { text: answer, modelUsed: 'grounded-case-synthesis' };
  }

  throw new Error('All models unavailable');
}

/**
 * End-to-end RAG Answer Pipeline for a student's case question.
 *
 * @param {number|string} caseId - Target case ID (student is viewing this case)
 * @param {string} studentQuestion - The student's query
 * @param {Object} [options] - Optional { reportId }
 * @returns {Promise<Object>}
 */
async function answerCaseQuestion(caseId, studentQuestion, options = {}) {
  if (!caseId) {
    throw new Error('caseId is required for case-specific RAG answer generation');
  }
  if (!studentQuestion || typeof studentQuestion !== 'string' || !studentQuestion.trim()) {
    throw new Error('studentQuestion must be a non-empty string');
  }

  // 1. Normalize Query & Intent
  const normalizedInfo = normalizeMedicalQuery(studentQuestion.trim());

  // 2. Generate embedding with fallback
  let queryEmbedding = null;
  try {
    queryEmbedding = await generateEmbedding(normalizedInfo.expandedQuery, {
      model: 'gemini-embedding-2',
      outputDimensionality: 768
    });
  } catch (embedErr) {
    console.warn('[ragService] Embedding API unavailable, using FTS lexical search fallback:', embedErr.message);
  }

  // 3. Retrieve target case details
  let caseData = null;
  if (queryEmbedding) {
    caseData = await getCaseWithDistance(caseId, queryEmbedding);
  }

  if (!caseData) {
    const caseRes = await pool.query('SELECT * FROM cases WHERE id = $1 AND status = \'PUBLISHED\'', [parseInt(caseId, 10)]);
    caseData = caseRes.rows[0] || null;
  }

  if (!caseData) {
    const notFoundErr = new Error(`Published case with ID ${caseId} not found in database`);
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }

  // 4. Retrieve section chunks from case_chunks table using hybrid/FTS search
  const caseChunks = await searchCaseChunksHybrid({
    queryEmbedding,
    queryText: normalizedInfo.expandedQuery,
    caseId: caseData.id,
    intent: normalizedInfo.intent,
    limit: 5
  });

  // 5. Check for uploaded patient PDF reports for this case
  const reportsRes = await pool.query(
    `SELECT pr.id, pr.patient_id, pr.case_id, pr.file_name, pr.created_at, pr.total_chunks, pr.page_count, pr.embedding_status
     FROM patient_reports pr
     WHERE pr.case_id = $1 AND pr.embedding_status = 'COMPLETE'
     ORDER BY pr.created_at DESC`,
    [caseData.id]
  );

  const caseReports = reportsRes.rows;

  // 6. If uploaded report(s) exist, prioritize report RAG search
  if (caseReports.length > 0) {
    const targetReport = (options.reportId && caseReports.find(r => r.id === parseInt(options.reportId, 10))) || caseReports[0];

    try {
      const reportResult = await answerReportQuestion({
        reportId: targetReport.id,
        patientId: targetReport.patient_id,
        question: studentQuestion.trim()
      });

      if (reportResult.status === 'ANSWERED') {
        return {
          ...reportResult,
          caseId: caseData.id,
          caseTitle: caseData.title,
          specialty: caseData.specialty
        };
      }

      const qLower = studentQuestion.toLowerCase();
      const isReportExplicit = qLower.includes('report') || qLower.includes('pdf') || qLower.includes('uploaded') || qLower.includes('page') || qLower.includes('document');

      if (isReportExplicit) {
        return {
          ...reportResult,
          caseId: caseData.id,
          caseTitle: caseData.title,
          specialty: caseData.specialty
        };
      }
    } catch (reportErr) {
      console.warn('Report RAG query warning:', reportErr.message);
    }
  }

  // 7. Ground against case details and case section chunks
  const caseContext = buildRetrievedCaseContext(caseData, caseChunks);
  const prompt = buildGroundedPrompt(caseData, studentQuestion.trim(), caseChunks);

  let rawAnswer = '';
  let modelUsed = null;
  try {
    const genRes = await callGeminiGeneration(prompt, caseData, studentQuestion.trim());
    rawAnswer = genRes.text;
    modelUsed = genRes.modelUsed;
  } catch (err) {
    rawAnswer = synthesizeCaseAnswer(caseData, studentQuestion.trim());
    modelUsed = 'grounded-case-synthesis';
  }

  // 8. Validate Grounding & Persona
  const validation = validateGrounding(rawAnswer, caseChunks.length > 0 ? caseChunks : [{ chunk_text: caseContext }]);
  const answerText = validation.sanitizedAnswer;

  const lowerAnswer = answerText.toLowerCase();
  const isUnavailable =
    lowerAnswer.includes('not available in the case') ||
    lowerAnswer.includes('does not provide enough evidence') ||
    lowerAnswer.includes('ask the contributing doctor') ||
    lowerAnswer.includes('insufficient information') ||
    lowerAnswer.includes('not mentioned in the case');

  const distanceNum = caseData.distance != null ? parseFloat(caseData.distance) : null;
  const similarityNum = distanceNum !== null ? Math.max(0, Math.min(1, parseFloat((1 - distanceNum).toFixed(4)))) : 0.85;

  if (isUnavailable) {
    const fallbackNotice = `### Clinical Query Notice\n\nThe specific information requested is not available in the patient's current or historical medical records stored in our database.`;
    return {
      status: 'ASK_DOCTOR',
      answer: fallbackNotice,
      sources: [],
      analysisSource: null,
      grounded: false,
      escalation_required: true,
      canEscalate: true,
      isUncertain: true,
      caseId: caseData.id,
      caseTitle: caseData.title,
      specialty: caseData.specialty,
      distance: distanceNum,
      question: studentQuestion.trim(),
      intent: normalizedInfo.intent,
      modelUsed,
      contextLength: caseContext.length
    };
  }

  const sources = [
    {
      case_id: caseData.id,
      title: caseData.title,
      sourceType: 'CASE',
      similarity: similarityNum
    }
  ];

  return {
    status: 'ANSWERED',
    answer: answerText,
    sources,
    analysisSource: 'CASE_RECORD',
    grounded: validation.isGrounded,
    groundingScore: validation.groundingScore,
    violations: validation.violations,
    intent: normalizedInfo.intent,
    escalation_required: false,
    canEscalate: false,
    isUncertain: false,
    caseId: caseData.id,
    caseTitle: caseData.title,
    specialty: caseData.specialty,
    distance: distanceNum,
    chunks: caseChunks.map(c => ({
      sectionName: c.section_name,
      distance: parseFloat(c.distance || c.vector_distance || 0),
      rerankScore: c.rerankScore || 1.0
    })),
    question: studentQuestion.trim(),
    modelUsed,
    contextLength: caseContext.length
  };
}

/**
 * Universal RAG Answer generation function.
 */
async function generateRAGAnswer(question, options = {}) {
  const targetCaseId = options.caseId || options.case_id;
  if (targetCaseId) {
    return answerCaseQuestion(targetCaseId, question, options);
  }

  if (!question || typeof question !== 'string' || !question.trim()) {
    throw new Error('question must be a non-empty string');
  }

  const normalizedInfo = normalizeMedicalQuery(question.trim());
  let queryEmbedding = null;
  try {
    queryEmbedding = await generateEmbedding(normalizedInfo.expandedQuery, {
      model: 'gemini-embedding-2',
      outputDimensionality: 768
    });
  } catch (embedErr) {
    console.warn('[ragService] Embedding API unavailable for generateRAGAnswer:', embedErr.message);
  }

  let results = [];
  if (queryEmbedding) {
    results = await searchSimilarCases(queryEmbedding, {
      specialty: options.specialty,
      limit: 1
    });
  } else {
    const caseRes = await pool.query('SELECT id FROM cases WHERE status = \'PUBLISHED\' ORDER BY created_at DESC LIMIT 1');
    results = caseRes.rows;
  }

  if (!results || results.length === 0) {
    return {
      status: 'ASK_DOCTOR',
      answer: '### Clinical Query Notice\n\nThe specific information requested is not available in the patient\'s current or historical medical records stored in our database.',
      sources: [],
      grounded: false,
      escalation_required: true,
      canEscalate: true,
      isUncertain: true,
      caseId: null,
      caseTitle: null,
      specialty: null,
      distance: null,
      question: question.trim(),
      intent: normalizedInfo.intent,
      modelUsed: null,
      contextLength: 0
    };
  }

  return answerCaseQuestion(results[0].id, question, options);
}

module.exports = {
  buildRetrievedCaseContext,
  buildGroundedPrompt,
  callGeminiGeneration,
  answerCaseQuestion,
  generateRAGAnswer
};
