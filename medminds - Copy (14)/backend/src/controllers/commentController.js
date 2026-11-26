// backend/src/controllers/commentController.js
const pool = require('../config/db');

const formatCommentRow = (row, replies = []) => {
  if (!row) return null;

  const defaultPhoto = row.user_role === 'DOCTOR'
    ? 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'
    : 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80';

  const userSubtitle = row.user_role === 'DOCTOR'
    ? (row.doctor_specialty || 'Physician')
    : `${(row.student_college || 'Medical College').split(',')[0]} • ${row.academic_year || 'MBBS'}`;

  return {
    ...row,
    id: row.id,
    caseId: row.case_id,
    case_id: row.case_id,
    userId: row.user_id,
    user_id: row.user_id,
    userName: row.user_name || 'User',
    user_name: row.user_name || 'User',
    userRole: row.user_role || 'STUDENT',
    user_role: row.user_role || 'STUDENT',
    userPhoto: row.user_photo || defaultPhoto,
    user_photo: row.user_photo || defaultPhoto,
    userSubtitle,
    isVerifiedDoctor: row.user_role === 'DOCTOR' && row.doctor_verification_status === 'VERIFIED',
    content: row.content,
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    updated_at: row.updated_at,
    replies: replies.map((r) => {
      const repPhoto = r.user_role === 'DOCTOR'
        ? 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'
        : 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80';
      const repSubtitle = r.user_role === 'DOCTOR'
        ? (r.doctor_specialty || 'Physician')
        : `${(r.student_college || 'Medical College').split(',')[0]}`;
      return {
        ...r,
        id: r.id,
        commentId: r.comment_id,
        comment_id: r.comment_id,
        userId: r.user_id,
        user_id: r.user_id,
        userName: r.user_name || 'User',
        user_name: r.user_name || 'User',
        userRole: r.user_role || 'STUDENT',
        user_role: r.user_role || 'STUDENT',
        userPhoto: r.user_photo || repPhoto,
        user_photo: r.user_photo || repPhoto,
        userSubtitle: repSubtitle,
        isVerifiedDoctor: r.user_role === 'DOCTOR' && r.doctor_verification_status === 'VERIFIED',
        content: r.content,
        createdAt: r.created_at,
        created_at: r.created_at,
        updatedAt: r.updated_at,
        updated_at: r.updated_at
      };
    })
  };
};

// Get comments for a case (with joined users and nested replies)
const getComments = async (req, res) => {
  const { caseId } = req.params;
  try {
    const commentsRes = await pool.query(
      `SELECT c.*,
              u.name as user_name,
              u.role as user_role,
              u.profile_photo as user_photo,
              dp.specialty as doctor_specialty,
              dp.verification_status as doctor_verification_status,
              sp.college as student_college,
              sp.academic_year
       FROM comments c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE c.case_id = $1
       ORDER BY c.created_at ASC`,
      [caseId]
    );

    const commentIds = commentsRes.rows.map((c) => c.id);
    let repliesByComment = {};

    if (commentIds.length > 0) {
      const repliesRes = await pool.query(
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
         WHERE r.comment_id = ANY($1)
         ORDER BY r.created_at ASC`,
        [commentIds]
      );

      repliesRes.rows.forEach((r) => {
        if (!repliesByComment[r.comment_id]) repliesByComment[r.comment_id] = [];
        repliesByComment[r.comment_id].push(r);
      });
    }

    const formatted = commentsRes.rows.map((c) => formatCommentRow(c, repliesByComment[c.id] || []));
    res.json(formatted);
  } catch (err) {
    console.error('Get comments error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Add a comment
const addComment = async (req, res) => {
  const userId = req.user.userId;
  const { caseId, case_id, content, text } = req.body;
  const targetCaseId = caseId || case_id;
  const targetContent = content || text;

  if (!targetContent || !targetCaseId) {
    return res.status(400).json({ message: 'Case ID and content required' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO comments (case_id, user_id, content) VALUES ($1, $2, $3) RETURNING *',
      [targetCaseId, userId, targetContent]
    );

    const created = result.rows[0];

    // Notify author of case if not commenter
    const caseRes = await pool.query('SELECT doctor_id, title FROM cases WHERE id = $1', [targetCaseId]);
    if (caseRes.rows.length && caseRes.rows[0].doctor_id !== userId) {
      const userRes = await pool.query('SELECT name FROM users WHERE id = $1', [userId]);
      const commenterName = userRes.rows[0]?.name || 'A user';
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'COMMENT', 'Comment on Your Case', $2, $3)`,
        [caseRes.rows[0].doctor_id, `${commenterName} commented on '${caseRes.rows[0].title.slice(0, 30)}...'`, targetCaseId]
      );
    }

    const fullRow = await pool.query(
      `SELECT c.*,
              u.name as user_name,
              u.role as user_role,
              u.profile_photo as user_photo,
              dp.specialty as doctor_specialty,
              dp.verification_status as doctor_verification_status,
              sp.college as student_college,
              sp.academic_year
       FROM comments c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE c.id = $1`,
      [created.id]
    );

    res.status(201).json(formatCommentRow(fullRow.rows[0] || created, []));
  } catch (err) {
    console.error('Add comment error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Edit comment (owner only)
const editComment = async (req, res) => {
  const userId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params;
  const { content } = req.body;

  try {
    const ownerRes = await pool.query('SELECT user_id FROM comments WHERE id = $1', [id]);
    if (!ownerRes.rows.length) return res.status(404).json({ message: 'Comment not found' });
    if (ownerRes.rows[0].user_id !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Not your comment' });
    }

    const result = await pool.query(
      'UPDATE comments SET content = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [content, id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Edit comment error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete comment (owner or admin)
const deleteComment = async (req, res) => {
  const userId = req.user.userId;
  const userRole = req.user.role;
  const { id } = req.params;

  try {
    const commentRes = await pool.query('SELECT user_id FROM comments WHERE id = $1', [id]);
    if (!commentRes.rows.length) return res.status(404).json({ message: 'Comment not found' });
    const ownerId = commentRes.rows[0].user_id;
    if (ownerId !== userId && userRole !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await pool.query('DELETE FROM comments WHERE id = $1', [id]);
    res.json({ message: 'Comment deleted successfully' });
  } catch (err) {
    console.error('Delete comment error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getComments, addComment, editComment, deleteComment };
