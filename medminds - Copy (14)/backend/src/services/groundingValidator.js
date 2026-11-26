// backend/src/services/groundingValidator.js

/**
 * Doctor persona phrases that are STRICTLY FORBIDDEN.
 */
const FORBIDDEN_PERSONA_PATTERNS = [
  /in my \d+ years/i,
  /as a (?:cardiovascular|thoracic|general|board-certified|practicing)?\s*(?:surgeon|doctor|physician|clinician|cardiologist)/i,
  /based upon my knowledge and experience as/i,
  /in my clinical practice/i,
  /i am a doctor/i,
  /i am a surgeon/i,
  /my patient/i,
  /my diagnosis for this patient is/i
];

/**
 * Extract numerical measurements (e.g., 120/80, 8.3 cm, 4.9 x 5.0 cm, 73-year-old) from text.
 */
function extractNumbersAndValues(text) {
  if (!text) return [];
  // Matches numbers, ranges, dimensions, fractions e.g. 120/80, 8.3, 4.9 x 5.0, 73
  const matches = text.match(/\b\d+(?:\.\d+)?(?:\s*(?:x|by|\/|-)\s*\d+(?:\.\d+)?)*\b/gi) || [];
  return [...new Set(matches.map(m => m.trim().toLowerCase()))];
}

/**
 * Sanitize doctor persona claims from AI generated responses.
 */
function sanitizePersonaClaims(answerText) {
  let cleaned = answerText;

  for (const pattern of FORBIDDEN_PERSONA_PATTERNS) {
    cleaned = cleaned.replace(pattern, 'Based on the provided medical context');
  }

  // Double check any remaining "As a..." prefix
  cleaned = cleaned.replace(/^As an? [^,]+,\s*/i, 'Based on the uploaded document, ');

  return cleaned;
}

/**
 * Validate that all numerical claims and facts in the generated answer exist in the context chunks.
 *
 * @param {string} answerText - Synthesized/generated answer text
 * @param {Array<Object>} contextChunks - List of retrieved context chunks
 * @returns {Object} Grounding validation result
 */
function validateGrounding(answerText, contextChunks = []) {
  if (!answerText || typeof answerText !== 'string') {
    return {
      isGrounded: false,
      sanitizedAnswer: '',
      groundingScore: 0,
      violations: ['Empty answer text'],
      unsupportedNumbers: [],
      attribution: []
    };
  }

  const violations = [];
  let sanitized = sanitizePersonaClaims(answerText);

  // Check if persona sanitization was triggered
  if (sanitized !== answerText) {
    violations.push('Doctor persona claim detected and sanitized');
  }

  // Combine full context text
  const contextText = contextChunks
    .map(c => (c.chunk_text || c.content || ''))
    .join('\n\n')
    .toLowerCase();

  // Extract numerical values from answer
  const answerNumbers = extractNumbersAndValues(sanitized);
  const contextNumbers = extractNumbersAndValues(contextText);

  const contextNumSet = new Set(contextNumbers);
  const unsupportedNumbers = [];

  for (const num of answerNumbers) {
    // Ignore common harmless structural numbers like section headers ("1.", "2.", "2024", "2025")
    if (['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'].includes(num)) continue;

    // Check if the number appears anywhere in the context text
    if (!contextText.includes(num)) {
      // Check individual numeric parts (e.g. for "4.9 x 5.0")
      const parts = num.split(/[\s*x\/-]+/);
      const allPartsFound = parts.every(p => contextText.includes(p));
      if (!allPartsFound) {
        unsupportedNumbers.push(num);
      }
    }
  }

  if (unsupportedNumbers.length > 0) {
    violations.push(`Answer contains numerical values not found in context: ${unsupportedNumbers.join(', ')}`);
  }

  // Calculate grounding score
  let score = 1.0;
  if (sanitized !== answerText) score -= 0.3;
  if (unsupportedNumbers.length > 0) score -= 0.1 * unsupportedNumbers.length;
  score = Math.max(0, Math.min(1, score));

  const isGrounded = violations.length === 0 || (score >= 0.7 && unsupportedNumbers.length === 0);

  // Build page/section attribution list
  const pages = [...new Set(contextChunks.map(c => c.page_number).filter(Boolean))].sort((a, b) => a - b);
  const attribution = pages.map(p => ({
    page: p,
    source: contextChunks.find(c => c.page_number === p)?.report_file_name || 'Uploaded Document'
  }));

  return {
    isGrounded,
    sanitizedAnswer: sanitized,
    groundingScore: parseFloat(score.toFixed(2)),
    violations,
    unsupportedNumbers,
    attribution
  };
}

module.exports = {
  validateGrounding,
  sanitizePersonaClaims,
  extractNumbersAndValues
};
