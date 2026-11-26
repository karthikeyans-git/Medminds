// backend/src/routes/reportRoutes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const formatReport = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    reporterId: row.reporter_id,
    reporter_id: row.reporter_id,
    reporterName: row.reporter_name || 'User',
    reporter_name: row.reporter_name || 'User',
    reportedUserId: row.reported_user_id,
    reported_user_id: row.reported_user_id,
    caseId: row.case_id,
    case_id: row.case_id,
    commentId: row.comment_id,
    comment_id: row.comment_id,
    reason: row.reason,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    created_at: row.created_at,
    resolvedAt: row.resolved_at,
    resolved_at: row.resolved_at
  };
};

// Create report
router.post('/', authMiddleware, async (req, res) => {
  const reporterId = req.user.userId;
  const { reportedUserId, reported_user_id, caseId, case_id, commentId, comment_id, reason, description } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO reports (reporter_id, reported_user_id, case_id, comment_id, reason, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'OPEN') RETURNING *`,
      [
        reporterId,
        reportedUserId || reported_user_id || null,
        caseId || case_id || null,
        commentId || comment_id || null,
        reason || 'Unspecified concern',
        description || ''
      ]
    );

    // Notify admins
    const admins = await pool.query("SELECT id FROM users WHERE role = 'ADMIN'");
    for (const admin of admins.rows) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'REPORT', 'New Content Report', $2, $3)`,
        [admin.id, `A report was submitted: ${reason}`, result.rows[0].id]
      );
    }

    res.status(201).json(formatReport(result.rows[0]));
  } catch (err) {
    console.error('Create report error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// List reports (Admin only)
router.get('/', authMiddleware, roleMiddleware(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*,
              u.name as reporter_name
       FROM reports r
       LEFT JOIN users u ON r.reporter_id = u.id
       ORDER BY r.created_at DESC`
    );
    res.json(result.rows.map(formatReport));
  } catch (err) {
    console.error('Get reports error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Resolve report (Admin only)
router.patch('/:id/resolve', authMiddleware, roleMiddleware(['ADMIN']), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // 'RESOLVED' or 'DISMISSED'
  try {
    const result = await pool.query(
      `UPDATE reports
       SET status = $1, resolved_at = NOW()
       WHERE id = $2 RETURNING *`,
      [status || 'RESOLVED', id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Report not found' });
    res.json(formatReport(result.rows[0]));
  } catch (err) {
    console.error('Resolve report error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
