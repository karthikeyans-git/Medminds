// backend/src/routes/savedCaseRoutes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

// Helper to format case rows
const formatCaseRow = (row) => {
  if (!row) return null;
  let keyFindings = [];
  let decisionPoints = [];
  let learningPoints = [];
  try { keyFindings = typeof row.key_findings === 'string' ? JSON.parse(row.key_findings) : (row.key_findings || []); } catch(e) { keyFindings = []; }
  try { decisionPoints = typeof row.decision_points === 'string' ? JSON.parse(row.decision_points) : (row.decision_points || []); } catch(e) { decisionPoints = []; }
  try { learningPoints = typeof row.learning_points === 'string' ? JSON.parse(row.learning_points) : (row.learning_points || []); } catch(e) { learningPoints = []; }

  return {
    ...row,
    id: row.id,
    doctorId: row.doctor_id,
    doctor_id: row.doctor_id,
    patientPresentation: row.patient_presentation,
    relevantHistory: row.relevant_history,
    keyFindings,
    decisionPoints,
    procedureTreatment: row.procedure_treatment,
    learningPoints,
    createdAt: row.created_at,
    doctorName: row.doctor_name || 'Dr. Arun Kumar',
    doctorPhoto: row.doctor_photo || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80',
    doctorSpecialty: row.doctor_specialty || row.specialty,
    doctorVerificationStatus: row.doctor_verification_status || 'VERIFIED'
  };
};

// Get saved cases for logged-in user
router.get('/', authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      `SELECT c.*,
              u.name as doctor_name,
              u.profile_photo as doctor_photo,
              dp.specialty as doctor_specialty,
              dp.verification_status as doctor_verification_status
       FROM saved_cases sc
       JOIN cases c ON sc.case_id = c.id
       LEFT JOIN users u ON c.doctor_id = u.id
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       WHERE sc.user_id = $1 ORDER BY sc.created_at DESC`,
      [userId]
    );

    const formatted = result.rows.map(formatCaseRow);
    res.json(formatted);
  } catch (err) {
    console.error('Get saved cases error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get only saved case IDs for logged-in user
router.get('/ids', authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      'SELECT case_id FROM saved_cases WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    const ids = result.rows.map(r => r.case_id);
    res.json(ids);
  } catch (err) {
    console.error('Get saved case IDs error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle save case (supports POST /toggle and POST /:caseId)
const handleToggleSave = async (req, res) => {
  const userId = req.user.userId;
  const targetCaseId = req.params.caseId || req.body.caseId || req.body.case_id;

  if (!targetCaseId) {
    return res.status(400).json({ message: 'caseId is required' });
  }

  try {
    const existing = await pool.query(
      'SELECT id FROM saved_cases WHERE user_id = $1 AND case_id = $2',
      [userId, targetCaseId]
    );

    let saved = false;
    if (existing.rows.length > 0) {
      await pool.query('DELETE FROM saved_cases WHERE user_id = $1 AND case_id = $2', [userId, targetCaseId]);
      saved = false;
    } else {
      await pool.query('INSERT INTO saved_cases (user_id, case_id) VALUES ($1, $2)', [userId, targetCaseId]);
      saved = true;
    }

    const allSaved = await pool.query('SELECT case_id FROM saved_cases WHERE user_id = $1', [userId]);
    const savedCaseIds = allSaved.rows.map(r => r.case_id);

    res.json({ saved, savedCaseIds, message: saved ? 'Case saved' : 'Case unsaved' });
  } catch (err) {
    console.error('Toggle save case error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

router.post('/toggle', authMiddleware, handleToggleSave);
router.post('/:caseId', authMiddleware, handleToggleSave);

module.exports = router;
