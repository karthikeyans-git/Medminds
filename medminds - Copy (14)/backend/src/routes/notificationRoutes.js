// backend/src/routes/notificationRoutes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

const formatNotification = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    userId: row.user_id,
    user_id: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    relatedId: row.related_id,
    related_id: row.related_id,
    read: row.is_read,
    isRead: row.is_read,
    is_read: row.is_read,
    createdAt: row.created_at,
    created_at: row.created_at
  };
};

// Get notifications for user
router.get('/', authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    res.json(result.rows.map(formatNotification));
  } catch (err) {
    console.error('Get notifications error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark single notification as read
router.patch('/:id/read', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Notification not found' });
    res.json(formatNotification(result.rows[0]));
  } catch (err) {
    console.error('Mark notification read error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

const handleMarkAllRead = async (req, res) => {
  const userId = req.user.userId;
  try {
    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = $1',
      [userId]
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Mark all notifications read error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

router.patch('/read-all', authMiddleware, handleMarkAllRead);
router.post('/read-all', authMiddleware, handleMarkAllRead);

// Add notification
router.post('/', authMiddleware, async (req, res) => {
  const { userId, type, title, message, relatedId } = req.body;
  const targetUserId = userId || req.user.userId;

  try {
    const result = await pool.query(
      `INSERT INTO notifications (user_id, type, title, message, related_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [targetUserId, type || 'INFO', title || 'Notification', message || '', relatedId || null]
    );
    res.status(201).json(formatNotification(result.rows[0]));
  } catch (err) {
    console.error('Add notification error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
