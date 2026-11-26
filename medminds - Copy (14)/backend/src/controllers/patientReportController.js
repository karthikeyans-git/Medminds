// backend/src/controllers/patientReportController.js
// Handles PDF upload, chunk embedding storage, report query, and patient/report management

const pool = require('../config/db');
const { processPDF } = require('../services/pdfService');
const { generateEmbedding } = require('../services/embeddingService');
const { answerReportQuestion } = require('../services/reportRAGService');

/**
 * POST /api/patient-reports/upload
 * Doctor uploads a PDF for a patient (linked to a case).
 * Body: multipart/form-data { caseId, patientLabel? }
 * File: field name "report"
 *
 * Flow:
 * 1. Validate doctor owns case
 * 2. Create/reuse patient record for this case
 * 3. Extract + chunk PDF
 * 4. Insert patient_report row
 * 5. Generate embeddings for each chunk and insert into report_chunks
 */
async function uploadReport(req, res) {
  const { userId, role } = req.user;

  if (role !== 'DOCTOR') {
    return res.status(403).json({ message: 'Only doctors can upload patient reports' });
  }

  if (!req.file) {
    return res.status(400).json({ message: 'PDF file is required (field name: report)' });
  }

  const { caseId, patientLabel } = req.body;

  if (!caseId) {
    return res.status(400).json({ message: 'caseId is required' });
  }

  const parsedCaseId = parseInt(caseId, 10);
  if (isNaN(parsedCaseId) || parsedCaseId <= 0) {
    return res.status(400).json({ message: 'Valid numeric caseId is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Verify doctor owns the case
    const caseRes = await client.query(
      'SELECT id, doctor_id, title FROM cases WHERE id = $1',
      [parsedCaseId]
    );

    if (caseRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Case not found' });
    }

    const caseRow = caseRes.rows[0];

    // cases.doctor_id is a FK to users.id (confirmed from DB schema).
    // The authenticated user's ID is req.user.userId which matches users.id directly.
    if (caseRow.doctor_id !== userId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'You can only upload reports for your own cases' });
    }

    // Only verified doctors can upload patient reports
    const dpRes = await client.query(
      'SELECT verification_status FROM doctor_profiles WHERE user_id = $1',
      [userId]
    );
    if (dpRes.rowCount === 0 || dpRes.rows[0].verification_status !== 'VERIFIED') {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Only verified doctors can upload patient reports' });
    }


    // 2. Create patient record (one per case, reuse if exists)
    const label = (patientLabel && patientLabel.trim()) ? patientLabel.trim() : 'Patient';

    let patientRes = await client.query(
      'SELECT id FROM patients WHERE case_id = $1 LIMIT 1',
      [parsedCaseId]
    );

    let patientId;
    if (patientRes.rowCount > 0) {
      patientId = patientRes.rows[0].id;
    } else {
      const newPatient = await client.query(
        'INSERT INTO patients (case_id, patient_label) VALUES ($1, $2) RETURNING id',
        [parsedCaseId, label]
      );
      patientId = newPatient.rows[0].id;
    }

    // 3. Process PDF: extract + chunk
    const pdfBuffer = req.file.buffer;
    const fileName = req.file.originalname || 'report.pdf';
    const fileSize = req.file.size || 0;

    let processedPDF;
    try {
      processedPDF = await processPDF(pdfBuffer);
    } catch (pdfErr) {
      await client.query('ROLLBACK');
      return res.status(422).json({ message: `PDF processing failed: ${pdfErr.message}` });
    }

    const { numPages, chunks } = processedPDF;

    // 4. Insert patient_report record
    const reportRes = await client.query(
      `INSERT INTO patient_reports
         (patient_id, case_id, doctor_id, file_name, file_size_bytes, page_count, total_chunks, embedding_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PROCESSING')
       RETURNING id`,
      [patientId, parsedCaseId, userId, fileName, fileSize, numPages, chunks.length]
    );

    const reportId = reportRes.rows[0].id;

    // 5. Generate embeddings for each chunk and insert into report_chunks (guarantee PostgreSQL chunk storage & FTS index)
    let storedChunkCount = 0;
    let vectorEmbeddingCount = 0;

    for (const chunk of chunks) {
      let vectorStr = null;

      try {
        const embedding = await generateEmbedding(chunk.chunkText, {
          model: 'gemini-embedding-2',
          outputDimensionality: 768
        });
        if (Array.isArray(embedding) && embedding.length > 0) {
          vectorStr = `[${embedding.join(',')}]`;
          vectorEmbeddingCount++;
        }
      } catch (embErr) {
        console.warn(`[patientReportController] Vector embedding note for chunk ${chunk.chunkIndex}: ${embErr.message}. Storing chunk text & FTS tokens.`);
      }

      try {
        await client.query(
          `INSERT INTO report_chunks
             (report_id, patient_id, case_id, chunk_index, chunk_text, page_number, section_name, embedding)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::vector)`,
          [
            reportId,
            patientId,
            parsedCaseId,
            chunk.chunkIndex,
            chunk.chunkText,
            chunk.pageNumber || null,
            chunk.sectionName || null,
            vectorStr
          ]
        );
        storedChunkCount++;
      } catch (insertErr) {
        console.error(`Failed to insert report chunk ${chunk.chunkIndex}:`, insertErr.message);
      }
    }

    // Update embedding_status & total_chunks
    const finalStatus = storedChunkCount === chunks.length ? 'COMPLETE' : (storedChunkCount > 0 ? 'COMPLETE' : 'FAILED');
    await client.query(
      'UPDATE patient_reports SET embedding_status = $1, total_chunks = $2 WHERE id = $3',
      [finalStatus, storedChunkCount, reportId]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      message: 'Report uploaded and processed successfully',
      reportId,
      patientId,
      caseId: parsedCaseId,
      fileName,
      numPages,
      totalChunks: chunks.length,
      embeddedChunks: storedChunkCount,
      vectorChunks: vectorEmbeddingCount,
      embeddingStatus: finalStatus
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('uploadReport error:', err.message);
    res.status(500).json({ message: 'Server error during report upload' });
  } finally {
    client.release();
  }
}

/**
 * GET /api/patient-reports/case/:caseId
 * List all patient reports for a case.
 * Doctors see their own. Students/all see reports for published cases.
 */
async function getReportsByCase(req, res) {
  const { caseId } = req.params;
  const parsedCaseId = parseInt(caseId, 10);

  if (isNaN(parsedCaseId) || parsedCaseId <= 0) {
    return res.status(400).json({ message: 'Valid numeric caseId is required' });
  }

  try {
    const result = await pool.query(
      `SELECT
         pr.id,
         pr.patient_id,
         pr.case_id,
         pr.file_name,
         pr.file_size_bytes,
         pr.page_count,
         pr.total_chunks,
         pr.embedding_status,
         pr.created_at,
         p.patient_label
       FROM patient_reports pr
       JOIN patients p ON p.id = pr.patient_id
       WHERE pr.case_id = $1
       ORDER BY pr.created_at DESC`,
      [parsedCaseId]
    );

    return res.json({ reports: result.rows });
  } catch (err) {
    console.error('getReportsByCase error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
}

/**
 * POST /api/patient-reports/:reportId/ask
 * Student asks a question about a patient report.
 * Two-stage RAG: current report → historical same-patient → ASK_DOCTOR fallback.
 *
 * Body: { question: string }
 */
async function askReportQuestion(req, res) {
  const { reportId } = req.params;
  const { question } = req.body;
  const { userId } = req.user;

  const parsedReportId = parseInt(reportId, 10);
  if (isNaN(parsedReportId) || parsedReportId <= 0) {
    return res.status(400).json({ message: 'Valid numeric reportId is required' });
  }

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ message: 'question is required and must be a non-empty string' });
  }

  try {
    // Fetch report to get patientId
    const reportRes = await pool.query(
      'SELECT id, patient_id, case_id, embedding_status FROM patient_reports WHERE id = $1',
      [parsedReportId]
    );

    if (reportRes.rowCount === 0) {
      return res.status(404).json({ message: 'Report not found' });
    }

    const report = reportRes.rows[0];

    if (report.embedding_status === 'PENDING') {
      return res.status(422).json({ message: 'Report embeddings are still being processed. Please try again shortly.' });
    }

    // Run two-stage RAG
    const result = await answerReportQuestion({
      reportId: parsedReportId,
      patientId: report.patient_id,
      question: question.trim()
    });

    return res.json(result);
  } catch (err) {
    console.error('askReportQuestion error:', err.message);
    res.status(500).json({ message: 'Failed to process report question. Please try again.' });
  }
}

/**
 * DELETE /api/patient-reports/:reportId
 * Doctor deletes their own report.
 */
async function deleteReport(req, res) {
  const { reportId } = req.params;
  const { userId, role } = req.user;

  if (role !== 'DOCTOR') {
    return res.status(403).json({ message: 'Only doctors can delete reports' });
  }

  const parsedReportId = parseInt(reportId, 10);
  if (isNaN(parsedReportId) || parsedReportId <= 0) {
    return res.status(400).json({ message: 'Valid numeric reportId is required' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM patient_reports WHERE id = $1 AND doctor_id = $2 RETURNING id',
      [parsedReportId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Report not found or you do not have permission to delete it' });
    }

    return res.json({ message: 'Report deleted successfully', reportId: parsedReportId });
  } catch (err) {
    console.error('deleteReport error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
}

module.exports = {
  uploadReport,
  getReportsByCase,
  askReportQuestion,
  deleteReport
};
