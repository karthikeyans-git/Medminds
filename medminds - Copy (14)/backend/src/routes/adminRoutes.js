// backend/src/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// Get system stats
router.get('/stats', authMiddleware, roleMiddleware(['ADMIN']), async (req, res) => {
  try {
    const usersCount = await pool.query('SELECT count(*)::int as count FROM users');
    const casesCount = await pool.query('SELECT count(*)::int as count FROM cases');
    const reportsCount = await pool.query("SELECT count(*)::int as count FROM reports WHERE status = 'OPEN'");
    const pendingDocs = await pool.query("SELECT count(*)::int as count FROM doctor_profiles WHERE verification_status = 'PENDING'");
    const verifiedDocs = await pool.query("SELECT count(*)::int as count FROM doctor_profiles WHERE verification_status = 'VERIFIED'");

    const commentsCount = await pool.query('SELECT count(*)::int as count FROM comments');
    const questionsCount = await pool.query('SELECT count(*)::int as count FROM questions');

    res.json({
      totalUsers: usersCount.rows[0].count,
      totalCases: casesCount.rows[0].count,
      openReports: reportsCount.rows[0].count,
      pendingVerifications: pendingDocs.rows[0].count,
      verifiedDoctors: verifiedDocs.rows[0].count,
      totalComments: commentsCount.rows[0].count,
      totalQuestions: questionsCount.rows[0].count
    });
  } catch (err) {
    console.error('Admin stats error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Verify or reject doctor (by doctor profile id or user id)
router.post('/doctors/:id/verify', authMiddleware, roleMiddleware(['ADMIN']), async (req, res) => {
  const { id } = req.params;
  const { status, reason } = req.body; // 'VERIFIED' or 'REJECTED'
  const newStatus = status || 'VERIFIED';

  try {
    const result = await pool.query(
      `UPDATE doctor_profiles
       SET verification_status = $1, verification_source = 'ADMIN_REVIEW', verified_at = NOW(), updated_at = NOW()
       WHERE id = $2 OR user_id = $2 RETURNING *`,
      [newStatus, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const docProfile = result.rows[0];

    // Notify doctor
    const notifMsg = newStatus === 'VERIFIED'
      ? 'Congratulations! Your Medical Registration Credentials have been verified by Admin. You are now authorized to publish clinical cases.'
      : `Your medical verification request was rejected: ${reason || 'License details could not be authenticated'}`;

    await pool.query(
      `INSERT INTO notifications (user_id, type, title, message, related_id)
       VALUES ($1, 'VERIFICATION_RESULT', 'Admin Verification Result', $2, $3)`,
      [docProfile.user_id, notifMsg, docProfile.id]
    );

    res.json({ message: `Doctor status updated to ${newStatus}`, profile: docProfile });
  } catch (err) {
    console.error('Doctor verify error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
