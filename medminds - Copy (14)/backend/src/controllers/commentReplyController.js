// backend/src/controllers/commentReplyController.js
const pool = require('../config/db');

// Get replies for a comment
const getReplies = async (req, res) => {
  const { commentId } = req.params;
  try {
    const result = await pool.query(
      `SELECT r.*,
              u.name as user_name,
              u.role as user_role,
              u.profile_photo as user_photo,
              dp.specialty as doctor_specialty,
              dp.verification_status as doctor_verification_status,
              sp.college as student_college
       FROM comment_replies r
       JOIN users u ON r.user_id = u.id
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE r.comment_id = $1
       ORDER BY r.created_at ASC`,
      [commentId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get replies error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Add a reply (authenticated user)
const addReply = async (req, res) => {
  const userId = req.user.userId;
  const { commentId, comment_id, content, text } = req.body;
  const targetCommentId = commentId || comment_id;
  const targetContent = content || text;

  if (!targetCommentId || !targetContent) {
    return res.status(400).json({ message: 'Comment ID and content required' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO comment_replies (comment_id, user_id, content) VALUES ($1,$2,$3) RETURNING *',
      [targetCommentId, userId, targetContent]
    );

    const replyRow = result.rows[0];

    // Notify original comment author
    const cRes = await pool.query('SELECT user_id, case_id FROM comments WHERE id = $1', [targetCommentId]);
    if (cRes.rows.length && cRes.rows[0].user_id !== userId) {
      const uRes = await pool.query('SELECT name FROM users WHERE id = $1', [userId]);
      const replierName = uRes.rows[0]?.name || 'Someone';
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'REPLY', 'Someone Replied to Your Comment', $2, $3)`,
        [cRes.rows[0].user_id, `${replierName} replied: "${content.slice(0, 30)}..."`, cRes.rows[0].case_id]
      );
    }

    res.status(201).json(replyRow);
  } catch (err) {
    console.error('Add reply error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Edit reply (owner only)
const editReply = async (req, res) => {
  const userId = req.user.userId;
  const { id } = req.params;
  const { content, text } = req.body;
  const targetContent = content || text;
  try {
    const ownerRes = await pool.query('SELECT user_id FROM comment_replies WHERE id = $1', [id]);
    if (!ownerRes.rows.length) return res.status(404).json({ message: 'Reply not found' });
    if (ownerRes.rows[0].user_id !== userId) return res.status(403).json({ message: 'Not your reply' });
    const result = await pool.query(
      'UPDATE comment_replies SET content = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [targetContent, id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Edit reply error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete reply (owner or admin)
const deleteReply = async (req, res) => {
  const userId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params;
  try {
    const replyRes = await pool.query('SELECT user_id FROM comment_replies WHERE id = $1', [id]);
    if (!replyRes.rows.length) return res.status(404).json({ message: 'Reply not found' });
    const ownerId = replyRes.rows[0].user_id;
    if (ownerId !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await pool.query('DELETE FROM comment_replies WHERE id = $1', [id]);
    res.json({ message: 'Reply deleted' });
  } catch (err) {
    console.error('Delete reply error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getReplies, addReply, editReply, deleteReply };
