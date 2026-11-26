// backend/src/routes/messageRoutes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

const formatMessage = (row) => {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    conversationId: row.conversation_id,
    conversation_id: row.conversation_id,
    senderId: row.sender_id,
    sender_id: row.sender_id,
    senderName: row.sender_name || 'User',
    sender_name: row.sender_name || 'User',
    senderRole: row.sender_role || 'STUDENT',
    sender_role: row.sender_role || 'STUDENT',
    receiverId: row.receiver_id || null,
    receiver_id: row.receiver_id || null,
    content: row.content,
    createdAt: row.created_at,
    created_at: row.created_at,
    read: !!row.read_at
  };
};

// Get all messages for user
router.get('/', authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      `SELECT m.*,
              s.name as sender_name,
              s.role as sender_role,
              (
                SELECT user_id
                FROM conversation_participants
                WHERE conversation_id = m.conversation_id AND user_id != m.sender_id
                LIMIT 1
              ) as receiver_id
       FROM messages m
       JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id
       JOIN users s ON m.sender_id = s.id
       WHERE cp.user_id = $1
       ORDER BY m.created_at ASC`,
      [userId]
    );

    res.json(result.rows.map(formatMessage));
  } catch (err) {
    console.error('Get all messages error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get messages for a conversation
router.get('/conversation/:conversationId', authMiddleware, async (req, res) => {
  const { conversationId } = req.params;
  const userId = req.user.userId;

  try {
    // Verify participant
    const partCheck = await pool.query(
      'SELECT user_id FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
      [conversationId, userId]
    );
    if (!partCheck.rows.length && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden: not a participant' });
    }

    const result = await pool.query(
      `SELECT m.*,
              s.name as sender_name,
              s.role as sender_role,
              (
                SELECT user_id
                FROM conversation_participants
                WHERE conversation_id = m.conversation_id AND user_id != m.sender_id
                LIMIT 1
              ) as receiver_id
       FROM messages m
       JOIN users s ON m.sender_id = s.id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC`,
      [conversationId]
    );

    res.json(result.rows.map(formatMessage));
  } catch (err) {
    console.error('Get messages error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send a message (by conversationId OR by receiverId)
router.post('/', authMiddleware, async (req, res) => {
  const senderId = req.user.userId;
  const { conversationId, receiverId, content, text } = req.body;
  const targetContent = content || text;

  if (!targetContent || (!conversationId && !receiverId)) {
    return res.status(400).json({ message: 'Message content and either conversationId or receiverId are required' });
  }

  try {
    let convId = conversationId;

    if (!convId && receiverId) {
      // Find existing conversation between senderId and receiverId
      const convCheck = await pool.query(
        `SELECT c.id FROM conversations c
         JOIN conversation_participants p1 ON c.id = p1.conversation_id AND p1.user_id = $1
         JOIN conversation_participants p2 ON c.id = p2.conversation_id AND p2.user_id = $2`,
        [senderId, receiverId]
      );

      if (convCheck.rows.length > 0) {
        convId = convCheck.rows[0].id;
      } else {
        // Create new conversation
        const newConv = await pool.query('INSERT INTO conversations DEFAULT VALUES RETURNING id');
        convId = newConv.rows[0].id;
        await pool.query(
          'INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)',
          [convId, senderId, receiverId]
        );
      }
    }

    const result = await pool.query(
      'INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING *',
      [convId, senderId, targetContent]
    );

    const inserted = result.rows[0];

    // Notify other participant(s)
    const otherParts = await pool.query(
      'SELECT user_id FROM conversation_participants WHERE conversation_id = $1 AND user_id != $2',
      [convId, senderId]
    );

    const senderUser = await pool.query('SELECT name FROM users WHERE id = $1', [senderId]);
    const senderName = senderUser.rows[0]?.name || 'Someone';

    for (const p of otherParts.rows) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, message, related_id)
         VALUES ($1, 'MESSAGE', 'New Message', $2, $3)`,
        [p.user_id, `${senderName} sent you a message: "${targetContent.slice(0, 30)}..."`, convId]
      );
    }

    const formatted = formatMessage({
      ...inserted,
      sender_name: senderName,
      sender_role: req.user.role,
      receiver_id: receiverId
    });

    res.status(201).json(formatted);
  } catch (err) {
    console.error('Send message error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
