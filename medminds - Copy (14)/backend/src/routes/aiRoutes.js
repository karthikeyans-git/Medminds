// backend/src/routes/aiRoutes.js
const express = require('express');
const router = express.Router();
const { generateEmbedding } = require('../services/embeddingService');
const { searchSimilarCases, getCaseWithDistance } = require('../services/retrievalService');
const { answerCaseQuestion, generateRAGAnswer } = require('../services/ragService');
const { normalizeMedicalQuery } = require('../services/medicalQueryNormalizer');
const authMiddleware = require('../middleware/authMiddleware');

// Case-grounded RAG Q&A
router.post('/rag', authMiddleware, async (req, res) => {
  const { caseId, question, reportId } = req.body;

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ message: 'question is required and must be a non-empty string' });
  }

  if (caseId === undefined || caseId === null) {
    return res.status(400).json({ message: 'caseId is required' });
  }

  const parsedCaseId = parseInt(caseId, 10);
  if (isNaN(parsedCaseId) || parsedCaseId <= 0) {
    return res.status(400).json({ message: 'Valid numeric caseId is required' });
  }

  try {
    const result = await answerCaseQuestion(parsedCaseId, question.trim(), { reportId });
    res.json(result);
  } catch (err) {
    console.error('RAG generation error:', err.message || err);
    if (err.statusCode === 404 || (err.message && err.message.includes('not found'))) {
      return res.status(404).json({ message: err.message });
    }
    res.status(500).json({ message: 'Failed to generate educational case answer. Please try again.' });
  }
});

// Developer RAG Debug Endpoint
router.post('/debug-rag', authMiddleware, async (req, res) => {
  const { caseId, question, reportId } = req.body;

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ message: 'question is required' });
  }
  if (!caseId) {
    return res.status(400).json({ message: 'caseId is required' });
  }

  try {
    const normalizedInfo = normalizeMedicalQuery(question.trim());
    const result = await answerCaseQuestion(parseInt(caseId, 10), question.trim(), { reportId });

    res.json({
      debug: true,
      queryUnderstanding: {
        rawQuestion: question.trim(),
        expandedQuery: normalizedInfo.expandedQuery,
        intent: normalizedInfo.intent,
        extractedTerms: normalizedInfo.synonyms
      },
      ragResult: result
    });
  } catch (err) {
    console.error('RAG debug error:', err);
    res.status(500).json({ message: err.message || 'Debug endpoint error' });
  }
});

// Generate embedding for text
router.post('/embed', authMiddleware, async (req, res) => {
  const { text, outputDimensionality } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ message: 'text is required' });
  }
  try {
    const embedding = await generateEmbedding(text.trim(), { outputDimensionality });
    res.json({ dimensions: embedding.length, values: embedding });
  } catch (err) {
    console.error('AI embed error', err);
    res.status(500).json({ message: err.message || 'Server error' });
  }
});

// Semantic similarity search across cases
router.post('/search', authMiddleware, async (req, res) => {
  const { query, caseId, specialty, limit } = req.body;
  if (!query || !query.trim()) {
    return res.status(400).json({ message: 'query is required' });
  }
  try {
    const queryEmbedding = await generateEmbedding(query.trim());
    const results = await searchSimilarCases(queryEmbedding, {
      caseId,
      specialty,
      limit: limit || 5
    });
    res.json({ results });
  } catch (err) {
    console.error('AI search error', err);
    res.status(500).json({ message: err.message || 'Server error' });
  }
});

// Get target case with similarity distance
router.post('/case-distance/:caseId', authMiddleware, async (req, res) => {
  const { caseId } = req.params;
  const { query } = req.body;
  if (!query || !query.trim()) {
    return res.status(400).json({ message: 'query is required' });
  }
  try {
    const queryEmbedding = await generateEmbedding(query.trim());
    const caseData = await getCaseWithDistance(caseId, queryEmbedding);
    if (!caseData) return res.status(404).json({ message: 'Case not found' });
    res.json({ case: caseData });
  } catch (err) {
    console.error('AI case distance error', err);
    res.status(500).json({ message: err.message || 'Server error' });
  }
});

module.exports = router;
