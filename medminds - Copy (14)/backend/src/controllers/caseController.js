// backend/src/controllers/caseController.js
const pool = require('../config/db');
const { embedAndStoreCase } = require('../services/embeddingService');

// Helper to format case rows with both camelCase and snake_case
const formatCaseRow = (row) => {
  if (!row) return null;

  let keyFindings = [];
  let decisionPoints = [];
  let learningPoints = [];
  let keywords = [];

  try {
    keyFindings = typeof row.key_findings === 'string' ? JSON.parse(row.key_findings) : (row.key_findings || []);
  } catch (e) {
    keyFindings = [];
  }

  try {
    decisionPoints = typeof row.decision_points === 'string' ? JSON.parse(row.decision_points) : (row.decision_points || []);
  } catch (e) {
    decisionPoints = [];
  }

  try {
    learningPoints = typeof row.learning_points === 'string' ? JSON.parse(row.learning_points) : (row.learning_points || []);
  } catch (e) {
    learningPoints = [];
  }

  try {
    keywords = typeof row.keywords === 'string' ? JSON.parse(row.keywords) : (row.keywords || []);
  } catch (e) {
    keywords = [];
  }

  const doctorName = row.doctor_name || 'Dr. Arun Kumar';
  const doctorPhoto = row.doctor_photo || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80';
  const doctorSpecialty = row.doctor_specialty || row.specialty;
  const doctorVerificationStatus = row.doctor_verification_status || 'VERIFIED';

  return {
    ...row,
    id: row.id,
    doctorId: row.doctor_id,
    doctor_id: row.doctor_id,
    title: row.title,
    specialty: row.specialty,
    patientPresentation: row.patient_presentation,
    patient_presentation: row.patient_presentation,
    relevantHistory: row.relevant_history,
    relevant_history: row.relevant_history,
    diagnosis: row.diagnosis,
    keyFindings,
    key_findings: keyFindings,
    decisionPoints,
    decision_points: decisionPoints,
    procedureTreatment: row.procedure_treatment,
    procedure_treatment: row.procedure_treatment,
    complications: row.complications,
    outcome: row.outcome,
    learningPoints,
    learning_points: learningPoints,
    keywords,
    status: row.status,
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    updated_at: row.updated_at,
    publishedAt: row.published_at,
    published_at: row.published_at,
    doctorName,
    doctor_name: doctorName,
    doctorPhoto,
    doctor_photo: doctorPhoto,
    doctorSpecialty,
    doctor_specialty: doctorSpecialty,
    doctorVerificationStatus,
    doctor_verification_status: doctorVerificationStatus,
    viewsCount: row.views_count || 142,
    likesCount: row.likes_count || 38
  };
};

// Helper to fetch doctor verification status
const getDoctorVerification = async (doctorId) => {
  const res = await pool.query('SELECT verification_status FROM doctor_profiles WHERE user_id = $1', [doctorId]);
  return res.rows[0] ? res.rows[0].verification_status : null;
};

// Create a new case (doctor only)
const createCase = async (req, res) => {
  const doctorId = req.user.userId;
  const {
    title,
    specialty,
    patientPresentation,
    patient_presentation,
    relevantHistory,
    relevant_history,
    diagnosis,
    keyFindings,
    key_findings,
    decisionPoints,
    decision_points,
    procedureTreatment,
    procedure_treatment,
    complications,
    outcome,
    learningPoints,
    learning_points,
    keywords,
    status
  } = req.body;

  const finalPresentation = patientPresentation || patient_presentation || '';
  const finalHistory = relevantHistory || relevant_history || '';
  const finalFindings = keyFindings || key_findings || [];
  const finalDecisions = decisionPoints || decision_points || [];
  const finalTreatment = procedureTreatment || procedure_treatment || '';
  const finalLearnings = learningPoints || learning_points || [];
  const finalStatus = status || 'DRAFT';

  try {
    const result = await pool.query(
      `INSERT INTO cases (doctor_id, title, specialty, patient_presentation, relevant_history, diagnosis, key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
      [
        doctorId,
        title,
        specialty,
        finalPresentation,
        finalHistory,
        diagnosis,
        JSON.stringify(finalFindings),
        JSON.stringify(finalDecisions),
        finalTreatment,
        complications || '',
        outcome || '',
        JSON.stringify(finalLearnings),
        finalStatus,
        finalStatus === 'PUBLISHED' ? new Date() : null
      ]
    );

    const createdCase = result.rows[0];

    // Asynchronously generate vector embedding if published
    if (finalStatus === 'PUBLISHED') {
      embedAndStoreCase(createdCase.id, pool).catch((err) =>
        console.warn('Case embedding generation warning:', err.message)
      );
    }

    // Join doctor info for return
    const docInfo = await pool.query(
      `SELECT u.name as doctor_name, u.profile_photo as doctor_photo, dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status
       FROM users u LEFT JOIN doctor_profiles dp ON dp.user_id = u.id WHERE u.id = $1`,
      [doctorId]
    );

    res.status(201).json(formatCaseRow({ ...createdCase, ...(docInfo.rows[0] || {}) }));
  } catch (err) {
    console.error('Create case error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get list of cases (filterable with role-based visibility)
const getCases = async (req, res) => {
  const { specialty, status, doctorId, mine } = req.query;
  const userRole = req.user ? req.user.role : 'STUDENT';
  const userId = req.user ? req.user.userId : null;

  let query = `
    SELECT c.*,
           u.name as doctor_name,
           u.profile_photo as doctor_photo,
           dp.specialty as doctor_specialty,
           dp.verification_status as doctor_verification_status
    FROM cases c
    LEFT JOIN users u ON c.doctor_id = u.id
    LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
  `;

  const params = [];
  const conditions = [];

  // Specialty filter
  if (specialty && specialty !== 'All') {
    params.push(specialty);
    conditions.push(`c.specialty = $${params.length}`);
  }

  // Role-based visibility and status filter
  if (userRole === 'STUDENT') {
    // Students can ONLY view published cases
    conditions.push(`c.status = 'PUBLISHED'`);
  } else if (userRole === 'DOCTOR') {
    if (mine === 'true' || doctorId) {
      const targetDocId = doctorId || userId;
      params.push(targetDocId);
      conditions.push(`c.doctor_id = $${params.length}`);
      if (status) {
        params.push(status);
        conditions.push(`c.status = $${params.length}`);
      }
    } else if (status) {
      params.push(status);
      conditions.push(`c.status = $${params.length}`);
    } else {
      // Doctor feed: see all published cases OR their own cases
      params.push(userId);
      conditions.push(`(c.status = 'PUBLISHED' OR c.doctor_id = $${params.length})`);
    }
  } else if (userRole === 'ADMIN') {
    if (status) {
      params.push(status);
      conditions.push(`c.status = $${params.length}`);
    }
  } else {
    conditions.push(`c.status = 'PUBLISHED'`);
  }

  if (conditions.length) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY c.created_at DESC';

  try {
    const result = await pool.query(query, params);
    const formatted = result.rows.map(formatCaseRow);
    res.json(formatted);
  } catch (err) {
    console.error('Get cases error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get single case
const getCase = async (req, res) => {
  const { id } = req.params;
  const userRole = req.user ? req.user.role : 'STUDENT';
  const userId = req.user ? req.user.userId : null;

  try {
    const result = await pool.query(
      `SELECT c.*,
              u.name as doctor_name,
              u.profile_photo as doctor_photo,
              dp.specialty as doctor_specialty,
              dp.verification_status as doctor_verification_status
       FROM cases c
       LEFT JOIN users u ON c.doctor_id = u.id
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       WHERE c.id = $1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const caseRow = result.rows[0];

    // Check visibility for non-published cases
    if (caseRow.status !== 'PUBLISHED') {
      if (userRole === 'STUDENT' || (userRole === 'DOCTOR' && caseRow.doctor_id !== userId)) {
        return res.status(403).json({ message: 'Access denied to unpublished case' });
      }
    }

    res.json(formatCaseRow(caseRow));
  } catch (err) {
    console.error('Get case error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update case (doctor owner or admin)
const updateCase = async (req, res) => {
  const userId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params;
  const {
    title,
    specialty,
    patientPresentation,
    patient_presentation,
    relevantHistory,
    relevant_history,
    diagnosis,
    keyFindings,
    key_findings,
    decisionPoints,
    decision_points,
    procedureTreatment,
    procedure_treatment,
    complications,
    outcome,
    learningPoints,
    learning_points,
    status
  } = req.body;

  try {
    const ownerRes = await pool.query('SELECT doctor_id FROM cases WHERE id = $1', [id]);
    if (!ownerRes.rows.length) return res.status(404).json({ message: 'Case not found' });
    if (ownerRes.rows[0].doctor_id !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const finalPresentation = patientPresentation || patient_presentation;
    const finalHistory = relevantHistory || relevant_history;
    const finalFindings = keyFindings || key_findings;
    const finalDecisions = decisionPoints || decision_points;
    const finalTreatment = procedureTreatment || procedure_treatment;
    const finalLearnings = learningPoints || learning_points;

    const result = await pool.query(
      `UPDATE cases
       SET title = COALESCE($1, title),
           specialty = COALESCE($2, specialty),
           patient_presentation = COALESCE($3, patient_presentation),
           relevant_history = COALESCE($4, relevant_history),
           diagnosis = COALESCE($5, diagnosis),
           key_findings = COALESCE($6, key_findings),
           decision_points = COALESCE($7, decision_points),
           procedure_treatment = COALESCE($8, procedure_treatment),
           complications = COALESCE($9, complications),
           outcome = COALESCE($10, outcome),
           learning_points = COALESCE($11, learning_points),
           status = COALESCE($12, status),
           updated_at = NOW()
       WHERE id = $13 RETURNING *`,
      [
        title,
        specialty,
        finalPresentation,
        finalHistory,
        diagnosis,
        finalFindings ? JSON.stringify(finalFindings) : null,
        finalDecisions ? JSON.stringify(finalDecisions) : null,
        finalTreatment,
        complications,
        outcome,
        finalLearnings ? JSON.stringify(finalLearnings) : null,
        status,
        id
      ]
    );

    res.json(formatCaseRow(result.rows[0]));
  } catch (err) {
    console.error('Update case error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Approve & publish (doctor only, verified)
const approveAndPublish = async (req, res) => {
  const doctorId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params;

  try {
    const caseRes = await pool.query('SELECT doctor_id, status FROM cases WHERE id = $1', [id]);
    if (!caseRes.rows.length) return res.status(404).json({ message: 'Case not found' });
    const caseRow = caseRes.rows[0];

    if (caseRow.doctor_id !== doctorId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Not your case' });
    }

    const verification = await getDoctorVerification(caseRow.doctor_id);
    if (verification !== 'VERIFIED') {
      return res.status(403).json({ message: 'Doctor not verified' });
    }

    const result = await pool.query(
      `UPDATE cases SET status = 'PUBLISHED', published_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );

    // Asynchronously generate case embedding on publication
    embedAndStoreCase(id, pool).catch((err) =>
      console.warn('Case embedding generation warning:', err.message)
    );

    res.json({ message: 'Case published', case: formatCaseRow(result.rows[0]) });
  } catch (err) {
    console.error('Publish case error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update case status (e.g. HIDDEN, DRAFT)
const updateCaseStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const userId = req.user.userId;
  const userRole = req.user.role;

  try {
    const caseRes = await pool.query('SELECT doctor_id FROM cases WHERE id = $1', [id]);
    if (!caseRes.rows.length) return res.status(404).json({ message: 'Case not found' });

    if (caseRes.rows[0].doctor_id !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const result = await pool.query(
      `UPDATE cases SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    );

    res.json(formatCaseRow(result.rows[0]));
  } catch (err) {
    console.error('Update case status error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete case (doctor owner or admin)
const deleteCase = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;
  const userRole = req.user.role;

  try {
    const caseRes = await pool.query('SELECT doctor_id FROM cases WHERE id = $1', [id]);
    if (!caseRes.rows.length) return res.status(404).json({ message: 'Case not found' });

    if (caseRes.rows[0].doctor_id !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }

    // Cascade delete related records safely
    await pool.query('DELETE FROM case_chunks WHERE case_id = $1', [id]).catch(() => {});
    await pool.query('DELETE FROM report_chunks WHERE report_id IN (SELECT id FROM patient_reports WHERE case_id = $1)', [id]).catch(() => {});
    await pool.query('DELETE FROM patient_reports WHERE case_id = $1', [id]).catch(() => {});
    await pool.query('DELETE FROM comment_replies WHERE comment_id IN (SELECT id FROM comments WHERE case_id = $1)', [id]).catch(() => {});
    await pool.query('DELETE FROM comments WHERE case_id = $1', [id]).catch(() => {});
    await pool.query('DELETE FROM saved_cases WHERE case_id = $1', [id]).catch(() => {});
    await pool.query('DELETE FROM doctor_answers WHERE question_id IN (SELECT id FROM questions WHERE case_id = $1)', [id]).catch(() => {});
    await pool.query('DELETE FROM questions WHERE case_id = $1', [id]).catch(() => {});
    await pool.query('DELETE FROM cases WHERE id = $1', [id]);

    res.json({ message: 'Case deleted successfully' });
  } catch (err) {
    console.error('Delete case error', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
};

module.exports = {
  createCase,
  getCases,
  getCase,
  updateCase,
  approveAndPublish,
  updateCaseStatus,
  deleteCase
};
