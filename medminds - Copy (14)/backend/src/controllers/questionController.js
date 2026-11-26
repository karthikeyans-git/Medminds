// backend/src/controllers/questionController.js
const pool = require('../config/db');
const { generateEmbedding, storeQuestionEmbedding } = require('../services/embeddingService');

const formatQuestionRow = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    caseId: row.case_id,
    case_id: row.case_id,
    caseTitle: row.case_title || 'Clinical Case',
    case_title: row.case_title || 'Clinical Case',
    studentId: row.student_id,
    student_id: row.student_id,
    studentName: row.student_name || 'Medical Student',
    student_name: row.student_name || 'Medical Student',
    studentCollege: row.student_college || 'Medical College',
    student_college: row.student_college || 'Medical College',
    doctorId: row.doctor_id,
    doctor_id: row.doctor_id,
    doctorName: row.doctor_name || 'Attending Physician',
    doctor_name: row.doctor_name || 'Attending Physician',
    question: row.question,
    status: row.status,
    doctorAnswer: row.doctor_answer || null,
    doctor_answer: row.doctor_answer || null,
    answeredAt: row.answered_at || null,
    answered_at: row.answered_at || null,
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    updated_at: row.updated_at
  };
};

// Student asks a question about a case
const createQuestion = async (req, res) => {
  const studentId = req.user.userId;
  const { caseId, case_id, doctorId, doctor_id, question, questionText } = req.body;

  const targetCaseId = caseId || case_id;
  let targetDoctorId = doctorId || doctor_id;
  const targetQuestion = question || questionText;

  if (!targetQuestion) {
    return res.status(400).json({ message: 'Question content is required' });
  }

  try {
    // If doctorId not provided, look up from case
    if (!targetDoctorId && targetCaseId) {
      const caseRes = await pool.query('SELECT doctor_id FROM cases WHERE id = $1', [targetCaseId]);
      if (caseRes.rows.length) {
        targetDoctorId = caseRes.rows[0].doctor_id;
      }
    }

    const result = await pool.query(
      `INSERT INTO questions (student_id, doctor_id, case_id, question, status)
       VALUES ($1, $2, $3, $4, 'PENDING') RETURNING *`,
      [studentId, targetDoctorId, targetCaseId, targetQuestion]
    );

    const questionRow = result.rows[0];

    // Asynchronously generate and store vector embedding for the student question
    if (targetQuestion.trim()) {
      generateEmbedding(targetQuestion.trim())
        .then((embedding) => storeQuestionEmbedding(questionRow.id, embedding, pool))
        .catch((embErr) => console.warn('Non-blocking question embedding error:', embErr.message));
    }

    // Notify doctor
    if (targetDoctorId) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'STUDENT_QUESTION', 'New Student Question', 'A student asked a question on your clinical case.', $2)`,
        [targetDoctorId, questionRow.id]
      );
    }

    const fetchResult = await pool.query(
      `SELECT q.*,
              da.answer as doctor_answer,
              da.created_at as answered_at,
              c.title as case_title,
              s.name as student_name,
              sp.college as student_college,
              d.name as doctor_name
       FROM questions q
       LEFT JOIN doctor_answers da ON da.question_id = q.id
       LEFT JOIN cases c ON c.id = q.case_id
       LEFT JOIN users s ON s.id = q.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = s.id
       LEFT JOIN users d ON d.id = q.doctor_id
       WHERE q.id = $1`,
      [questionRow.id]
    );

    res.status(201).json(formatQuestionRow(fetchResult.rows[0] || questionRow));
  } catch (err) {
    console.error('Create question error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Doctor answers a question
const answerQuestion = async (req, res) => {
  const doctorId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params; // question id
  const { answer, doctorAnswer } = req.body;
  const finalAnswer = answer || doctorAnswer;

  if (!finalAnswer) {
    return res.status(400).json({ message: 'Answer is required' });
  }

  try {
    const qRes = await pool.query('SELECT doctor_id, student_id, case_id FROM questions WHERE id = $1', [id]);
    if (!qRes.rows.length) return res.status(404).json({ message: 'Question not found' });

    if (qRes.rows[0].doctor_id !== doctorId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Not authorized to answer this question' });
    }

    // Insert or update answer
    await pool.query(
      `INSERT INTO doctor_answers (question_id, doctor_id, answer)
       VALUES ($1, $2, $3)`,
      [id, doctorId, finalAnswer]
    );

    // Update question status
    await pool.query(`UPDATE questions SET status = 'ANSWERED', updated_at = NOW() WHERE id = $1`, [id]);

    // Notify student
    const studentId = qRes.rows[0].student_id;
    if (studentId) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'QUESTION_ANSWERED', 'Doctor Answered Your Question', 'Doctor replied to your question.', $2)`,
        [studentId, id]
      );
    }

    const updatedQ = await pool.query(
      `SELECT q.*,
              da.answer as doctor_answer,
              da.created_at as answered_at,
              c.title as case_title,
              s.name as student_name,
              sp.college as student_college,
              d.name as doctor_name
       FROM questions q
       LEFT JOIN doctor_answers da ON da.question_id = q.id
       LEFT JOIN cases c ON c.id = q.case_id
       LEFT JOIN users s ON s.id = q.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = s.id
       LEFT JOIN users d ON d.id = q.doctor_id
       WHERE q.id = $1`,
      [id]
    );

    res.json(formatQuestionRow(updatedQ.rows[0]));
  } catch (err) {
    console.error('Answer question error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// List questions for a doctor, student, or specific case
const listQuestions = async (req, res) => {
  const userId = req.user.userId;
  const role = req.user.role;
  const { caseId, doctorId, studentId } = req.query;

  try {
    let query = `
      SELECT q.*,
             da.answer as doctor_answer,
             da.created_at as answered_at,
             c.title as case_title,
             s.name as student_name,
             sp.college as student_college,
             d.name as doctor_name
      FROM questions q
      LEFT JOIN doctor_answers da ON da.question_id = q.id
      LEFT JOIN cases c ON c.id = q.case_id
      LEFT JOIN users s ON s.id = q.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = s.id
      LEFT JOIN users d ON d.id = q.doctor_id
    `;

    const params = [];
    const conditions = [];

    if (caseId) {
      params.push(caseId);
      conditions.push(`q.case_id = $${params.length}`);
    }

    if (doctorId) {
      params.push(doctorId);
      conditions.push(`q.doctor_id = $${params.length}`);
    } else if (role === 'DOCTOR' && !studentId && !caseId) {
      params.push(userId);
      conditions.push(`q.doctor_id = $${params.length}`);
    }

    if (studentId) {
      params.push(studentId);
      conditions.push(`q.student_id = $${params.length}`);
    } else if (role === 'STUDENT' && !doctorId && !caseId) {
      params.push(userId);
      conditions.push(`q.student_id = $${params.length}`);
    }

    if (conditions.length) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY q.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows.map(formatQuestionRow));
  } catch (err) {
    console.error('List questions error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createQuestion,
  answerQuestion,
  listQuestions
};
